export async function getConfig() {
  const storage = await chrome.storage.local.get(null);
  const provider = storage.reavl_primary_provider || 'gemini';
  return {
    provider,
    model: storage[`reavl_model_${provider}`],
    apiKey: storage[`reavl_key_${provider}`],
    githubToken: storage.reavl_key_github || ''
  };
}

export async function saveConfig(config) {
  // This is now legacy/shim for parts of the app that still use it
  const updates = {};
  if (config.provider) updates.reavl_primary_provider = config.provider;
  if (config.model && config.provider) updates[`reavl_model_${config.provider}`] = config.model;
  if (config.apiKey && config.provider) updates[`reavl_key_${config.provider}`] = config.apiKey;
  if (config.githubToken) updates.reavl_key_github = config.githubToken;
  
  await chrome.storage.local.set(updates);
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