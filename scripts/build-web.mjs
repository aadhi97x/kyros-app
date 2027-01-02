/**
 * Builds the app for the browser, into the web site's public folder. The site
 * serves it at /app, for iPhones and for anybody who installs nothing.
 *
 *   npm run build:web
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const site = path.resolve(process.env.KYROS_WEB_DIR ?? '../kyros-web');
if (!existsSync(path.join(site, 'next.config.ts'))) {
  console.error(`The web site is not at ${site}. Set KYROS_WEB_DIR.`);
  process.exit(1);
}
const built = path.resolve('dist/web');
rmSync(built, { recursive: true, force: true });
// The site and the app then share one address, so no API address is built in.
const env = { ...process.env, EXPO_PUBLIC_API_URL: '', EXPO_PUBLIC_DEV_TOOLS: '', KYROS_BASE_URL: '/app' };
const { status } = spawnSync('npx', ['expo', 'export', '--platform', 'web', '--output-dir', 'dist/web', ...(process.argv.includes('--keep-cache') ? [] : ['--clear'])], {
  stdio: 'inherit',
  shell: true,
  env,
});
if (status !== 0) process.exit(status ?? 1);

// Hosts leave out every folder called node_modules, and the icons would go with it.
renameSync(path.join(built, 'assets', 'node_modules'), path.join(built, 'assets', 'vendor'));
const scripts = path.join(built, '_expo', 'static', 'js', 'web');
for (const name of readdirSync(scripts)) {
  const file = path.join(scripts, name);
  writeFileSync(file, readFileSync(file, 'utf8').replaceAll('/assets/node_modules/', '/assets/vendor/'));
}

const target = path.join(site, 'public', 'app');
rmSync(target, { recursive: true, force: true });
cpSync(built, target, { recursive: true });
console.info(`Wrote ${target}`);
