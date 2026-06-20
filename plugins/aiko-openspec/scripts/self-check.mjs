import * as fs from 'node:fs';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pluginRoot, repoRootFromScript } from './lib/paths.mjs';
import { npmRun, ok } from './lib/run.mjs';

const ROOT = repoRootFromScript(import.meta.url);
const PLUGIN = pluginRoot(ROOT);

process.chdir(ROOT);

console.log('== build openspec-aiko ==');
if (!ok(npmRun(path.join(ROOT, 'tools/openspec-aiko'), 'build'))) {
  process.exit(1);
}

console.log('== aiko tests ==');
if (!ok(npmRun(path.join(ROOT, 'tools/openspec-aiko'), 'test:aiko'))) {
  process.exit(1);
}

console.log('== hook .mjs 存在 ==');
for (const f of [
  'hooks/session-start.mjs',
  'hooks/diagram-lint-post-tool-use.mjs',
  'hooks/openspec-validate-stop.mjs',
  'hooks/run-hook.cmd',
]) {
  if (!fs.existsSync(path.join(PLUGIN, f))) {
    console.error(`missing: ${f}`);
    process.exit(1);
  }
}

console.log('== diagram lint CLI (skip if no sample) ==');
const sample = findFirstMdx(path.join(ROOT, 'openspec/changes'));
if (sample) {
  spawnSync(process.execPath, [path.join(ROOT, 'scripts/lint-diagram-fields.mjs'), sample], {
    cwd: ROOT,
    stdio: 'inherit',
  });
}

console.log('== session-start smoke (node) ==');
const env = { ...process.env, CLAUDE_PLUGIN_ROOT: PLUGIN };
delete env.CURSOR_PLUGIN_ROOT;
const ss = spawnSync(process.execPath, [path.join(PLUGIN, 'hooks/session-start.mjs')], {
  encoding: 'utf8',
  env,
});
const out = ss.stdout ?? '';
console.log(out.slice(0, 200));
console.log('...');
if (out.includes('hookSpecificOutput')) {
  console.log('session-start: Claude format OK');
} else if (out.includes('additional_context')) {
  console.log('session-start: Cursor format OK');
} else {
  console.error('session-start JSON 格式异常');
  process.exit(1);
}

console.log('OK');

function findFirstMdx(dir) {
  if (!fs.existsSync(dir)) {
    return null;
  }
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      const nested = findFirstMdx(full);
      if (nested) {
        return nested;
      }
    } else if (ent.name.endsWith('.mdx')) {
      return full;
    }
  }
  return null;
}
