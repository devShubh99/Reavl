import * as gemini from '../providers/gemini.js';
import * as groq from '../providers/groq.js';
import * as openai from '../providers/openai.js';
import * as anthropic from '../providers/anthropic.js';
import * as mistral from '../providers/mistral.js';

const PROVIDERS = [
  { id: 'gemini', label: 'Google Gemini', module: gemini },
  { id: 'groq', label: 'Groq', module: groq },
  { id: 'openai', label: 'OpenAI', module: openai },
  { id: 'anthropic', label: 'Anthropic', module: anthropic },
  { id: 'mistral', label: 'Mistral', module: mistral }
];

document.addEventListener('DOMContentLoaded', async () => {
  await initTheme();
  await initOptions();
});

async function initTheme() {
  const { reavl_theme } = await chrome.storage.local.get({ reavl_theme: 'dark' });
  document.documentElement.setAttribute('data-theme', reavl_theme);
  updateThemeIcon(reavl_theme);

  document.getElementById('theme-toggle').addEventListener('click', async () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    await chrome.storage.local.set({ reavl_theme: next });
    updateThemeIcon(next);
  });
}

function updateThemeIcon(theme) {
  document.getElementById('theme-icon-sun').classList.toggle('hidden', theme !== 'light');
  document.getElementById('theme-icon-moon').classList.toggle('hidden', theme !== 'dark');
}

async function initOptions() {
  const storage = await chrome.storage.local.get(null);
  
  // Initialize Providers
  for (const p of PROVIDERS) {
    renderProviderRow(p, storage);
  }

  // Initialize Primary Provider
  const primary = storage.reavl_primary_provider || 'gemini';
  updatePrimarySelector(primary);

  // Initialize Fallback Chain
  const chain = storage.reavl_fallback_chain || ['gemini', 'groq', 'openai', 'anthropic', 'mistral'];
  renderFallbackChain(chain, storage);

  // GitHub Token
  const ghInput = document.getElementById('github-token-input');
  const ghKey = storage.reavl_key_github || '';
  if (ghKey) ghInput.value = '•'.repeat(20);
  
  document.getElementById('save-github-btn').addEventListener('click', async () => {
    const val = ghInput.value.trim();
    if (val && !val.startsWith('•')) {
      await chrome.storage.local.set({ reavl_key_github: val });
      showStatus('GitHub token saved');
    } else if (!val) {
      await chrome.storage.local.remove('reavl_key_github');
      showStatus('GitHub token removed');
    }
  });
}

function renderProviderRow(p, storage) {
  const container = document.getElementById(`container-${p.id}`);
  const key = storage[`reavl_key_${p.id}`] || '';
  const dot = document.getElementById(`dot-${p.id}`);
  const modelSelect = document.getElementById(`model-${p.id}`);

  dot.classList.toggle('active', !!key);
  
  if (key) {
    container.innerHTML = `
      <div class="key-input-group">
        <div class="masked-key">${key.slice(0, 4)}••••••••••••${key.slice(-4)}</div>
        <div class="action-btns">
          <button class="icon-btn copy-btn" title="Copy Key" data-id="${p.id}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/></svg>
          </button>
          <button class="icon-btn edit-btn" title="Edit Key" data-id="${p.id}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button class="icon-btn delete-btn" title="Delete Key" data-id="${p.id}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>
      </div>
    `;
    
    container.querySelector('.copy-btn').onclick = () => copyKey(p.id);
    container.querySelector('.edit-btn').onclick = () => showEditMode(p);
    container.querySelector('.delete-btn').onclick = () => showDeleteConfirm(p);

    // Populate Models
    modelSelect.disabled = false;
    modelSelect.innerHTML = '';
    const models = p.module.getModels();
    const savedModel = storage[`reavl_model_${p.id}`];
    
    models.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = m.label;
      if (m.id === savedModel) opt.selected = true;
      modelSelect.appendChild(opt);
    });

    modelSelect.onchange = async () => {
      await chrome.storage.local.set({ [`reavl_model_${p.id}`]: modelSelect.value });
    };

  } else {
    container.innerHTML = `
      <div class="key-input-group">
        <input type="password" placeholder="Enter API Key" class="api-key-input">
        <button class="save-btn-small">Save</button>
      </div>
      <div class="error-msg hidden"></div>
    `;
    
    const input = container.querySelector('input');
    const saveBtn = container.querySelector('button');
    saveBtn.onclick = () => saveKey(p, input.value);
    
    modelSelect.disabled = true;
    modelSelect.innerHTML = '<option>Add API key to enable</option>';
  }
  
  updatePrimarySelectorState();
}

async function saveKey(p, val) {
  val = val.trim();
  const errorDiv = document.getElementById(`container-${p.id}`).querySelector('.error-msg');
  
  if (!val) {
    errorDiv.textContent = 'Key cannot be empty';
    errorDiv.classList.remove('hidden');
    return;
  }

  await chrome.storage.local.set({ [`reavl_key_${p.id}`]: val });
  const storage = await chrome.storage.local.get(null);
  renderProviderRow(p, storage);
  
  // Refresh fallback chain UI since a new key might enable more options
  const chain = storage.reavl_fallback_chain || ['gemini', 'groq', 'openai', 'anthropic', 'mistral'];
  renderFallbackChain(chain, storage);
}

