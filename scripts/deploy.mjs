import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const keys = ['ADMIN_PASSWORD', 'GITHUB_TOKEN'];
const secrets = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
const missing = keys.filter((key) => !secrets[key]?.trim());
if (missing.length) {
  console.error('Missing Cloudflare build secrets: ' + missing.join(', '));
  process.exit(1);
}
if (secrets.ADMIN_PASSWORD.length < 24) {
  console.error('ADMIN_PASSWORD must contain at least 24 characters.');
  process.exit(1);
}
const dir = mkdtempSync(join(tmpdir(), 'kore-deploy-'));
const path = join(dir, 'secrets.json');
let status = 1;
try {
  writeFileSync(path, JSON.stringify(secrets), { mode: 0o600, flag: 'wx' });
  const result = spawnSync('npx', ['--yes', 'wrangler', 'deploy', '--secrets-file', path], {
    stdio: 'inherit',
    env: Object.fromEntries(Object.entries(process.env).filter(([key]) => !keys.includes(key))),
  });
  status = result.status ?? 1;
  if (result.error) console.error('Wrangler could not be started.');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
process.exitCode = status;
