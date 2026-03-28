import { diffScans, formatDiffSummary } from '../utils/diff-engine.js';
import { exportAsJSON, exportAsPDF } from '../utils/export.js';
import { getConfig } from '../utils/storage.js';
import { analyzeFiles } from '../utils/ai-router.js';

let currentScanResult = null;
let currentOwner = null;
let currentRepo = null;
let allFindings = [];
let renderedCount = 0;
const BATCH_SIZE = 10;
let activeFilter = 'all';

document.addEventListener('DOMContentLoaded', () => {
  const urlParams = new URLSearchParams(window.location.search);
  const ownerParam = urlParams.get('owner');
  const repoParam = urlParams.get('repo');

  setupTabs();
  setupFilters();
  
  document.getElementById('scan-btn').addEventListener('click', () => {
    const input = document.getElementById('repo-input').value.trim();
    if (!input || !input.includes('/')) {
      showScanError('Enter a valid repository in format: owner/repository');
      return;
    }
    const [owner, repo] = input.split('/');
    startScan(owner, repo);
  });

  document.getElementById('cancel-scan-btn').addEventListener('click', () => {
    window.location.reload();
  });

  document.getElementById('settings-btn').addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  document.getElementById('load-more-btn').addEventListener('click', () => {
    renderNextBatch();
  });

  document.getElementById('export-json-btn').addEventListener('click', () => {
    if (currentScanResult) exportAsJSON(currentScanResult);
  });

  document.getElementById('export-pdf-btn').addEventListener('click', () => {
    exportAsPDF();
  });

  chrome.runtime.onMessage.addListener(handleServiceWorkerMessage);

  loadHistoryTab();

  if (ownerParam && repoParam) {
    document.getElementById('repo-input').value = `${ownerParam}/${repoParam}`;
    startScan(ownerParam, repoParam);
  } else {
    document.getElementById('repo-input').focus();
  }
});

function setupTabs() {
  const tabs = document.querySelectorAll('.tab-btn');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      
      document.querySelectorAll('main').forEach(m => m.classList.add('hidden'));
      document.getElementById(tab.dataset.tab).classList.remove('hidden');
    });
  });
}

function setupFilters() {
  const btns = document.querySelectorAll('.filter-btn');
  btns.forEach(btn => {
    btn.addEventListener('click', () => {
      btns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeFilter = btn.dataset.severity;
      renderFindings(allFindings);
    });
  });
}

function showSection(name) {
  document.getElementById('scan-input-section').classList.toggle('hidden', name !== 'input');
  document.getElementById('scan-progress-section').classList.toggle('hidden', name !== 'progress');
  document.getElementById('results-section').classList.toggle('hidden', name !== 'results');
}

function showScanError(msg) {
  showSection('input');
  const errDiv = document.getElementById('scan-input-error');
  errDiv.textContent = msg;
  errDiv.classList.remove('hidden');
  setTimeout(() => errDiv.classList.add('hidden'), 8000);
}

function startScan(owner, repo) {
  if (!owner || !repo) {
    showScanError('Enter a valid repository in format: owner/repository');
    return;
  }
  
  currentOwner = owner;
  currentRepo = repo;
  
  showSection('progress');
  document.getElementById('progress-message').textContent = 'Starting scan...';
  
  chrome.tabs.getCurrent((tab) => {
    chrome.runtime.sendMessage({
      type: 'START_SCAN',
      owner,
      repo,
      tabId: tab ? tab.id : null
    });
  });
}

function handleServiceWorkerMessage(message) {
  if (message.type === 'SCAN_PROGRESS') {
    document.getElementById('progress-message').textContent = message.message;
  } else if (message.type === 'SCAN_ERROR') {
    showScanError(message.error);
  } else if (message.type === 'SCAN_COMPLETE') {
    displayResults(message.scanResult, message.diff);
  }
}

