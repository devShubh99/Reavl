import { getConfig, saveConfig } from '../utils/storage.js';

let providers = [];

document.addEventListener('DOMContentLoaded', async () => {
  const providerSelect = document.getElementById('provider-select');
  const modelSelect = document.getElementById('model-select');
  const apiKeyInput = document.getElementById('api-key-input');
  const githubTokenInput = document.getElementById('github-token-input');
  const saveBtn = document.getElementById('save-btn');
  const statusMsg = document.getElementById('status-msg');
  const keyHint = document.getElementById('key-hint');

  // Populate providers
  const providerRes = await new Promise(resolve => chrome.runtime.sendMessage({ type: 'GET_PROVIDERS' }, resolve));
  providers = providerRes.providers || [];
  providers.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.label;
    providerSelect.appendChild(opt);
  });

  // Load config
  const config = await getConfig();
  providerSelect.value = config.provider || 'gemini';
  
  const maskKey = key => key ? '•'.repeat(16) + key.slice(-4) : '';
  apiKeyInput.value = config.apiKey ? maskKey(config.apiKey) : '';
  apiKeyInput.dataset.realValue = config.apiKey || '';
  
  githubTokenInput.value = config.githubToken ? maskKey(config.githubToken) : '';
  githubTokenInput.dataset.realValue = config.githubToken || '';

  // Input interactions to clear mask on edit
  [apiKeyInput, githubTokenInput].forEach(input => {
    input.addEventListener('focus', () => {
      if (input.value.startsWith('•')) {
        input.value = '';
      }
    });
    input.addEventListener('input', () => {
      input.dataset.realValue = input.value;
    });
  });

  async function updateModels() {
    const provider = providerSelect.value;
    const pInfo = providers.find(p => p.id === provider);
    keyHint.textContent = pInfo ? pInfo.keyHint : '';

    const res = await new Promise(resolve => chrome.runtime.sendMessage({ type: 'GET_MODELS', provider }, resolve));
    modelSelect.innerHTML = '';
    (res.models || []).forEach(m => {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = m.label;
      modelSelect.appendChild(opt);
    });
  }

  await updateModels();
  if (config.model) {
    modelSelect.value = config.model;
  }

  providerSelect.addEventListener('change', async () => {
    apiKeyInput.value = '';
    apiKeyInput.dataset.realValue = '';
    await updateModels();
  });

  saveBtn.addEventListener('click', async () => {
    const newConfig = {
      provider: providerSelect.value,
      model: modelSelect.value,
      apiKey: apiKeyInput.dataset.realValue,
      githubToken: githubTokenInput.dataset.realValue
    };

    if (!newConfig.apiKey) {
      statusMsg.textContent = 'API Key is required.';
      statusMsg.className = 'error';
      statusMsg.classList.remove('hidden');
      return;
    }

    try {
      await saveConfig(newConfig);
      statusMsg.textContent = '✓ Saved';
      statusMsg.className = 'success';
      statusMsg.classList.remove('hidden');
      apiKeyInput.value = maskKey(newConfig.apiKey);
      githubTokenInput.value = maskKey(newConfig.githubToken);
      setTimeout(() => statusMsg.classList.add('hidden'), 2000);
    } catch (e) {
      statusMsg.textContent = `Error: ${e.message}`;
      statusMsg.className = 'error';
      statusMsg.classList.remove('hidden');
    }
  });

  document.querySelectorAll('.toggle-visibility').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.target);
      if (target.type === 'password') {
        target.type = 'text';
        btn.textContent = 'Hide';
        if (target.value.startsWith('•')) {
          target.value = target.dataset.realValue;
        }
      } else {
        target.type = 'password';
        btn.textContent = 'Show';
        target.value = maskKey(target.dataset.realValue);
      }
    });
  });
});