/**
 * Builds a signed Android APK on this machine, with no Expo account.
 *
 *   KYROS_KEYSTORE_DIR=<folder> EXPO_PUBLIC_API_URL=https://… npm run apk
 *
 * Needs JDK 17 and an Android SDK whose licences are accepted. Gradle downloads
 * the rest. `android/` is generated and git-ignored, so change app.json instead.
 *
 * The signing key is made on first use and kept in KYROS_KEYSTORE_DIR, outside
 * git. Keep that folder: Android only updates an installed app when the new APK
 * is signed with the same key.
 */

import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

const windows = process.platform === 'win32';
const root = path.resolve(import.meta.dirname, '..');
const androidDir = path.join(root, 'android');

const url = process.env.EXPO_PUBLIC_API_URL ?? '';
if (!url.startsWith('https://')) {
  throw new Error('Set EXPO_PUBLIC_API_URL to the https address of the API. It is built into the app.');
}
const keyDir = process.env.KYROS_KEYSTORE_DIR;
if (!keyDir) throw new Error('Set KYROS_KEYSTORE_DIR to a private folder outside the repository.');

const sdk =
  process.env.ANDROID_HOME ??
  (windows ? path.join(process.env.LOCALAPPDATA, 'Android/Sdk') : path.join(homedir(), 'Android/Sdk'));

const env = {
  ...process.env,
  ANDROID_HOME: sdk,
  NODE_ENV: 'production',
  // A build that ships must never fill codes in by itself.
  EXPO_PUBLIC_DEV_TOOLS: 'false',
};
const run = (command, args, cwd = root) =>
  // .bat and .cmd files only start through a shell on Windows.
  execFileSync(command, args, { cwd, env, stdio: 'inherit', shell: windows });

// prebuild rewrites the start scripts in package.json, which stay as they are.
const manifest = path.join(root, 'package.json');
const original = readFileSync(manifest);
try {
  run('npx', ['expo', 'prebuild', '--platform', 'android', '--clean', '--no-install']);
} finally {
  writeFileSync(manifest, original);
}
run(
  // The full path, because Windows may not look in the current folder.
  windows ? `"${path.join(androidDir, 'gradlew.bat')}"` : './gradlew',
  [
    'assembleRelease',
    `-PreactNativeArchitectures=${process.env.KYROS_APK_ABIS ?? 'arm64-v8a,armeabi-v7a,x86_64'}`,
    // Compresses the native code. The APK is shared as a file, so its size counts.
    '-Pexpo.useLegacyPackaging=true',
    '--no-daemon',
  ],
  androidDir,
);

const keystore = path.join(keyDir, 'kyros-release.keystore');
const passwordFile = path.join(keyDir, 'kyros-release-password.txt');
if (!existsSync(keystore)) {
  mkdirSync(keyDir, { recursive: true });
  writeFileSync(passwordFile, randomBytes(24).toString('hex'), { mode: 0o600 });
  const password = readFileSync(passwordFile, 'utf8');
  execFileSync(
    'keytool',
    ['-genkeypair', '-keystore', keystore, '-alias', 'kyros', '-keyalg', 'RSA', '-keysize', '4096',
      '-validity', '10000', '-dname', 'CN=Kyros', '-storepass:env', 'KYROS_STOREPASS'],
    { env: { ...env, KYROS_STOREPASS: password }, stdio: 'inherit' },
  );
}

const [buildTools] = readdirSync(path.join(sdk, 'build-tools')).sort().reverse();
const signer = path.join(sdk, 'build-tools', buildTools, 'lib/apksigner.jar');
const output = path.join(root, 'dist', 'kyros.apk');
mkdirSync(path.dirname(output), { recursive: true });
const java = (args) => execFileSync('java', ['-jar', signer, ...args], { stdio: 'inherit' });
java(['sign', '--ks', keystore, '--ks-pass', `file:${passwordFile}`, '--out', output,
  path.join(androidDir, 'app/build/outputs/apk/release/app-release.apk')]);
java(['verify', '--print-certs', output]);
process.stdout.write(`\nAPK for ${url}: ${output}\n`);
