import { getConfig, getScanHistory, saveScan, getAllHistory } from '../utils/storage.js';
import { getRepoTree, getFileContent } from '../utils/github-api.js';
import { filterAndRankFiles, selectFilesWithinBudget } from '../utils/file-filter.js';
import { analyzeFiles, getAvailableProviders, getModelsForProvider } from '../utils/ai-router.js';
import { diffScans } from '../utils/diff-engine.js';

chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: chrome.runtime.getURL('dashboard/dashboard.html') });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'OPEN_DASHBOARD') {
    chrome.tabs.create({ url: chrome.runtime.getURL('dashboard/dashboard.html') + '?owner=' + message.owner + '&repo=' + message.repo });
    return true;
  }

  if (message.type === 'START_SCAN') {
    const { owner, repo, tabId } = message;
    const sendProgress = msg => chrome.tabs.sendMessage(tabId, { type: 'SCAN_PROGRESS', message: msg });
    const sendError = err => chrome.tabs.sendMessage(tabId, { type: 'SCAN_ERROR', error: err });

    (async () => {
      try {
        const config = await getConfig();

        sendProgress('Fetching repository file tree...');
        const tree = await getRepoTree(owner, repo, config.githubToken);

        sendProgress(`Scoring ${tree.length} files by risk level...`);
        const ranked = filterAndRankFiles(tree);
        const { selectedFiles, estimatedTokens } = selectFilesWithinBudget(ranked);

        sendProgress(`Fetching all ${selectedFiles.length} files in parallel...`);
        const fetchResults = await Promise.all(
          selectedFiles.map(f => getFileContent(owner, repo, f.path, config.githubToken))
        );
        const fileContents = fetchResults.filter(Boolean);

        sendProgress(`Analysing ${fileContents.length} files with ${config.provider}...`);
        const result = await analyzeFiles(fileContents, sendProgress);

        const history = await getScanHistory(owner, repo);
        const diff = diffScans(history[0] || null, result);

        const scanResult = {
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          owner, repo,
          riskScore: result.repo_risk_score,
          summary: result.summary,
          findings: result.findings,
          provider: result.provider,
          model: result.model,
          filesScanned: fileContents.length,
          totalFilesInRepo: tree.length,
          truncated: result.truncated || false
        };

        await saveScan(owner, repo, scanResult);
        chrome.tabs.sendMessage(tabId, { type: 'SCAN_COMPLETE', scanResult, diff });

      } catch(err) {
        sendError(err.message || 'An unexpected error occurred.');
      }
    })();
    return true;
  }

  if (message.type === 'GET_HISTORY') {
    getScanHistory(message.owner, message.repo).then(scans => sendResponse({ scans }));
    return true;
  }

  if (message.type === 'GET_ALL_HISTORY') {
    getAllHistory().then(scans => sendResponse({ scans }));
    return true;
  }

  if (message.type === 'GET_PROVIDERS') {
    sendResponse({ providers: getAvailableProviders() });
    return true;
  }

  if (message.type === 'GET_MODELS') {
    try {
      sendResponse({ models: getModelsForProvider(message.provider) });
    } catch(e) {
      sendResponse({ models: [], error: e.message });
    }
    return true;
  }

  return false;
});