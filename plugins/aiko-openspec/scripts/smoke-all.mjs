#!/usr/bin/env node
/**
 * aiko-openspec 全套冒烟测试（跨平台 Node，含 Claude Code CLI）
 */

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pluginRoot, repoRootFromScript } from './lib/paths.mjs';
import { npmRun, ok, runShell } from './lib/run.mjs';

const FIXTURE_MDX = `---
schema: pd-driven
artifact: stories
---
## SCEN-SMOKE

\`\`\`yaml
id: SCEN-SMOKE
status: draft
type: happy-path
title: smoke
swimlane-diagram: |
  @startuml
  A -> B
\`\`\`

\`\`\`mermaid
bad-header-not-valid
A --> B
\`\`\`
`;

const ROOT = repoRootFromScript(import.meta.url);
const PLUGIN = pluginRoot(ROOT);
const TMP = os.tmpdir();

let pass = 0;
let fail = 0;
let skip = 0;

const pass_ = (label) => {
  console.log(`  ✅ ${label}`);
  pass += 1;
};
const fail_ = (label) => {
  console.log(`  ❌ ${label}`);
  fail += 1;
};
const skip_ = (label) => {
  console.log(`  ⏭️  ${label}`);
  skip += 1;
};

const assertFile = (label, filePath) => {
  if (fs.existsSync(filePath)) {
    pass_(label);
  } else {
    fail_(label);
  }
};

const assertContains = (label, haystack, needle) => {
  if (haystack.includes(needle)) {
    pass_(label);
  } else {
    fail_(`${label} (missing: ${needle})`);
  }
};

process.chdir(ROOT);

console.log('========================================');
console.log(' aiko-openspec 冒烟测试');
console.log(` ROOT=${ROOT}`);
console.log('========================================');

// --- 1. Manifest ---
console.log('\n[1/8] Manifest 校验');
const validate = runShell(`claude plugin validate "${PLUGIN}"`, { cwd: ROOT });
if ((validate.stdout ?? '').includes('Validation passed') || (validate.stderr ?? '').includes('Validation passed')) {
  pass_('claude plugin validate plugins/aiko-openspec');
} else {
  fail_('claude plugin validate plugins/aiko-openspec');
}
assertFile('marketplace.json 存在', path.join(PLUGIN, '.claude-plugin/marketplace.json'));
assertFile('plugin.json 存在', path.join(PLUGIN, '.claude-plugin/plugin.json'));
assertFile('cursor plugin.json 存在', path.join(PLUGIN, '.cursor-plugin/plugin.json'));
assertFile('hooks.json 存在', path.join(PLUGIN, 'hooks/hooks.json'));
assertFile('hooks-cursor.json 存在', path.join(PLUGIN, 'hooks/hooks-cursor.json'));

// --- 2. Skills / Commands ---
console.log('\n[2/8] Skills & Commands 文件');
const skills = walkFiles(path.join(PLUGIN, 'skills'), (f) => f.endsWith('SKILL.md'));
const commands = walkFiles(path.join(PLUGIN, 'commands'), (f) => f.endsWith('.md'));
if (skills.length >= 20) {
  pass_(`skills 数量 (${skills.length} >= 20)`);
} else {
  fail_(`skills 数量 (${skills.length})`);
}
if (commands.length >= 11) {
  pass_(`commands 数量 (${commands.length} >= 11)`);
} else {
  fail_(`commands 数量 (${commands.length})`);
}
const missingName = skills.filter((f) => !fs.readFileSync(f, 'utf8').includes('name:'));
if (missingName.length === 0) {
  pass_('所有 SKILL.md 含 name frontmatter');
} else {
  fail_(`${missingName.length} 个 SKILL.md 缺 name`);
}

// --- 3. Hooks ---
console.log('\n[3/8] Hook 脚本直连');
for (const f of ['session-start', 'diagram-lint-post-tool-use', 'openspec-validate-stop']) {
  assertFile(`hooks/${f}.mjs 存在`, path.join(PLUGIN, 'hooks', `${f}.mjs`));
}
assertFile('hooks/run-hook.cmd 存在', path.join(PLUGIN, 'hooks/run-hook.cmd'));

let ssOut = runHook('session-start.mjs', { CLAUDE_PLUGIN_ROOT: PLUGIN, CURSOR_PLUGIN_ROOT: undefined });
assertContains('session-start → hookSpecificOutput (Claude)', ssOut, 'hookSpecificOutput');
assertContains('session-start → using-aiko-openspec', ssOut, 'using-aiko-openspec');