async function showEditMode(p) {
  const container = document.getElementById(`container-${p.id}`);
  const { [`reavl_key_${p.id}`]: key } = await chrome.storage.local.get(`reavl_key_${p.id}`);
  
  container.innerHTML = `
    <div class="key-input-group">
      <input type="text" value="${key}" class="api-key-input">
      <div class="action-btns">
        <button class="save-btn-small">Save</button>
        <button class="icon-btn cancel-btn">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
    </div>
  `;
  
  container.querySelector('.save-btn-small').onclick = () => saveKey(p, container.querySelector('input').value);
  container.querySelector('.cancel-btn').onclick = async () => {
    const storage = await chrome.storage.local.get(null);
    renderProviderRow(p, storage);
  };
}

function showDeleteConfirm(p) {
  const container = document.getElementById(`container-${p.id}`);
  container.innerHTML = `
    <div class="key-input-group" style="align-items: center;">
      <span style="font-size: 12px; flex: 1;">Remove this key?</span>
      <div class="action-btns">
        <button class="save-btn-small" style="background: var(--danger); color: #fff;">Confirm</button>
        <button class="icon-btn cancel-btn">Cancel</button>
      </div>
    </div>
  `;
  
  container.querySelector('.save-btn-small').onclick = async () => {
    await chrome.storage.local.remove(`reavl_key_${p.id}`);
    const storage = await chrome.storage.local.get(null);
    renderProviderRow(p, storage);
    
    // Check if we need to change primary
    const primary = storage.reavl_primary_provider;
    if (primary === p.id) {
      const firstAvailable = PROVIDERS.find(prov => storage[`reavl_key_${prov.id}`])?.id || 'gemini';
      await chrome.storage.local.set({ reavl_primary_provider: firstAvailable });
      updatePrimarySelector(firstAvailable);
    }
    
    renderFallbackChain(storage.reavl_fallback_chain || [], storage);
  };
  
  container.querySelector('.cancel-btn').onclick = async () => {
    const storage = await chrome.storage.local.get(null);
    renderProviderRow(p, storage);
  };
}

async function copyKey(id) {
  const { [`reavl_key_${id}`]: key } = await chrome.storage.local.get(`reavl_key_${id}`);
  await navigator.clipboard.writeText(key);
  
  const btn = document.querySelector(`.copy-btn[data-id="${id}"]`);
  const oldSVG = btn.innerHTML;
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="var(--success)" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>';
  setTimeout(() => btn.innerHTML = oldSVG, 1500);
}

function updatePrimarySelector(activeId) {
  document.querySelectorAll('.primary-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.id === activeId);
  });
}

async function updatePrimarySelectorState() {
  const storage = await chrome.storage.local.get(null);
  document.querySelectorAll('.primary-btn').forEach(btn => {
    const hasKey = !!storage[`reavl_key_${btn.dataset.id}`];
    btn.disabled = !hasKey;
    
    btn.onclick = async () => {
      if (!btn.disabled) {
        await chrome.storage.local.set({ reavl_primary_provider: btn.dataset.id });
        updatePrimarySelector(btn.dataset.id);
      }
    };
  });
}

function renderFallbackChain(chain, storage) {
  const list = document.getElementById('fallback-chain-list');
  list.innerHTML = '';
  
  const activeProviders = PROVIDERS.filter(p => !!storage[`reavl_key_${p.id}`]);
  
  if (activeProviders.length < 2) {
    document.getElementById('fallback-note').classList.remove('hidden');
    return;
  }
  document.getElementById('fallback-note').classList.add('hidden');

  // Filter chain to only include active ones, add new actives at the end
  let orderedActive = chain.filter(id => activeProviders.some(p => p.id === id));
  activeProviders.forEach(p => {
    if (!orderedActive.includes(p.id)) orderedActive.push(p.id);
  });

  orderedActive.forEach(id => {
    const p = PROVIDERS.find(prov => prov.id === id);
    const item = document.createElement('div');
    item.className = 'fallback-item';
    item.draggable = true;
    item.dataset.id = id;
    item.innerHTML = `
      <span class="drag-handle">☰</span>
      <span style="flex: 1">${p.label}</span>
    `;
    
    setupDragAndDrop(item);
    list.appendChild(item);
  });
}

function setupDragAndDrop(el) {
  el.addEventListener('dragstart', () => el.classList.add('dragging'));
  el.addEventListener('dragend', async () => {
    el.classList.remove('dragging');
    const newChain = [...document.querySelectorAll('.fallback-item')].map(i => i.dataset.id);
    await chrome.storage.local.set({ reavl_fallback_chain: newChain });
  });

  const list = document.getElementById('fallback-chain-list');
  list.addEventListener('dragover', e => {
    e.preventDefault();
    const dragging = document.querySelector('.dragging');
    const afterElement = getDragAfterElement(list, e.clientY);
    if (afterElement == null) {
      list.appendChild(dragging);
    } else {
      list.insertBefore(dragging, afterElement);
    }
  });
}

function getDragAfterElement(container, y) {
  const draggableElements = [...container.querySelectorAll('.fallback-item:not(.dragging)')];
  return draggableElements.reduce((closest, child) => {
    const box = child.getBoundingClientRect();
    const offset = y - box.top - box.height / 2;
    if (offset < 0 && offset > closest.offset) {
      return { offset: offset, element: child };
    } else {
      return closest;
    }
  }, { offset: Number.NEGATIVE_INFINITY }).element;
}

function showStatus(msg) {
  const el = document.getElementById('status-msg');
  el.textContent = msg;
  el.classList.remove('hidden');
  el.className = 'success';
  setTimeout(() => el.classList.add('hidden'), 2000);
}