function getSeverityOrder(sev) {
  const order = { 'CRITICAL': 0, 'HIGH': 1, 'MEDIUM': 2, 'LOW': 3, 'INFO': 4 };
  return order[sev] ?? 5;
}

function displayResults(scanResult, diff) {
  currentScanResult = scanResult;
  allFindings = scanResult.findings;
  
  showSection('results');
  
  const scoreNum = document.getElementById('risk-score-number');
  scoreNum.textContent = scanResult.riskScore;
  scoreNum.className = 'score-number ' + (scanResult.riskScore < 30 ? 'risk-low' : (scanResult.riskScore < 70 ? 'risk-medium' : 'risk-high'));
  
  const fill = document.getElementById('risk-bar-fill');
  fill.className = 'risk-bar-fill ' + (scanResult.riskScore < 30 ? 'risk-low-fill' : (scanResult.riskScore < 70 ? 'risk-medium-fill' : 'risk-high-fill'));
  setTimeout(() => { fill.style.width = scanResult.riskScore + '%'; }, 50);
  
  const sum = scanResult.summary;
  document.querySelector('#count-critical .val').textContent = sum.critical || 0;
  document.querySelector('#count-high .val').textContent = sum.high || 0;
  document.querySelector('#count-medium .val').textContent = sum.medium || 0;
  document.querySelector('#count-low .val').textContent = sum.low || 0;
  document.querySelector('#count-info .val').textContent = sum.info || 0;
  
  const trendDiv = document.getElementById('trend-summary');
  if (diff && !diff.isFirstScan) {
    trendDiv.textContent = formatDiffSummary(diff);
    trendDiv.classList.remove('hidden');
  } else {
    trendDiv.classList.add('hidden');
  }
  
  document.getElementById('scan-meta').textContent = `SCANNED: ${scanResult.filesScanned} FILES | PROVIDER: ${scanResult.provider.toUpperCase()} | MODEL: ${scanResult.model.toUpperCase()}`;
  
  const warningDiv = document.getElementById('scan-truncated-warning');
  if (scanResult.truncated) {
    warningDiv.classList.remove('hidden');
  } else {
    warningDiv.classList.add('hidden');
  }
  
  renderHeatmap(scanResult);
  renderFindings(allFindings);
  
  document.getElementById('reports-empty').classList.add('hidden');
  document.getElementById('export-options').classList.remove('hidden');
  
  loadHistoryTab();
}

function renderFindings(findings) {
  findings.sort((a, b) => getSeverityOrder(a.severity) - getSeverityOrder(b.severity));
  document.getElementById('findings-count').textContent = findings.length;
  document.getElementById('findings-list').innerHTML = '';
  renderedCount = 0;
  renderNextBatch();
}

function renderNextBatch() {
  const filtered = activeFilter === 'all' 
    ? allFindings 
    : allFindings.filter(f => f.severity === activeFilter);
    
  const list = document.getElementById('findings-list');
  const end = Math.min(renderedCount + BATCH_SIZE, filtered.length);
  
  for (let i = renderedCount; i < end; i++) {
    list.appendChild(createFindingCard(filtered[i]));
  }
  
  renderedCount = end;
  document.getElementById('findings-load-more').classList.toggle('hidden', renderedCount >= filtered.length);
}

