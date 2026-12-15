const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const appVersion = pkg.version || '1.1.0';

let commitShort = '';
if (process.env.VERCEL_GIT_COMMIT_SHA) {
  commitShort = process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 8);
} else if (process.env.GITHUB_SHA) {
  commitShort = process.env.GITHUB_SHA.slice(0, 8);
} else {
  try {
    commitShort = execSync('git rev-parse --short=8 HEAD', { cwd: root, encoding: 'utf8' }).trim();
  } catch {
    commitShort = Date.now().toString(36);
  }
}

const buildId = `${appVersion}-${commitShort}`;
const deployedAt = new Date().toISOString();

// Keep public/sw.js stamped with current buildId so browsers & PWAs auto-detect new deployments
const swPath = path.join(root, 'public', 'sw.js');
if (fs.existsSync(swPath)) {
  let swContent = fs.readFileSync(swPath, 'utf8');
  swContent = swContent
    .replace(/const APP_VERSION = '[^']*';/, `const APP_VERSION = '${appVersion}';`)
    .replace(/const CACHE_NAME = '[^']*';/, `const CACHE_NAME = 'vani-milk-center-v${buildId}';`);
  fs.writeFileSync(swPath, swContent, 'utf8');
}

// Keep build metadata module synced for server & client checks
const metaOutPath = path.join(root, 'src', 'lib', 'version-meta.json');
fs.writeFileSync(
  metaOutPath,
  JSON.stringify(
    {
      version: appVersion,
      buildId,
      deployedAt,
    },
    null,
    2
  ) + '\n',
  'utf8'
);

console.log(`[sync-version] Stamped version ${appVersion} (build ${buildId})`);
