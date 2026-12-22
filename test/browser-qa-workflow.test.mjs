import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { spawnSync } from 'node:child_process';

const installer = await fs.readFile(new URL('../scripts/ci-install-playwright-browsers.sh', import.meta.url), 'utf8');
const workflow = await fs.readFile(new URL('../.github/workflows/test.yml', import.meta.url), 'utf8');

test('browser QA is parallelized without losing any of the thirteen acceptance checks including real MV3 detection and chaos', () => {
  const start = workflow.indexOf('  browser-qa:\n');
  const webStart = workflow.indexOf('  browser-web-qa:\n');
  const nextStart = workflow.indexOf('  chrome-store:\n');
  assert.ok(start >= 0 && webStart > start && nextStart > webStart, 'desktop, web and Chrome jobs must be independent');
  const desktop = workflow.slice(start, webStart);
  const web = workflow.slice(webStart, nextStart);
  const commands = (section) => [...section.matchAll(/^ +(?:- )?run: npm run (qa:[a-z-]+)$/gm)].map((m) => m[1]);
  const expectedDesktop = ['qa:desktop', 'qa:ai-studio', 'qa:axe', 'qa:desktop-inset', 'qa:assistant', 'qa:refresh', 'qa:tvary', 'qa:studio', 'qa:chaos'];
  const expectedWeb = ['qa:site', 'qa:extension', 'qa:detectors', 'qa:contrast'];
  assert.deepEqual(commands(desktop), expectedDesktop);
  assert.deepEqual(commands(web), expectedWeb);
  assert.equal(new Set([...commands(desktop), ...commands(web)]).size, 13, 'QA steps cannot silently disappear or run twice');
  for (const [jobName, section] of [['desktop', desktop], ['web', web]]) {
    assert.match(section, /runs-on: ubuntu-24\.04$/m, jobName + ' must remain a distinct job pinned to a Playwright-verified Ubuntu');
    assert.match(section, /npm install --no-save --package-lock=false playwright@1\.62\.1( axe-core@[0-9.]+)?$/m);
    assert.match(section, /^ +run: bash scripts\/ci-install-playwright-browsers\.sh chromium webkit$/m);
    assert.match(section, /if: always\(\)/, jobName + ' must preserve QA artifacts on failures');
    assert.doesNotMatch(section, /continue-on-error:\s*true/, 'failed visual QA must fail CI');
  }
  assert.match(web, /name: browser-web-qa/, 'web QA artifacts must be identifiable independently');
  assert.doesNotMatch(web, /needs:\s*browser-qa/, 'web checks cannot wait for desktop');
});

