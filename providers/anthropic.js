import { RateLimitError } from './gemini.js';
import { SECURITY_AUDIT_SYSTEM_PROMPT } from '../utils/audit-prompt.js';

export const ANTHROPIC_MODELS = [
  { id: 'claude-4-5-sonnet-20251211', label: 'Claude 4.5 Sonnet (Best for Coding)' },
  { id: 'claude-4-5-haiku-20251211', label: 'Claude 4.5 Haiku (Fast & Intelligent)' },
  { id: 'claude-4-opus-20250522', label: 'Claude 4 Opus (Deepest Reasoning)' },
  { id: 'claude-3-7-sonnet-20250219', label: 'Claude 3.7 Sonnet (Stable)' }
];

export function getModels() {
  return ANTHROPIC_MODELS;
}

export async function analyze(fileContents, model, apiKey, onProgress) {
  let userMessage = '<repository>\n';
  for (const file of fileContents) {
    userMessage += `<file path="${file.path}"><![CDATA[${file.content}]]></file>\n`;
  }
  userMessage += '</repository>';
  userMessage += '\nReturn ONLY the JSON response without any markdown wrapping or prefixes.';

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
      'content-type': 'application/json'
    },
    body: JSON.stringify({
      model,
      system: SECURITY_AUDIT_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userMessage }],
      max_tokens: 16384,
      temperature: 0.1
    })
  });

  if (res.status === 429) throw new RateLimitError('Anthropic rate limit reached');
  if (res.status === 401) throw new Error('Invalid Anthropic API key.');
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Anthropic API error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const content = data.content?.[0]?.text;
  if (!content) throw new Error('Empty response from Anthropic API');

  let parsed;
  try {
    const jsonStr = content.substring(content.indexOf('{'), content.lastIndexOf('}') + 1);
    parsed = JSON.parse(jsonStr || content);
  } catch (e) {
    throw new Error('Anthropic returned an unparseable response.');
  }

  const truncated = data.stop_reason === 'max_tokens';

  return {
    ...parsed,
    truncated,
    provider: 'anthropic',
    model
  };
}