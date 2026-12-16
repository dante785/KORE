import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const keys = ['ADMIN_PASSWORD', 'GITHUB_TOKEN'];
const secrets = {};
for (const key of keys) {
  const value = process.env[key];
  if (!value?.trim()) {
    console.warn('No build value for ' + key + '; preserving existing runtime secret.');
    continue;
  }
  if (key === 'ADMIN_PASSWORD' && (value.length < 24 || value.length > 256)) {
    console.warn('ADMIN_PASSWORD length is invalid; preserving existing runtime secret.');
    continue;
  }
  secrets[key] = value;
}
const dir = mkdtempSync(join(tmpdir(), 'kore-deploy-'));
const path = join(dir, 'secrets.json');
let status = 1;
try {
  // Wrangler preserves existing runtime secrets that are absent from this file.
  // Public-site deployment must remain independent of admin configuration.
  writeFileSync(path, JSON.stringify(secrets), { mode: 0o600, flag: 'wx' });
  const result = spawnSync('npx', ['--yes', 'wrangler', 'deploy', '--keep-vars', '--secrets-file', path], {
    stdio: 'inherit',
    env: Object.fromEntries(Object.entries(process.env).filter(([key]) => !keys.includes(key))),
  });
  status = result.status ?? 1;
  if (result.error) console.error('Wrangler could not be started.');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
process.exitCode = status;
