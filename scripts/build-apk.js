const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const args = new Set(process.argv.slice(2));
const shouldInstall = args.has('--install') || args.has('-i');
const isDebug = args.has('--debug') || args.has('-d');

const rootDir = path.resolve(__dirname, '..');
const androidDir = path.join(rootDir, 'android');
const isWindows = process.platform === 'win32';
const gradlew = isWindows ? 'gradlew.bat' : './gradlew';
const gradleTask = isDebug ? 'assembleDebug' : 'assembleRelease';
const variant = isDebug ? 'debug' : 'release';
const apkPath = path.join(
  androidDir,
  'app',
  'build',
  'outputs',
  'apk',
  variant,
  `app-${variant}.apk`,
);

function resolveAdb() {
  const sdkRoot = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (sdkRoot) {
    const candidate = path.join(
      sdkRoot,
      'platform-tools',
      isWindows ? 'adb.exe' : 'adb',
    );
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return 'adb';
}

function getConnectedDevice(adbBin) {
  const output = execFileSync(adbBin, ['devices'], { encoding: 'utf8' });
  const devices = output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('List of devices'))
    .map((line) => line.split(/\s+/))
    .filter((parts) => parts.length >= 2 && parts[1] === 'device')
    .map((parts) => parts[0]);

  if (devices.length === 0) {
    return null;
  }

  // Prefer USB device over wireless mDNS entry if both are connected
  return devices.find((id) => !id.includes('_adb-tls-connect')) || devices[0];
}

console.log(`Building ${variant} APK (${gradleTask})...`);
const buildResult = spawnSync(gradlew, [gradleTask], {
  cwd: androidDir,
  stdio: 'inherit',
  shell: isWindows,
});

if (buildResult.status !== 0) {
  process.exit(buildResult.status || 1);
}

if (!fs.existsSync(apkPath)) {
  console.error(`APK not found at expected path: ${apkPath}`);
  process.exit(1);
}

const sizeMb = (fs.statSync(apkPath).size / (1024 * 1024)).toFixed(2);
console.log(`APK built successfully: ${apkPath} (${sizeMb} MB)`);

if (shouldInstall) {
  const adbBin = resolveAdb();
  const deviceId = getConnectedDevice(adbBin);
  if (!deviceId) {
    console.error('No connected Android device found. Connect a device with USB debugging enabled and try again.');
    process.exit(1);
  }

  console.log(`Installing APK on device ${deviceId}...`);
  const installResult = spawnSync(adbBin, ['-s', deviceId, 'install', '-r', apkPath], {
    stdio: 'inherit',
  });

  if (installResult.status !== 0) {
    process.exit(installResult.status || 1);
  }
  console.log(`APK installed on ${deviceId}.`);
}