const ssCursor = runHook('session-start.mjs', { CURSOR_PLUGIN_ROOT: PLUGIN, CLAUDE_PLUGIN_ROOT: undefined });
assertContains('session-start (Cursor) → additional_context', ssCursor, 'additional_context');

const FIXTURE = path.join(ROOT, '.tmp-aiko-smoke-diagram.mdx');
fs.writeFileSync(FIXTURE, FIXTURE_MDX, 'utf8');

const diagIn = JSON.stringify({
  tool_name: 'Edit',
  tool_input: { file_path: FIXTURE },
});
const diagOut = spawnSync(process.execPath, [path.join(PLUGIN, 'hooks/diagram-lint-post-tool-use.mjs')], {
  input: diagIn,
  encoding: 'utf8',
  env: { ...process.env, CLAUDE_PLUGIN_ROOT: PLUGIN, CURSOR_PLUGIN_ROOT: undefined },
});
const diagStdout = diagOut.stdout ?? '';
assertContains('PostToolUse → Diagram Lint', diagStdout, 'Diagram Lint');
assertContains('PostToolUse → hookSpecificOutput (Claude)', diagStdout, 'hookSpecificOutput');

const stopOut = runHook('openspec-validate-stop.mjs', {
  AIKO_VALIDATE_ON_STOP: '0',
  CLAUDE_PLUGIN_ROOT: PLUGIN,
});
if (!stopOut.trim()) {
  pass_('Stop hook (默认关闭) 无输出 exit 0');
} else {
  fail_('Stop hook 默认应无输出');
}

// --- 4. openspec-aiko ---
console.log('\n[4/8] openspec-aiko & lint CLI');
if (ok(npmRun(path.join(ROOT, 'tools/openspec-aiko'), 'build'))) {
  pass_('openspec-aiko build');
} else {
  fail_('openspec-aiko build');
}
if (ok(npmRun(path.join(ROOT, 'tools/openspec-aiko'), 'test:aiko'))) {
  pass_('openspec-aiko test:aiko');
} else {
  fail_('openspec-aiko test:aiko');
}

const lint = spawnSync(process.execPath, [path.join(ROOT, 'scripts/lint-diagram-fields.mjs'), FIXTURE], {
  encoding: 'utf8',
  cwd: ROOT,
});
if ((lint.status ?? 0) !== 0) {
  pass_('lint-diagram-fields 检出坏 diagram');
} else {
  fail_('lint-diagram-fields 应对坏 diagram 返回非 0');
}

// --- 5. self-check ---
console.log('\n[5/8] self-check.mjs');
const selfCheck = spawnSync(process.execPath, [path.join(PLUGIN, 'scripts/self-check.mjs')], {
  encoding: 'utf8',
  cwd: ROOT,
});
const selfLines = (selfCheck.stdout ?? '').trim().split('\n');
if (selfLines.at(-1) === 'OK' && (selfCheck.status ?? 1) === 0) {
  pass_('self-check.mjs');
} else {
  fail_('self-check.mjs');
}

// --- 6. Plugin install ---
console.log('\n[6/8] Claude Code plugin 安装');
const list = runShell('claude plugin list', { cwd: ROOT });
const listText = `${list.stdout ?? ''}${list.stderr ?? ''}`;
if (listText.includes('aiko-openspec@aiko-openspec-dev')) {
  pass_('plugin 已安装 (aiko-openspec@aiko-openspec-dev)');
} else {
  skip_('plugin 未安装 — 尝试 local 安装');
  runShell(`claude plugin marketplace add "${PLUGIN}" --scope local`, { cwd: ROOT });
  runShell('claude plugin install aiko-openspec@aiko-openspec-dev --scope local', { cwd: ROOT });
  const list2 = runShell('claude plugin list', { cwd: ROOT });
  const t2 = `${list2.stdout ?? ''}${list2.stderr ?? ''}`;
  if (t2.includes('aiko-openspec@aiko-openspec-dev')) {
    pass_('plugin 安装成功');
  } else {
    fail_('plugin 未安装');
  }
}

const details = runShell('claude plugin details aiko-openspec', { cwd: ROOT });
const detailsText = `${details.stdout ?? ''}${details.stderr ?? ''}`;
assertContains('details: 含 SessionStart hook', detailsText, 'SessionStart');
assertContains('details: 含 PostToolUse hook', detailsText, 'PostToolUse');
assertContains('details: 含 using-aiko-openspec skill', detailsText, 'using-aiko-openspec');

