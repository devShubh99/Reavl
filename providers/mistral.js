import { RateLimitError } from './gemini.js';
import { SECURITY_AUDIT_SYSTEM_PROMPT } from '../utils/audit-prompt.js';

export const MISTRAL_MODELS = [
  { id: 'mistral-small-latest', label: 'Mistral Small (Affordable)' },
  { id: 'mistral-large-latest', label: 'Mistral Large (Powerful)' }
];

export function getModels() {
  return MISTRAL_MODELS;
}

export async function analyze(fileContents, model, apiKey, onProgress) {
  let userMessage = '<repository>\n';
  for (const file of fileContents) {
    userMessage += `<file path="${file.path}"><![CDATA[${file.content}]]></file>\n`;
  }
  userMessage += '</repository>';

  const res = await fetch('https://api.mistral.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: SECURITY_AUDIT_SYSTEM_PROMPT },
        { role: 'user', content: userMessage }
      ],
      max_tokens: 32768,
      temperature: 0.1,
      response_format: { type: 'json_object' }
    })
  });

  if (res.status === 429) throw new RateLimitError('Mistral rate limit reached');
  if (res.status === 401) throw new Error('Invalid Mistral API key.');
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Mistral API error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const content = data.choices[0]?.message?.content;
  if (!content) throw new Error('Empty response from Mistral API');

  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch (e) {
    throw new Error('Mistral returned an unparseable response.');
  }

  const truncated = data.choices[0]?.finish_reason === 'length';

  return {
    ...parsed,
    truncated,
    provider: 'mistral',
    model
  };
}