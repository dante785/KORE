import { spawnSync } from 'node:child_process';

// Administrator secrets are managed directly in the Worker runtime via
// wrangler secret put. Do not overwrite them with stale build environment values.
const runtimeKeys = new Set(['ADMIN_PASSWORD', 'GITHUB_TOKEN']);
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !runtimeKeys.has(key)));
const result = spawnSync('npx', ['--yes', 'wrangler', 'deploy', '--keep-vars'], {
  stdio: 'inherit',
  env,
});
if (result.error) console.error('Wrangler could not be started.');
process.exitCode = result.status ?? 1;