// --- 7. Claude CLI session ---
console.log('\n[7/8] Claude CLI 会话 (SessionStart + PostToolUse + Stop)');
const claudeBin = whichClaude();
if (!claudeBin) {
  skip_('claude CLI 不可用');
} else {
  const CLI_LOG = path.join(TMP, 'aiko-smoke-cli.jsonl');
  const cli = runShell(
    [
      'claude -p',
      '--verbose',
      '--setting-sources local,project',
      '--include-hook-events',
      '--output-format stream-json',
      '--max-budget-usd 0.35',
      '--permission-mode bypassPermissions',
      `"Use Edit once on .tmp-aiko-smoke-diagram.mdx: change mermaid first line bad-header-not-valid to smoke-bad-header. Reply DONE only."`,
    ].join(' '),
    { cwd: ROOT, maxBuffer: 20 * 1024 * 1024 }
  );
  fs.writeFileSync(CLI_LOG, cli.stdout ?? '', 'utf8');
  const cliText = `${cli.stdout ?? ''}${cli.stderr ?? ''}`;

  if (cliText.includes('"hook_event":"SessionStart"') && cliText.includes('"outcome":"success"') && cliText.includes('using-aiko-openspec')) {
    pass_('CLI SessionStart hook success');
  } else {
    fail_('CLI SessionStart hook');
  }
  if (cliText.includes('"hook_event":"PostToolUse"') && cliText.includes('Diagram Lint')) {
    pass_('CLI PostToolUse diagram lint');
  } else {
    fail_('CLI PostToolUse diagram lint');
  }
  if (cliText.includes('"hook_event":"Stop"') && cliText.includes('"outcome":"success"')) {
    pass_('CLI Stop hook success');
  } else {
    fail_('CLI Stop hook');
  }
  if (cliText.includes('aiko-openspec:using-aiko-openspec')) {
    pass_('CLI 加载 aiko-openspec skills');
  } else {
    fail_('CLI 未加载 aiko-openspec skills');
  }
  if (cliText.includes('aiko-openspec:opsx-verify')) {
    pass_('CLI 加载 opsx commands');
  } else {
    fail_('CLI 未加载 opsx commands');
  }
}

// --- 8. Skill ---
console.log('\n[8/8] Skill 工具调用');
if (!claudeBin) {
  skip_('claude CLI 不可用，跳过 Skill 测试');
} else {
  const skill = runShell(
    [
      'claude -p',
      '--verbose',
      '--setting-sources local,project',
      '--output-format stream-json',
      '--max-budget-usd 0.40',
      '--permission-mode bypassPermissions',
      '"Call Skill tool with aiko-openspec:using-aiko-openspec then reply exactly SKILL_OK"',
    ].join(' '),
    { cwd: ROOT, maxBuffer: 20 * 1024 * 1024 }
  );
  const skillText = `${skill.stdout ?? ''}${skill.stderr ?? ''}`;
  if (skillText.includes('"name":"Skill"')) {
    pass_('Skill 工具被调用');
    if (skillText.includes('SKILL_OK')) {
      pass_('Skill 调用返回 SKILL_OK');
    } else {
      fail_('Skill 调用未返回 SKILL_OK');
    }
  } else {
    fail_(`Skill 工具未调用`);
  }
}

try {
  fs.unlinkSync(FIXTURE);
} catch {
  // ignore
}

console.log('\n========================================');
console.log(` 结果: ✅ ${pass} 通过 | ❌ ${fail} 失败 | ⏭️  ${skip} 跳过`);
console.log('========================================');

process.exit(fail > 0 ? 1 : 0);

// --- helpers ---

function walkFiles(dir, pred) {
  if (!fs.existsSync(dir)) {
    return [];
  }
  /** @type {string[]} */
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      out.push(...walkFiles(full, pred));
    } else if (pred(full)) {
      out.push(full);
    }
  }
  return out;
}

/**
 * @param {string} hookFile e.g. session-start.mjs
 * @param {Record<string, string | undefined>} envPatch
 */
function runHook(hookFile, envPatch) {
  const env = { ...process.env, ...envPatch };
  for (const [k, v] of Object.entries(envPatch)) {
    if (v === undefined) {
      delete env[k];
    }
  }
  const r = spawnSync(process.execPath, [path.join(PLUGIN, 'hooks', hookFile)], {
    encoding: 'utf8',
    env,
  });
  return r.stdout ?? '';
}

function whichClaude() {
  const r = runShell(process.platform === 'win32' ? 'where claude' : 'which claude');
  if ((r.status ?? 1) !== 0) {
    return null;
  }
  return (r.stdout ?? '').split(/\r?\n/).find(Boolean)?.trim() ?? null;
}
