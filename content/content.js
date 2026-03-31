(function() {
  const match = window.location.pathname.match(/^\/([^\/]+)\/([^\/]+)/)
  if (!match) return;
  const [, owner, repo] = match;
  const skipNames = ['settings','notifications','explore','marketplace','topics','collections'];
  if (skipNames.includes(owner) || skipNames.includes(repo) || repo.startsWith('.')) return;

  const SHIELD_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>`;

  async function initTheme() {
    const { reavl_theme } = await chrome.storage.local.get({ reavl_theme: 'dark' });
    applyTheme(reavl_theme);
  }

  function applyTheme(theme) {
    const isDark = theme === 'dark';
    const root = document.documentElement;
    if (isDark) {
      root.style.setProperty('--reavl-bg', '#0d1117');
      root.style.setProperty('--reavl-accent', '#00bcd4');
      root.style.setProperty('--reavl-border', 'rgba(0, 188, 212, 0.35)');
      root.style.setProperty('--reavl-bg-hover', 'rgba(0, 188, 212, 0.1)');
      root.style.setProperty('--reavl-border-hover', 'rgba(0, 188, 212, 0.7)');
    } else {
      root.style.setProperty('--reavl-bg', '#ffffff');
      root.style.setProperty('--reavl-accent', '#0284c7');
      root.style.setProperty('--reavl-border', '#d0d7de');
      root.style.setProperty('--reavl-bg-hover', '#f6f8fa');
      root.style.setProperty('--reavl-border-hover', '#0284c7');
    }
  }

  chrome.storage.onChanged.addListener((changes) => {
    if (changes.reavl_theme) {
      applyTheme(changes.reavl_theme.newValue);
    }
  });

  initTheme();

  function injectButton() {
    if (document.getElementById('reavl-audit-btn')) return;
    const targets = ['#repository-details-container','.gh-header-actions','.pagehead-actions','[data-testid="repository-header-title-container"]'];
    let target = null;
    for (const s of targets) { 
      target = document.querySelector(s); 
      if (target) break; 
    }
    if (!target) return;

    const btn = document.createElement('button');
    btn.id = 'reavl-audit-btn';
    btn.title = 'Audit this repository with Reavl';
    btn.innerHTML = `${SHIELD_SVG} Audit`;

    btn.addEventListener('click', () => {
      btn.disabled = true;
      btn.textContent = 'Opening...';
      chrome.runtime.sendMessage({ type: 'OPEN_DASHBOARD', owner, repo });
      setTimeout(() => { 
        btn.disabled = false; 
        btn.innerHTML = `${SHIELD_SVG} Audit`; 
      }, 2000);
    });

    target.appendChild(btn);
  }

  const observer = new MutationObserver(() => injectButton());
  observer.observe(document.body, { childList: true, subtree: true });
  injectButton();

  const orig = history.pushState.bind(history);
  history.pushState = function(...args) { 
    orig(...args); 
    setTimeout(injectButton, 600); 
  };
  window.addEventListener('popstate', () => setTimeout(injectButton, 600));
})();