test('all three browser provisioning jobs pin the runner and use the exact browser set', () => {
  const provision = /^ +run: bash scripts\/ci-install-playwright-browsers\.sh (chromium(?: webkit)?)$/gm;
  const jobs = workflow.split(/^  (?=[a-z-]+:\n)/m).filter((job) => job.includes('run: bash scripts/ci-install-playwright-browsers.sh '));
  const expected = new Map([
    ['browser-qa', 'chromium webkit'],
    ['browser-web-qa', 'chromium webkit'],
    ['chrome-store', 'chromium'],
  ]);
  assert.equal(jobs.length, expected.size);
  assert.doesNotMatch(workflow, /^[^#\n]*playwright install --with-deps\b/m, 'jobs must use the shared bounded helper');
  for (const job of jobs) {
    const name = job.split('\n')[0].trim().replace(/:$/, '');
    assert.ok(expected.has(name), name);
    assert.deepEqual([...job.matchAll(provision)].map((match) => match[1]), [expected.get(name)], name);
    assert.match(job, /runs-on: ubuntu-24\.04$/m, name);
    assert.doesNotMatch(job, /runs-on: ubuntu-latest/, name);
    assert.match(job, /npm install --no-save --package-lock=false playwright@1\.62\.1(?: axe-core@[0-9.]+)?$/m, name);
    expected.delete(name);
  }
  assert.equal(expected.size, 0);
});

test('web a okno rozšíření se kontrolují axe-core a CI ho pro ně instaluje', async () => {
  const web = workflow.slice(workflow.indexOf('  browser-web-qa:\n'), workflow.indexOf('  chrome-store:\n'));
  assert.match(web, /npm install --no-save --package-lock=false playwright@1\.62\.1 axe-core@4\.10\.3$/m);
  for (const f of ['qa-site.mjs', 'qa-extension.mjs', 'qa-axe.mjs']) {
    const src = await fs.readFile(new URL(`../scripts/${f}`, import.meta.url), 'utf8');
    assert.match(src, /import \{ nactiAxe, axePoruseni \} from '\.\/axe-kontrola\.mjs';/, f);
    assert.match(src, /axePoruseni\(page, AXE|axePoruseni\(page, axe/, f);
  }
});

// Both phases must stay bounded; a failed CDN request must not repeat apt.
test('shared Playwright installer times out and retries dependency setup and browser downloads separately', () => {
  assert.match(installer, /^playwright=\.\/node_modules\/\.bin\/playwright$/m);
  assert.match(installer, /^test -x "\$playwright"$/m);
  assert.doesNotMatch(installer, /\bnpx\b|\bpkill\b/);
  const retryLoops = [...installer.matchAll(/^for attempt in 1 2 3; do\n([\s\S]*?)^done$/gm)];
  assert.equal(retryLoops.length, 2);
  const [, dependencies] = retryLoops[0];
  const [, download] = retryLoops[1];
  assert.match(dependencies, /if sudo -n timeout -k 10s 5m env "PATH=\$PATH" "\$playwright" install-deps "\$@"; then\n +break/);
  assert.match(download, /timeout -k 10s 5m "\$playwright" install "\$@"; then\n +exit 0/);
  for (const phase of [dependencies, download]) {
    assert.match(phase, /else\n +status=\$\?\n +fi\n +if \(\( attempt == 3 \)\); then\n +exit "\$status"/);
  }
  assert.match(dependencies, /^  repair_dpkg$/m);
  assert.match(installer, /sudo -n timeout -k 10s "\$remaining" env LC_ALL=C DEBIAN_FRONTEND=noninteractive dpkg --configure -a/);
  assert.match(installer, /deadline=\$\(\(SECONDS \+ 120\)\)/);
  assert.match(dependencies, /http:\/\/archive\.ubuntu\.com\/ubuntu\//);
  assert.doesNotMatch(download, /install-deps|dpkg|sudo/);
});

test('APT recovery waits only for a dpkg lock, within a bounded budget', { skip: process.platform === 'win32' && 'Simulace Ubuntu používá Bash a není součástí ověření nativního Windows' }, () => {
  // Mock all commands that install packages, edit GitHub runner configuration, or wait.
  const preamble = [
    'scenario=$1; unset SECONDS; SECONDS=0; deps=0',
    'test() { [[ "$*" == "-x ./node_modules/.bin/playwright" ]]; }',
    'sleep() { SECONDS=$((SECONDS + $1)); printf "sleep:%s\\n" "$1"; }',
    'timeout() {',
    '  case "$5" in',
    '    install) echo download ;;',
    '    *) return 99 ;;',
    '  esac',
    '}',
    'sudo() {',
    '  case "$2" in',
    '    timeout)',
    '      if [[ "$*" == *" install-deps chromium webkit" ]]; then',
    '        deps=$((deps + 1)); echo deps; if (( deps == 1 )); then return 124; fi; return 0',
    '      fi',
    '      printf "repair-budget:%s\\n" "$5"',
    '      if [[ "$scenario" == broken ]]; then echo "dpkg: error: package configuration failed" >&2; return 2; fi',
    '      if [[ "$scenario" == timeout ]]; then return 124; fi',
    '      if [[ "$scenario" == held || "$SECONDS" -lt 5 ]]; then',
    '        echo "dpkg: error: dpkg frontend lock was locked by another process with pid 2620" >&2; return 2',
    '      fi ;;',
    '    tee|sed) echo mirror >&2 ;;',
    '    *) return 99 ;;',
    '  esac',
    '}',
    'set -- chromium webkit',
  ].join('\n');

  const simulate = (scenario) => {
    const run = spawnSync('bash', ['-s', '--', scenario], { input: preamble + '\n' + installer, encoding: 'utf8', timeout: 5000 });
    assert.ifError(run.error);
    return run;
  };

  const actions = (run) => run.stdout.split('\n').filter((line) => !line.startsWith('::warning::')).join('\n');
  const released = simulate('released');
  assert.equal(released.status, 0, released.stderr);
  assert.match(actions(released), /^deps\nsleep:5\nrepair-budget:115\ndeps\ndownload\n$/);
  assert.match(released.stderr, /repair-budget:120/);

  const held = simulate('held');
  assert.equal(held.status, 124);
  assert.deepEqual(actions(held).trim().split('\n'), ['deps', ...Array(24).fill('sleep:5')]);
  assert.match(held.stderr, /repair-budget:5[\s\S]*still locked after 120 seconds/);

  for (const [scenario, code] of [['broken', 2], ['timeout', 124]]) {
    const failed = simulate(scenario);
    assert.equal(failed.status, code, failed.stderr);
    assert.equal(actions(failed), 'deps\n');
    assert.equal((failed.stderr.match(/repair-budget:/g) || []).length, 1);
    assert.doesNotMatch(failed.stderr, /mirror/);
  }
});
