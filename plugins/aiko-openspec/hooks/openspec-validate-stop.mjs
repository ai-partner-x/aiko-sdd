#!/usr/bin/env node
/** Stop hook: AIKO_VALIDATE_ON_STOP=1 时跑全量 validate */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';
import { emitHookContext } from './lib/hook-output.mjs';

if (process.env.AIKO_VALIDATE_ON_STOP !== '1') {
  process.exit(0);
}

const startDir =
  process.env.CLAUDE_PROJECT_DIR ??
  process.env.CURSOR_PROJECT_DIR ??
  process.cwd();

const root = findRepoRoot(startDir);
if (!root) {
  process.exit(0);
}

const validateScript = path.join(root, 'scripts/aiko-validate.sh');
if (!fs.existsSync(validateScript)) {
  process.exit(0);
}

const bash = resolveBashExecutable();
if (!bash) {
  process.stderr.write('[aiko-openspec] 未找到 bash，Stop validate 跳过（Windows 请装 Git for Windows）。\n');
  process.exit(0);
}

const result = spawnSync(bash, [validateScript], {
  cwd: root,
  encoding: 'utf8',
  shell: false,
});

if (result.status === 0) {
  process.exit(0);
}

const out = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim();
const message = `【Aiko Validate】会话结束前校验未通过，请修复后再结束:\n${out}`;
emitHookContext('Stop', message);
process.exit(0);

function findRepoRoot(startDir) {
  let dir = path.resolve(startDir);
  for (let i = 0; i < 24; i += 1) {
    if (fs.existsSync(path.join(dir, 'scripts/aiko-validate.sh'))) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) {
      break;
    }
    dir = parent;
  }
  return null;
}

function resolveBashExecutable() {
  if (process.platform === 'win32') {
    const candidates = [
      process.env.BASH_PATH,
      'C:\\Program Files\\Git\\bin\\bash.exe',
      'C:\\Program Files (x86)\\Git\\bin\\bash.exe',
    ].filter(Boolean);
    for (const c of candidates) {
      if (fs.existsSync(c)) {
        return c;
      }
    }
    const which = spawnSync('where', ['bash'], { encoding: 'utf8', shell: true });
    if (which.status === 0) {
      const first = which.stdout.split(/\r?\n/).find(Boolean);
      if (first) {
        return first.trim();
      }
    }
    return null;
  }

  return fs.existsSync('/bin/bash') ? '/bin/bash' : 'bash';
}
