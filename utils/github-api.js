export async function getRepoTree(owner, repo, githubToken) {
  const headers = { 'Accept': 'application/vnd.github.v3+json' };
  if (githubToken) {
    headers['Authorization'] = `Bearer ${githubToken}`;
  }

  const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/trees/HEAD?recursive=1`, { headers });
  
  if (!res.ok) {
    if (res.status === 404) throw new Error("Repository not found or is private. Add a GitHub token in Settings for private repos.");
    if (res.status === 401) throw new Error("GitHub token is invalid. Check your token in Settings.");
    if (res.status === 403) {
      const remaining = res.headers.get('X-RateLimit-Remaining');
      if (remaining === '0') {
        throw new Error("GitHub rate limit reached. Add a GitHub token in Settings to get 5,000 requests/hour.");
      }
      throw new Error(`GitHub API error: ${res.status}`);
    }
    if (res.status === 429) throw new Error("GitHub rate limited this request. Add a GitHub Personal Access Token in Settings to increase your rate limit to 5,000 requests/hour.");
    if (res.status === 422) throw new Error("Repository is empty or has no commits yet.");
    
    throw new Error(`GitHub API error: ${res.status}`);
  }

  const data = await res.json().catch(() => {
    throw new Error("Cannot reach GitHub. Check your internet connection.");
  });

  return data.tree.filter(item => item.type === 'blob');
}

export async function getFileContent(owner, repo, filePath, githubToken) {
  const skipExtensions = [
    '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.svg', 
    '.woff', '.woff2', '.ttf', '.eot', 
    '.mp4', '.mp3', '.wav', '.pdf', 
    '.zip', '.tar', '.gz', '.rar', '.7z', 
    '.exe', '.dll', '.so', '.dylib', '.bin', '.wasm', 
    '.pyc', '.class', '.jar'
  ];

  if (skipExtensions.some(ext => filePath.toLowerCase().endsWith(ext))) {
    return null;
  }

  const headers = { 'Accept': 'application/vnd.github.v3+json' };
  if (githubToken) {
    headers['Authorization'] = `Bearer ${githubToken}`;
  }

  const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${filePath}`, { headers });

  if (res.status === 404) return null;
  if (res.status === 429) {
    throw new Error("GitHub rate limited this request. Add a GitHub Personal Access Token in Settings.");
  }
  if (!res.ok) return null;

  const data = await res.json();
  if (!data.content) return null;

  try {
    const decoded = atob(data.content.replace(/\n/g, ''));
    return { path: filePath, content: decoded, size: data.size };
  } catch (e) {
    return null;
  }
}

export function estimateTokenCount(text) {
  return Math.ceil(text.length / 4);
}