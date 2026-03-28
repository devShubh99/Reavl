import * as gemini from '../providers/gemini.js';
import * as groq from '../providers/groq.js';
import * as openai from '../providers/openai.js';
import * as anthropic from '../providers/anthropic.js';
import * as mistral from '../providers/mistral.js';
import { getConfig } from './storage.js';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const PROVIDER_MAP = {
  gemini: { analyze: gemini.analyze, getModels: gemini.getModels },
  groq: { analyze: groq.analyze, getModels: groq.getModels },
  openai: { analyze: openai.analyze, getModels: openai.getModels },
  anthropic: { analyze: anthropic.analyze, getModels: anthropic.getModels },
  mistral: { analyze: mistral.analyze, getModels: mistral.getModels }
};

export const PROVIDER_INFO = [
  { id: 'gemini', label: 'Google Gemini', keyPrefix: 'AIza', keyHint: 'Get free key at aistudio.google.com' },
  { id: 'groq', label: 'Groq', keyPrefix: 'gsk_', keyHint: 'Get free key at console.groq.com' },
  { id: 'openai', label: 'OpenAI', keyPrefix: 'sk-', keyHint: 'Get key at platform.openai.com' },
  { id: 'anthropic', label: 'Anthropic', keyPrefix: 'sk-ant-', keyHint: 'Get key at console.anthropic.com' },
  { id: 'mistral', label: 'Mistral', keyPrefix: '', keyHint: 'Get key at console.mistral.ai' }
];

export function getAvailableProviders() {
  return PROVIDER_INFO;
}

export function getModelsForProvider(providerId) {
  const provider = PROVIDER_MAP[providerId];
  if (!provider) throw new Error(`Invalid provider: ${providerId}`);
  return provider.getModels();
}

export async function analyzeFiles(fileContents, onProgress) {
  const config = await getConfig();
  if (!config.apiKey || config.apiKey.trim() === '') {
    throw new Error('No API key configured. Open Settings and add your API key.');
  }

  onProgress(`Sending files to AI for analysis using ${config.provider}...`);
  
  const provider = PROVIDER_MAP[config.provider];
  if (!provider) throw new Error(`Provider module ${config.provider} not found`);

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await provider.analyze(fileContents, config.model, config.apiKey, onProgress);
    } catch (error) {
      if (error.name === 'RateLimitError' || error.message.includes('rate limit')) {
        if (attempt < 3) {
          const waitTime = error.retryAfter || 60;
          onProgress(`Rate limit — retrying in ${waitTime}s...`);
          await sleep(waitTime * 1000);
          continue;
        } else {
          throw new Error('Rate limit exceeded after 3 retries. Wait a minute and try again.');
        }
      }
      throw error;
    }
  }
}