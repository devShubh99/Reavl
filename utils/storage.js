export async function getConfig() {
  return new Promise(resolve => {
    chrome.storage.sync.get({
      provider: 'gemini',
      model: 'gemini-2.0-flash-001',
      apiKey: '',
      githubToken: ''
    }, items => {
      resolve(items);
    });
  });
}

export async function saveConfig(config) {
  const validProviders = ['gemini', 'groq', 'openai', 'anthropic', 'mistral'];
  if (!validProviders.includes(config.provider)) {
    throw new Error(`Invalid provider: ${config.provider}`);
  }
  return new Promise((resolve, reject) => {
    chrome.storage.sync.set(config, () => {
      if (chrome.runtime.lastError) {
        return reject(new Error(chrome.runtime.lastError.message));
      }
      resolve();
    });
  });
}

export async function getScanHistory(owner, repo) {
  return new Promise(resolve => {
    const key = `scan_history_${owner}_${repo}`;
    chrome.storage.local.get({ [key]: [] }, items => {
      resolve(items[key]);
    });
  });
}

export async function saveScan(owner, repo, scanResult) {
  const history = await getScanHistory(owner, repo);
  history.unshift(scanResult);
  const trimmed = history.slice(0, 10);
  
  return new Promise((resolve, reject) => {
    const key = `scan_history_${owner}_${repo}`;
    chrome.storage.local.set({ [key]: trimmed }, () => {
      if (chrome.runtime.lastError) {
        return reject(new Error(chrome.runtime.lastError.message));
      }
      resolve();
    });
  });
}

export async function getAllHistory() {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get(null, items => {
      if (chrome.runtime.lastError) {
        return reject(new Error(chrome.runtime.lastError.message));
      }
      let all = [];
      for (const key in items) {
        if (key.startsWith('scan_history_')) {
          all = all.concat(items[key]);
        }
      }
      all.sort((a, b) => b.timestamp - a.timestamp);
      resolve(all);
    });
  });
}

export async function clearHistory(owner, repo) {
  return new Promise((resolve, reject) => {
    if (owner && repo) {
      const key = `scan_history_${owner}_${repo}`;
      chrome.storage.local.remove(key, () => {
        if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
        resolve();
      });
    } else if (!owner && !repo) {
      chrome.storage.local.get(null, items => {
        const keysToRemove = Object.keys(items).filter(k => k.startsWith('scan_history_'));
        chrome.storage.local.remove(keysToRemove, () => {
          if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
          resolve();
        });
      });
    } else {
      resolve();
    }
  });
}