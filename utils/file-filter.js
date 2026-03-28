export function filterAndRankFiles(treeItems) {
  const scored = treeItems.map(item => ({
    ...item,
    score: scoreFile(item.path)
  }));
  
  return scored.filter(f => f.score > 0).sort((a, b) => b.score - a.score);
}

export function selectFilesWithinBudget(rankedFiles) {
  let estimatedTokens = 0;
  for (const f of rankedFiles) {
    estimatedTokens += Math.ceil(f.size / 4);
  }
  
  return {
    selectedFiles: rankedFiles,
    skippedFiles: [],
    estimatedTokens
  };
}

function scoreFile(filePath) {
  const lowerPath = filePath.toLowerCase();
  const segments = lowerPath.split('/');
  const name = segments[segments.length - 1];
  
  // Exclude ignored paths completely
  const ignorePatterns = ['node_modules/', 'vendor/', '.git/', 'dist/', 'build/', 'coverage/', '__pycache__/'];
  if (ignorePatterns.some(p => lowerPath.includes(p))) return 0;
  
  const ignoreExact = ['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml'];
  if (ignoreExact.includes(name)) return 0;

  // Score 1000 — Critical secrets
  const secretExact = ['.env', '.env.local', '.env.production', '.env.development', '.env.staging', '.env.test', '.env.backup', 'id_rsa', 'id_dsa', 'id_ecdsa', 'id_ed25519', '.npmrc', '.pypirc'];
  const secretExt = ['.pem', '.key', '.p12', '.pfx', '.jks', '.keystore'];
  if (secretExact.includes(name) || secretExt.some(ext => name.endsWith(ext))) return 1000;
  if (lowerPath.includes('.aws/credentials') || lowerPath.includes('.aws/config') || lowerPath.includes('.ssh/')) return 1000;
  const secretKeywords = ['secret', 'credential', 'password', 'passwd', 'private_key', 'api_key', 'auth_token'];
  if (secretKeywords.some(kw => name.includes(kw))) return 1000;

  // Score 800 — Dependencies
  const depsExact = ['package.json', 'requirements.txt', 'requirements.in', 'pipfile', 'pipfile.lock', 'pom.xml', 'build.gradle', 'build.gradle.kts', 'cargo.toml', 'cargo.lock', 'go.mod', 'go.sum', 'gemfile', 'gemfile.lock', 'composer.json', 'pubspec.yaml'];
  if (depsExact.includes(name)) return 800;

  // Score 750 — CI/CD
  if (lowerPath.match(/\.github\/workflows\/.*\.ya?ml$/)) return 750;
  const ciExact = ['dockerfile', 'docker-compose.yml', 'docker-compose.yaml', 'jenkinsfile', '.travis.yml'];
  if (ciExact.includes(name)) return 750;
  if (lowerPath.includes('.circleci/') || lowerPath.includes('.gitlab-ci')) return 750;

  // Score 700 — Database
  const dbExt = ['.sql', '.prisma'];
  const dbExact = ['schema.rb', 'database.yml', 'database.yaml', 'models.py'];
  const dbKeywords = ['schema', 'migration', 'migrate', 'seed'];
  if (dbExt.some(ext => name.endsWith(ext)) || dbExact.includes(name) || dbKeywords.some(kw => name.includes(kw))) return 700;

  // Score 600 — Auth source files
  const sourceExts = ['.js', '.ts', '.py', '.go', '.java', '.rb', '.php', '.cs'];
  const authKeywords = ['auth', 'login', 'jwt', 'token', 'oauth', 'session', 'password', 'crypto', 'encrypt', 'decrypt', 'permission', 'role', 'acl'];
  if (authKeywords.some(kw => name.includes(kw)) && sourceExts.some(ext => name.endsWith(ext))) return 600;

  // Score 500 — Server config
  const serverExact = ['nginx.conf', 'apache.conf', '.htaccess', 'web.config', 'httpd.conf'];
  if (serverExact.includes(name)) return 500;
  const configKeywords = ['cors', 'csp', 'security', 'config', 'settings', 'configuration'];
  const configExts = ['.yml', '.yaml', '.json', '.toml', '.ini', '.cfg'];
  if (configKeywords.some(kw => name.includes(kw)) && configExts.some(ext => name.endsWith(ext))) return 500;

  // Score 300 — General source
  const genSourceExts = ['.js', '.ts', '.jsx', '.tsx', '.py', '.go', '.java', '.rb', '.php', '.cs', '.cpp', '.c', '.swift', '.kt', '.rs'];
  if (genSourceExts.some(ext => name.endsWith(ext))) {
    const pathDepth = segments.length - 1;
    return Math.max(100, 300 - (pathDepth * 10));
  }

  // Check if it looks like a binary or minified file to omit based on general extensions
  const skipExts = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.svg', '.woff', '.woff2', '.ttf', '.eot', '.mp4', '.mp3', '.wav', '.pdf', '.zip', '.tar', '.gz', '.rar', '.7z', '.exe', '.dll', '.so', '.dylib', '.bin', '.wasm', '.pyc', '.class', '.jar', '.min.js', '.min.css', '.map'];
  if (skipExts.some(ext => name.endsWith(ext))) return 0;
  
  // Avoid common documentation files
  const docExts = ['.md', '.txt', '.rst'];
  if (docExts.some(ext => name.endsWith(ext))) return 0;

  return 100;
}