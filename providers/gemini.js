import { SECURITY_AUDIT_SYSTEM_PROMPT } from '../utils/audit-prompt.js';

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
export const GEMINI_MODELS = [
  { id: 'gemini-3.1-pro', label: 'Gemini 3.1 Pro (Flagship — 2026)' },
  { id: 'gemini-3-flash', label: 'Gemini 3 Flash (Fast & Capable)' },
  { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite (Ultra-Low Latency)' },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (Stable Reasoning)' },
  { id: 'gemini-2.0-flash-001', label: 'Gemini 2.0 Flash (Legacy)' }
];

export class RateLimitError extends Error {
  constructor(message) {
    super(message);
    this.name = 'RateLimitError';
    this.retryAfter = 60;
  }
}

export function getModels() {
  return GEMINI_MODELS;
}

export async function analyze(fileContents, model, apiKey, onProgress) {
  let userMessage = '<repository>\n';
  for (const file of fileContents) {
    userMessage += `<file path="${file.path}"><![CDATA[${file.content}]]></file>\n`;
  }
  userMessage += '</repository>';

  const body = {
    system_instruction: { parts: [{ text: SECURITY_AUDIT_SYSTEM_PROMPT }] },
    contents: [{ parts: [{ text: userMessage }] }],
    generationConfig: { maxOutputTokens: 65536, temperature: 0.1, responseMimeType: "application/json" }
  };

  const res = await fetch(`${GEMINI_BASE_URL}/models/${model}:generateContent?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  if (res.status === 429) throw new RateLimitError('Rate limit reached');
  if (res.status === 400) {
    const text = await res.text();
    if (text.includes('API_KEY')) throw new Error('Invalid Gemini API key. Check Settings.');
    throw new Error(`Bad Request: ${text}`);
  }
  if (res.status === 403) throw new Error('Gemini API key lacks permission. Enable Generative Language API.');
  if (!res.ok) throw new Error(`Gemini API error: ${res.status}`);

  const data = await res.json();
  if (!data.candidates || data.candidates.length === 0) {
    throw new Error('No response from Gemini API.');
  }

  const candidate = data.candidates[0];
  const responseText = candidate.content?.parts?.[0]?.text;
  if (!responseText) throw new Error('Empty response from Gemini API.');

  let parsed;
  try {
    parsed = JSON.parse(responseText);
  } catch (e) {
    throw new Error('Gemini returned an unparseable response. Try again.');
  }

  const truncated = candidate.finishReason === 'MAX_TOKENS';

  return {
    ...parsed,
    truncated,
    provider: 'gemini',
    model
  };
}