function escapeHTML(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatCategory(cat) {
  return String(cat).replace(/_/g, ' ').toUpperCase();
}

function createFindingCard(finding) {
  const div = document.createElement('div');
  div.className = `finding-card sev-border-${finding.severity}`;
  
  const githubLink = `https://github.com/${currentOwner}/${currentRepo}/blob/HEAD/${finding.file}${finding.line_hint ? '#L' + finding.line_hint : ''}`;
  
  let html = `
    <div class="card-header">
      <span class="severity-badge sev-${finding.severity}">${finding.severity}</span>
      <span class="category-tag">${escapeHTML(formatCategory(finding.category))}</span>
      <span class="finding-title">${escapeHTML(finding.title)}</span>
    </div>
    <div class="finding-desc">${escapeHTML(finding.description)}</div>
    <div class="finding-file">
      ${escapeHTML(finding.file)}${finding.line_hint ? ` : ~L${finding.line_hint}` : ''}
      <a href="${githubLink}" target="_blank">[ VIEW ON GITHUB → ]</a>
    </div>
  `;

  if (finding.evidence && finding.evidence.trim() !== '') {
    html += `<div class="evidence-block">${escapeHTML(finding.evidence)}</div>`;
  }
  
  if (finding.remediation) {
    html += `<div class="remediation-row">&gt; ${escapeHTML(finding.remediation)}</div>`;
  }
  
  html += `
    <div class="card-actions">
      <span class="cwe-tag">${finding.cwe || finding.id || ''}</span>
      <button class="action-btn suggest-fix-btn">[ ✦ SUGGEST FIX ]</button>
    </div>
    <div class="fix-result hidden">
      <div class="fix-loading">Requesting fix from AI...</div>
      <pre class="fix-code hidden"></pre>
    </div>
  `;
  
  div.innerHTML = html;
  
  const fixBtn = div.querySelector('.suggest-fix-btn');
  fixBtn.addEventListener('click', () => suggestFix(finding, div));
  
  return div;
}

async function suggestFix(finding, cardElement) {
  const resultDiv = cardElement.querySelector('.fix-result');
  const loadingDiv = cardElement.querySelector('.fix-loading');
  const codePre = cardElement.querySelector('.fix-code');
  
  resultDiv.classList.remove('hidden');
  loadingDiv.classList.remove('hidden');
  codePre.classList.add('hidden');
  
  try {
    const config = await getConfig();
    const github = await import('../utils/github-api.js');
    const fileData = await github.getFileContent(currentOwner, currentRepo, finding.file, config.githubToken);
    
    let promptContent = `Provide a code fix for this security vulnerability:\nTitle: ${finding.title}\nDescription: ${finding.description}\nEvidence: ${finding.evidence}\n`;
    if (fileData) {
      promptContent += `\nFile Content:\n${fileData.content}\n`;
    }
    
    // Create a temporary file object to use with analyzeFiles
    const tempFiles = [{ path: 'prompt.txt', content: promptContent + '\nReturn JSON format. Use schema {"findings": [], "remediation_code": "your fixed code block"}' }];
    
    // We import provider dynamically to avoid full dependency cycle or we can just send a message
    // but the instruction implies calling it directly or via router. 
    // Wait, ai-router analyzeFiles expects standard file array and uses standard prompt.
    // Let's use a simpler fetch since analyzeFiles uses a fixed system prompt.
    const res = await analyzeFiles(tempFiles, () => {});
    
    loadingDiv.classList.add('hidden');
    codePre.textContent = (res.remediation_code || finding.remediation || 'No detailed code suggestion available.');
    codePre.classList.remove('hidden');
  } catch (err) {
    loadingDiv.classList.add('hidden');
    codePre.textContent = 'Error fetching fix: ' + err.message;
    codePre.classList.remove('hidden');
  }
}

function renderHeatmap(scanResult) {
  const container = document.getElementById('heatmap-container');
  if (!window.d3 || !window.d3.treemap) {
    container.innerHTML = '<div style="padding: 24px; text-align: center; color: var(--text-secondary)">D3 library not loaded. (Run Step 23)</div>';
    return;
  }
  
  const folderMap = {};
  scanResult.findings.forEach(f => {
    const folder = f.file.includes('/') ? f.file.split('/')[0] : 'root';
    if (!folderMap[folder]) {
      folderMap[folder] = { name: folder, count: 0, maxSeverity: 'INFO' };
    }
    folderMap[folder].count++;
    
    if (getSeverityOrder(f.severity) < getSeverityOrder(folderMap[folder].maxSeverity)) {
      folderMap[folder].maxSeverity = f.severity;
    }
  });
  
  const data = {
    name: "root",
    children: Object.values(folderMap).map(v => ({ name: v.name, value: v.count, maxSeverity: v.maxSeverity }))
  };
  
  container.innerHTML = '';
  
  const width = container.clientWidth || 700;
  const height = 280;
  
  const root = d3.hierarchy(data).sum(d => d.value).sort((a, b) => b.value - a.value);
  d3.treemap().size([width, height]).padding(2)(root);
  
  const colorMap = {
    CRITICAL: 'var(--critical-bg)', HIGH: 'var(--high-bg)', MEDIUM: 'var(--medium-bg)', LOW: 'var(--low-bg)', INFO: 'var(--info-bg)'
  };
  const borderMap = {
    CRITICAL: 'var(--critical)', HIGH: 'var(--high)', MEDIUM: 'var(--medium)', LOW: 'var(--low)', INFO: 'var(--info-color)'
  };
  
  const svg = d3.select(container).append('svg')
    .attr('width', width)
    .attr('height', height)
    .style('font-family', 'var(--font)');
    
  const nodes = svg.selectAll('g').data(root.leaves()).enter().append('g')
    .attr('transform', d => `translate(${d.x0},${d.y0})`);
    
  nodes.append('rect')
    .attr('width', d => Math.max(0, d.x1 - d.x0))
    .attr('height', d => Math.max(0, d.y1 - d.y0))
    .attr('fill', d => colorMap[d.data.maxSeverity] || '#333')
    .attr('stroke', d => borderMap[d.data.maxSeverity] || '#555')
    .attr('stroke-width', 1);
    
  nodes.append('text')
    .attr('x', 6)
    .attr('y', 16)
    .text(d => d.data.name)
    .attr('font-size', '12px')
    .attr('fill', 'var(--text-primary)')
    .attr('clip-path', d => `polygon(0 0, ${d.x1 - d.x0}px 0, ${d.x1 - d.x0}px ${d.y1 - d.y0}px, 0 ${d.y1 - d.y0}px)`);
    
  nodes.append('text')
    .attr('x', 6)
    .attr('y', 30)
    .text(d => `${d.data.value} issue(s)`)
    .attr('font-size', '10px')
    .attr('fill', 'var(--text-secondary)')
    .attr('clip-path', d => `polygon(0 0, ${d.x1 - d.x0}px 0, ${d.x1 - d.x0}px ${d.y1 - d.y0}px, 0 ${d.y1 - d.y0}px)`);
}

function loadHistoryTab() {
  chrome.runtime.sendMessage({ type: 'GET_ALL_HISTORY' }, (response) => {
    const list = document.getElementById('history-list');
    const empty = document.getElementById('history-empty');
    list.innerHTML = '';
    
    if (!response || !response.scans || response.scans.length === 0) {
      empty.classList.remove('hidden');
      return;
    }
    
    empty.classList.add('hidden');
    
    const grouped = {};
    response.scans.forEach(scan => {
      const key = `${scan.owner}/${scan.repo}`;
      if (!grouped[key]) grouped[key] = scan;
    });
    
    Object.values(grouped).forEach(scan => {
      const div = document.createElement('div');
      div.className = 'history-item';
      
      const date = new Date(scan.timestamp).toLocaleDateString();
      
      div.innerHTML = `
        <div class="history-info">
          <strong>${escapeHTML(scan.owner)}/${escapeHTML(scan.repo)}</strong>
          <div class="history-meta">Date: ${date} | Score: ${scan.riskScore}</div>
        </div>
        <button class="action-btn rescan-btn">[ RE-SCAN ]</button>
      `;
      
      div.querySelector('.rescan-btn').addEventListener('click', () => {
        document.querySelector('.tab-btn[data-tab="tab-audit"]').click();
        document.getElementById('repo-input').value = `${scan.owner}/${scan.repo}`;
        startScan(scan.owner, scan.repo);
      });
      
      list.appendChild(div);
    });
  });
}