import { RateLimitError } from './gemini.js';
import { SECURITY_AUDIT_SYSTEM_PROMPT } from '../utils/audit-prompt.js';

export const OPENAI_MODELS = [
  { id: 'gpt-5.4', label: 'GPT-5.4 (Most Advanced Agentic)' },
  { id: 'gpt-5.4-mini', label: 'GPT-5.4 Mini (Fast & Smart)' },
  { id: 'gpt-5.2', label: 'GPT-5.2 (Stable Reasoning)' },
  { id: 'gpt-oss-120b', label: 'GPT-OSS 120B (Open-Weight Frontier)' },
  { id: 'gpt-4o', label: 'GPT-4o (Legacy Flagship)' }
];

export function getModels() {
  return OPENAI_MODELS;
}

export async function analyze(fileContents, model, apiKey, onProgress) {
  let userMessage = '<repository>\n';
  for (const file of fileContents) {
    userMessage += `<file path="${file.path}"><![CDATA[${file.content}]]></file>\n`;
  }
  userMessage += '</repository>';

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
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
      max_tokens: 16384,
      temperature: 0.1,
      response_format: { type: 'json_object' }
    })
  });

  if (res.status === 429) throw new RateLimitError('OpenAI rate limit reached');
  if (res.status === 401) throw new Error('Invalid OpenAI API key.');
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI API error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const content = data.choices[0]?.message?.content;
  if (!content) throw new Error('Empty response from OpenAI API');

  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch (e) {
    throw new Error('OpenAI returned an unparseable response.');
  }

  const truncated = data.choices[0]?.finish_reason === 'length';

  return {
    ...parsed,
    truncated,
    provider: 'openai',
    model
  };
}