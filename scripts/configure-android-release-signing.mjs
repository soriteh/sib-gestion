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
const buildTypesIndex = gradle.indexOf('buildTypes {');
if (buildTypesIndex < 0) {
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
gradle = gradle.slice(0, buildTypesIndex) + signingConfig + gradle.slice(buildTypesIndex);

const updatedBuildTypesIndex = gradle.indexOf('buildTypes {');
const releaseIndex = gradle.indexOf('release {', updatedBuildTypesIndex);
if (releaseIndex < 0) {
  throw new Error('Unsupported Android Gradle layout: release build type not found.');
}
const insertionPoint = releaseIndex + 'release {'.length;
gradle = gradle.slice(0, insertionPoint) +
  '\n            signingConfig signingConfigs.release' +
  gradle.slice(insertionPoint);
writeFileSync(gradlePath, gradle);
console.log('Android release signing configured from environment secrets.');
