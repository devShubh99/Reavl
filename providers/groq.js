import { RateLimitError } from './gemini.js';
import { SECURITY_AUDIT_SYSTEM_PROMPT } from '../utils/audit-prompt.js';

export const GROQ_MODELS = [
  { id: 'meta-llama/llama-4-scout-17b', label: 'Llama 4 Scout (Ultra-Fast Reasoning)' },
  { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B (Versatile)' },
  { id: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B (Powerful Open-Weight)' },
  { id: 'qwen/qwen3-32b', label: 'Qwen 3 32B (Top-Tier Coding)' },
  { id: 'mixtral-8x7b-32768', label: 'Mixtral 8x7B (Legacy)' }
];

export function getModels() {
  return GROQ_MODELS;
}

export async function analyze(fileContents, model, apiKey, onProgress) {
  let userMessage = '<repository>\n';
  for (const file of fileContents) {
    userMessage += `<file path="${file.path}"><![CDATA[${file.content}]]></file>\n`;
  }
  userMessage += '</repository>';

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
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

  if (res.status === 429) throw new RateLimitError('Groq rate limit reached');
  if (res.status === 401) throw new Error('Invalid Groq API key.');
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Groq API error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const content = data.choices[0]?.message?.content;
  if (!content) throw new Error('Empty response from Groq API');

  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch (e) {
    throw new Error('Groq returned an unparseable response.');
  }

  const truncated = data.choices[0]?.finish_reason === 'length';

  return {
    ...parsed,
    truncated,
    provider: 'groq',
    model
  };
}