import { readFileSync, writeFileSync } from 'node:fs';

const gradlePath = 'android/app/build.gradle';
const required = [
  'SIB_ANDROID_KEYSTORE',
  'ANDROID_KEYSTORE_PASSWORD',
  'ANDROID_KEY_ALIAS',
  'ANDROID_KEY_PASSWORD',
];
for (const name of required) {
  if (!process.env[name]) throw new Error(`Missing required signing variable: ${name}`);
}

let gradle = readFileSync(gradlePath, 'utf8');
if (!gradle.includes('buildTypes {')) {
  throw new Error('Unsupported Android Gradle layout: buildTypes block not found.');
}
if (gradle.includes('signingConfigs {') && gradle.includes('signingConfig signingConfigs.release')) {
  throw new Error('Release signing is already configured; refusing to duplicate configuration.');
}

const signingConfig = `
    signingConfigs {
        release {
            storeFile file(System.getenv('SIB_ANDROID_KEYSTORE'))
            storePassword System.getenv('ANDROID_KEYSTORE_PASSWORD')
            keyAlias System.getenv('ANDROID_KEY_ALIAS')
            keyPassword System.getenv('ANDROID_KEY_PASSWORD')
        }
    }

`;
gradle = gradle.replace('    buildTypes {', signingConfig + '    buildTypes {');
const releaseBlock = /release\s*\{/;
if (!releaseBlock.test(gradle)) {
  throw new Error('Unsupported Android Gradle layout: release build type not found.');
}
gradle = gradle.replace(releaseBlock, 'release {\n            signingConfig signingConfigs.release');
writeFileSync(gradlePath, gradle);
console.log('Android release signing configured from environment secrets.');
