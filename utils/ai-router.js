import * as gemini from '../providers/gemini.js';
import * as groq from '../providers/groq.js';
import * as openai from '../providers/openai.js';
import * as anthropic from '../providers/anthropic.js';
import * as mistral from '../providers/mistral.js';

const PROVIDER_MAP = {
  gemini: { analyze: gemini.analyze, getModels: gemini.getModels },
  groq: { analyze: groq.analyze, getModels: groq.getModels },
  openai: { analyze: openai.analyze, getModels: openai.getModels },
  anthropic: { analyze: anthropic.analyze, getModels: anthropic.getModels },
  mistral: { analyze: mistral.analyze, getModels: mistral.getModels }
};

export const PROVIDER_INFO = [
  { id: 'gemini', label: 'Gemini' },
  { id: 'groq', label: 'Groq' },
  { id: 'openai', label: 'OpenAI' },
  { id: 'anthropic', label: 'Anthropic' },
  { id: 'mistral', label: 'Mistral' }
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
  const storage = await chrome.storage.local.get(null);
  const primaryProviderId = storage.reavl_primary_provider || 'gemini';
  const fallbackChain = storage.reavl_fallback_chain || [];
  
  // Build queue: Primary first, then the rest of the chain (excluding duplicates)
  const queue = [primaryProviderId, ...fallbackChain.filter(id => id !== primaryProviderId)];
  
  // Filter for providers that actually have a key saved
  const validQueue = queue.filter(id => !!storage[`reavl_key_${id}`]);

  if (validQueue.length === 0) {
    throw new Error('No API keys configured. Open Settings and add your API key.');
  }

  let lastError = null;

  for (const providerId of validQueue) {
    const provider = PROVIDER_MAP[providerId];
    const apiKey = storage[`reavl_key_${providerId}`];
    const model = storage[`reavl_model_${providerId}`] || provider.getModels()[0].id;

    if (providerId !== primaryProviderId) {
      onProgress({ 
        type: 'FALLBACK', 
        message: `Switched to ${PROVIDER_INFO.find(p => p.id === providerId).label} — ${PROVIDER_INFO.find(p => p.id === primaryProviderId).label} unavailable.` 
      });
    }

    try {
      // We pass a progress wrapper that can be extended if we decide to split categories
      return await provider.analyze(fileContents, model, apiKey, (msg) => onProgress({ type: 'PROGRESS', message: msg }));
    } catch (error) {
      console.error(`Provider ${providerId} failed:`, error);
      lastError = error;
      continue;
    }
  }

  throw new Error(lastError?.message || 'All configured providers are unavailable. Please check your API keys or try again later.');
}