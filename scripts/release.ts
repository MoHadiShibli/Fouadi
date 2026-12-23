// Builds a release (docs/release.md): npm run release.
//
// Refuses to start unless what goes out is what is committed, in the official fonts, with notes in
// CHANGELOG.md and the release key at hand. Leaves in dist/<version>/ only files that passed the
// checks, with their SHA-256 sums and the notes. It uploads nothing: it ends with the command that
// makes a draft on GitHub, which nobody sees until it is published.

import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';

import { unzipSync } from 'fflate';

import { apkProblems, notesFor, pageAlignment } from './release/checks';

/** The release key's certificate, written at the first release: every later one must match it. */
const CERTIFICATE = 'scripts/release/certificate.txt';
const PHONE_ABIS = ['arm64-v8a', 'armeabi-v7a'];

type Env = NodeJS.ProcessEnv;

const run = (command: string, options: { cwd?: string; env?: Env } = {}) =>
  void execSync(command, { ...options, stdio: 'inherit' });
const read = (command: string, env?: Env) =>
  execSync(command, { env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim();

/** Asks without showing what is typed. */
async function askHidden(question: string): Promise<string> {
  process.stdout.write(question);
  const hidden = new Writable({ write: (_chunk, _encoding, done) => done() });
  const prompt = createInterface({ input: process.stdin, output: hidden, terminal: true });
  const answer = await prompt.question('');
  prompt.close();
  process.stdout.write('\n');
  return answer;
}

/** A tool of the newest Android build tools installed, quoted for the shell. */
function buildTool(name: string): string {
  const folder = join(process.env.ANDROID_HOME ?? '', 'build-tools');
  const newest = readdirSync(folder)
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .at(-1);
  if (!newest) throw new Error(`No Android build tools in ${folder}`);
  return `"${join(folder, newest, name)}"`;
}

/** Throws unless the APK may go out; gives the certificate it is signed with. */
function checkApk(apk: string, version: string): string {
  const problems = apkProblems(read(`${buildTool('aapt2')} dump badging "${apk}"`), version);
  read(`${buildTool('zipalign')} -c -P 16 4 "${apk}"`);
  const libraries = unzipSync(readFileSync(apk), {
    filter: ({ name }) => /^lib\/arm64-v8a\/.*\.so$/.test(name),
  });
  for (const [name, library] of Object.entries(libraries)) {
    if (pageAlignment(library) < 16_384) problems.push(`Not built for 16 KB pages: ${name}`);
  }
  const signature = read(`${buildTool('apksigner')} verify --print-certs "${apk}"`);
  const certificate = /certificate SHA-256 digest: ([0-9a-f]{64})/.exec(signature)?.[1];
  if (!certificate) problems.push('No signing certificate');
  if (problems.length > 0) throw new Error(`${apk}\n  ${problems.join('\n  ')}`);
  return certificate!;
}

async function main() {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
  const notes = notesFor(readFileSync('CHANGELOG.md', 'utf8'), version);
  const keystore = process.env.FOUADI_KEYSTORE ?? join(homedir(), 'fouadi-release.p12');
  const refusals = [
    read('git status --porcelain') !== '' && 'There are changes that are not committed.',
    read(`git tag --list v${version}`) !== '' && `v${version} is already released.`,
    existsSync('assets/fonts/thmanyah/STAND-IN.txt') && 'The stand-in fonts are set up.',
    !existsSync(keystore) && `The release key is not at ${keystore}.`,
    !process.env.ANDROID_HOME && 'ANDROID_HOME is not set.',
  ].filter((refusal) => refusal !== false);
  if (refusals.length > 0)
    throw new Error(`Cannot release ${version}:\n  ${refusals.join('\n  ')}`);

  const env: Env = {
    ...process.env,
    FOUADI_KEYSTORE: keystore,
    FOUADI_KEYSTORE_PASSWORD:
      process.env.FOUADI_KEYSTORE_PASSWORD ?? (await askHidden('Password of the release key: ')),
  };
  // A wrong password fails here, not after the build.
  const keytool = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin', 'keytool') : 'keytool';
  read(
    `"${keytool}" -list -alias fouadi -keystore "${keystore}" -storepass:env FOUADI_KEYSTORE_PASSWORD`,
    env,
  );

  run('npm run check');
  run('npx expo prebuild --platform android', { env: { ...process.env, CI: '1' } });

  const out = join('dist', version);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const gradle = (tasks: string) =>
    run(
      `${process.platform === 'win32' ? '.\\gradlew.bat' : './gradlew'} ${tasks} -PreactNativeArchitectures=${PHONE_ABIS.join(',')}`,
      { cwd: 'android', env },
    );
  // The first release has no certificate to match: its own becomes the one.
  const certificates = new Set(
    existsSync(CERTIFICATE) ? [readFileSync(CERTIFICATE, 'utf8').trim()] : [],
  );
  const collect = (built: string, kind: string) => {
    const file = join('android/app/build/outputs', built);
    if (kind.endsWith('.apk')) certificates.add(checkApk(file, version));
    if (certificates.size > 1)
      throw new Error('Signed with another key: phones would refuse this as an update.');
    const name = `fouadi-${version}${kind}`;
    copyFileSync(file, join(out, name));
    return name;
  };
  gradle(':app:assembleRelease -Pfouadi.perAbi=true');
  const apks = PHONE_ABIS.map((abi) =>
    collect(`apk/release/app-${abi}-release.apk`, `-${abi}.apk`),
  );
  gradle(':app:assembleRelease :app:bundleRelease');
  apks.push(collect('apk/release/app-release.apk', '-universal.apk'));
  const files = [...apks, collect('bundle/release/app-release.aab', '.aab')];

  writeFileSync(CERTIFICATE, `${[...certificates][0]}\n`);

  const sums = files.map(
    (file) =>
      `${createHash('sha256')
        .update(readFileSync(join(out, file)))
        .digest('hex')}  ${file}`,
  );
  writeFileSync(join(out, 'SHA256SUMS'), `${sums.join('\n')}\n`);
  writeFileSync(join(out, 'NOTES.md'), `${notes}\n`);

  const uploads = [...apks, 'SHA256SUMS'].map((file) => `"${out}/${file}"`).join(' ');
  console.log(
    [
      `\nBuilt and checked: ${out}`,
      ...sums.map((sum) => `  ${sum}`),
      '\nAfter the checks on the phone, a draft on GitHub, which nobody sees until it is published:',
      `  gh release create v${version} --target ${read('git rev-parse HEAD')} --draft${version.includes('-') ? ' --prerelease' : ''} --title "Fouadi ${version}" --notes-file "${out}/NOTES.md" ${uploads}`,
    ].join('\n'),
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  // The Java tools say what went wrong on their standard output.
  if (error instanceof Error && 'stdout' in error && error.stdout) console.error(`${error.stdout}`);
  process.exit(1);
});
