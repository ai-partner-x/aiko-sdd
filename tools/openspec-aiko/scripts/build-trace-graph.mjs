#!/usr/bin/env node
/**
 * Aiko 跨 change 互引用图生成器。
 *
 * 扫 openspec/changes/* 下所有 change,提取 trace 引用,生成 mermaid graph。
 *
 * 用法:
 *   node tools/openspec-aiko/scripts/build-trace-graph.mjs \
 *     --project-root <path> --output <path>
 *
 * 默认:
 *   --project-root  当前工作目录(必须含 openspec/changes/)
 *   --output        <project-root>/docs/trace-graph.md
 *
 * 输出格式:
 *   - 标题与生成时间
 *   - mermaid graph LR 图(节点为 change,边为 trace 引用)
 *   - 节点摘要表(change-type, schema, 出度/入度)
 *   - 无引用 / 孤立 change 列表
 *
 * 依赖:
 *   - node >= 20
 *   - yaml(已在 package.json dependencies 中)
 *
 * 设计:
 *   - 纯 ESM 脚本,不依赖 dist/ 构建产物,可在任何时点跑。
 *   - trace 解析逻辑与 src/aiko/validators/trace.ts 同源(简化版),专注于"提引用",
 *     不做合法性校验(那是 trace Validator 的职责)。
 */

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { fileURLToPath } from 'node:url';

// ── 常量 ──────────────────────────────────────────────────────────

/** trace 字段的 yaml 键名,与 src/aiko/validators/trace.ts 保持一致 */
const TRACE_KEYS = new Set([
  'trace',
  'upstream',
  'downstream',
  'requirement',
  'requirements',
  'glossary',
  'related-acceptance',
  'related-guard',
  'related-eval',
  'related-architecture',
  'related-nfr',
  'acceptance',
  'sources',
]);

/** 视为外部引用的特征,跳过 */
const EXTERNAL_HINTS = ['AGENTS.md', 'docs/', '业务输入', '§', '<', '客户合同'];

/** 档位 → emoji */
const TIER_EMOJI = {
  xs: '🟢',
  s: '🔵',
  tech: '⚙️',
  m: '🟠',
  l: '🔴',
};

// ── CLI 解析 ──────────────────────────────────────────────────────

function parseArgs(argv) {
  const args = { projectRoot: process.cwd(), output: null };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--project-root') args.projectRoot = path.resolve(argv[++i]);
    else if (a === '--output') args.output = path.resolve(argv[++i]);
    else if (a === '-h' || a === '--help') {
      printHelp();
      process.exit(0);
    }
  }
  if (!args.output) {
    args.output = path.join(args.projectRoot, 'docs', 'trace-graph.md');
  }
  return args;
}

function printHelp() {
  console.log(`Usage: build-trace-graph.mjs [options]

Options:
  --project-root <path>  含 openspec/changes/ 的项目根目录(默认当前目录)
  --output <path>        输出文件(默认 <project-root>/docs/trace-graph.md)
  -h, --help             打印帮助
`);
}

// ── 主流程 ────────────────────────────────────────────────────────

async function main() {
  const args = parseArgs(process.argv);
  const changesDir = path.join(args.projectRoot, 'openspec', 'changes');

  let entries;
  try {
    entries = await fs.readdir(changesDir, { withFileTypes: true });
  } catch (err) {
    console.error(`[trace-graph] 无法读取 changes 目录: ${changesDir}`);
    console.error(err.message);
    process.exit(2);
  }

  const changes = [];
  for (const e of entries) {
    if (!e.isDirectory()) continue;
    if (e.name === 'archive') continue; // 跳过归档区
    const changeDir = path.join(changesDir, e.name);
    const meta = await readChangeMeta(changeDir);
    const refs = await collectChangeRefs(changeDir);
    changes.push({ name: e.name, dir: changeDir, meta, refs });
  }

  if (changes.length === 0) {
    console.error('[trace-graph] 未找到任何 change');
    process.exit(1);
  }

  const changeNames = new Set(changes.map((c) => c.name));
  const edges = [];
  const externalRefs = new Map(); // change name → Set<external ref>

  for (const c of changes) {
    const seen = new Set();
    for (const ref of c.refs) {
      const target = resolveRefToChange(ref, args.projectRoot, changeNames);
      if (target && target !== c.name) {
        const key = `${c.name}->${target}`;
        if (!seen.has(key)) {
          edges.push({ from: c.name, to: target });
          seen.add(key);
        }
      } else if (!target && !isInternalOrLocalRef(ref, c.name)) {
        if (!externalRefs.has(c.name)) externalRefs.set(c.name, new Set());
        externalRefs.get(c.name).add(ref);
      }
    }
  }

  const md = renderMermaid(changes, edges, externalRefs);
  await fs.mkdir(path.dirname(args.output), { recursive: true });
  await fs.writeFile(args.output, md, 'utf-8');
  console.log(`[trace-graph] 写入 ${args.output}`);
  console.log(`  change 数: ${changes.length}`);
  console.log(`  跨 change 边: ${edges.length}`);
}

// ── change 元数据 / 引用提取 ──────────────────────────────────────

async function readChangeMeta(changeDir) {
  const metaPath = path.join(changeDir, '.openspec.yaml');
  try {
    const raw = await fs.readFile(metaPath, 'utf-8');
    const parsed = parseYaml(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

async function collectChangeRefs(changeDir) {
  const mdFiles = await listMarkdownFiles(changeDir);
  const refs = [];
  for (const f of mdFiles) {
    let content;
    try {
      content = await fs.readFile(f, 'utf-8');
    } catch {
      continue;
    }
    const yamlBlocks = extractYamlBlocks(content);
    for (const block of yamlBlocks) {
      collectRefsFromValue(block, false, refs);
    }
  }
  return refs;
}

async function listMarkdownFiles(dir) {
  const out = [];
  await walk(dir);
  return out;

  async function walk(d) {
    let entries;
    try {
      entries = await fs.readdir(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) await walk(full);
      else if (e.isFile() && e.name.endsWith('.md')) out.push(full);
    }
  }
}

function extractYamlBlocks(content) {
  const out = [];
  // front-matter
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(content);
  if (fm) {
    try {
      out.push(parseYaml(fm[1]));
    } catch {
      // ignore
    }
  }
  // ```yaml ... ```
  const re = /```yaml\s*\n([\s\S]*?)```/g;
  let m;
  while ((m = re.exec(content)) !== null) {
    try {
      out.push(parseYaml(m[1]));
    } catch {
      // ignore
    }
  }
  return out;
}

function collectRefsFromValue(value, underTraceKey, refs) {
  if (value == null) return;
  if (Array.isArray(value)) {
    for (const item of value) collectRefsFromValue(item, underTraceKey, refs);
    return;
  }
  if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      const inTrace = underTraceKey || TRACE_KEYS.has(k);
      collectRefsFromValue(v, inTrace, refs);
    }
    return;
  }
  if (typeof value === 'string' && underTraceKey) {
    refs.push(value.trim());
  }
}

// ── ref → 目标 change 解析 ────────────────────────────────────────

function isInternalOrLocalRef(ref, currentChange) {
  if (!ref) return true;
  if (EXTERNAL_HINTS.some((h) => ref.includes(h))) return true;
  // 不含路径分隔符且不是裸 ID 形式 → 大概率是自由文本(例 "员工提交效率")
  const isPath = ref.includes('/') || ref.endsWith('.md');
  const isBareId = /^[A-Z][A-Z0-9_-]+$/.test(ref);
  if (!isPath && !isBareId) return true;
  // 裸 ID(大写代号)→ 视为同 change 内部引用,不算跨 change 边
  if (isBareId) return true;
  // 含 currentChange 名 → 自引用
  if (ref.includes(currentChange + '/')) return true;
  return false;
}

function resolveRefToChange(ref, projectRoot, changeNames) {
  if (!ref) return null;
  if (EXTERNAL_HINTS.some((h) => ref.includes(h))) return null;
  if (!ref.includes('/') && !ref.endsWith('.md')) return null;

  // 去掉锚点
  const refPath = ref.split('#')[0];

  // 查找 path 中是否含已知 change name
  // 接受形如 openspec/changes/<name>/file.md 或 changes/<name>/file.md 或 ../<name>/file.md
  const parts = refPath.split('/').filter(Boolean);
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (changeNames.has(part)) {
      // 必须紧跟 changes 段或在路径中作为 change 目录
      if (i > 0 && parts[i - 1] === 'changes') return part;
      // 允许相对路径形式 ../<change>/file.md
      if (parts[i - 1] === '..' || i === 0) return part;
    }
  }
  return null;
}

// ── 输出渲染 ──────────────────────────────────────────────────────

function renderMermaid(changes, edges, externalRefs) {
  const now = new Date().toISOString().replace(/T/, ' ').replace(/\..+$/, '');
  const lines = [];
  lines.push('# 跨 change 互引用图');
  lines.push('');
  lines.push(`> 自动生成于 ${now}。源工具:\`tools/openspec-aiko/scripts/build-trace-graph.mjs\`。`);
  lines.push('> 不要手工编辑本文件;运行 `./scripts/build-trace-graph.sh` 重新生成。');
  lines.push('');
  lines.push('## 概览');
  lines.push('');
  lines.push(`- change 数:${changes.length}`);
  lines.push(`- 跨 change 引用边:${edges.length}`);
  const orphan = changes.filter((c) => {
    const out = edges.some((e) => e.from === c.name);
    const inn = edges.some((e) => e.to === c.name);
    return !out && !inn;
  });
  lines.push(`- 孤立 change(无任何跨 change 边):${orphan.length}`);
  lines.push('');

  lines.push('## Mermaid 图');
  lines.push('');
  lines.push('```mermaid');
  lines.push('graph LR');

  // 节点
  for (const c of changes) {
    const tier = c.meta['change-type'] ?? '?';
    const schema = c.meta.schema ?? '?';
    const emoji = TIER_EMOJI[tier] ?? '⚪';
    const id = nodeId(c.name);
    const label = `${emoji} ${c.name}<br/><small>${schema} · ${tier}</small>`;
    lines.push(`  ${id}["${label}"]`);
  }

  // 边
  for (const e of edges) {
    lines.push(`  ${nodeId(e.from)} --> ${nodeId(e.to)}`);
  }

  // 节点样式按档位
  lines.push('');
  lines.push('  classDef tierXs fill:#d1fae5,stroke:#10b981;');
  lines.push('  classDef tierS  fill:#dbeafe,stroke:#3b82f6;');
  lines.push('  classDef tierTech fill:#e5e7eb,stroke:#6b7280;');
  lines.push('  classDef tierM  fill:#fed7aa,stroke:#f59e0b;');
  lines.push('  classDef tierL  fill:#fecaca,stroke:#ef4444;');
  for (const c of changes) {
    const tier = c.meta['change-type'];
    const cls = tierClass(tier);
    if (cls) lines.push(`  class ${nodeId(c.name)} ${cls};`);
  }
  lines.push('```');
  lines.push('');

  // 节点摘要表
  lines.push('## change 摘要');
  lines.push('');
  lines.push('| change | schema | change-type | 出度 | 入度 |');
  lines.push('| :--- | :--- | :---: | :---: | :---: |');
  for (const c of changes) {
    const out = edges.filter((e) => e.from === c.name).length;
    const inn = edges.filter((e) => e.to === c.name).length;
    const tier = c.meta['change-type'] ?? '?';
    const schema = c.meta.schema ?? '?';
    lines.push(`| \`${c.name}\` | ${schema} | ${tier} | ${out} | ${inn} |`);
  }
  lines.push('');

  // 孤立 change
  if (orphan.length > 0) {
    lines.push('## 孤立 change');
    lines.push('');
    lines.push('以下 change 没有任何跨 change 引用(既不引用别的 change,也不被引用)。');
    lines.push('如果是预期(例 xs / 独立 hotfix)可忽略;否则请补充 trace 关系。');
    lines.push('');
    for (const c of orphan) {
      const tier = c.meta['change-type'] ?? '?';
      lines.push(`- \`${c.name}\`(${tier})`);
    }
    lines.push('');
  }

  // 外部引用清单
  if (externalRefs.size > 0) {
    lines.push('## 外部引用');
    lines.push('');
    lines.push('以下 trace 引用指向项目外文件 / 自由文本,不进入 mermaid 图(仅记录)。');
    lines.push('');
    for (const [name, refs] of externalRefs) {
      lines.push(`- \`${name}\`:`);
      for (const r of refs) lines.push(`  - \`${r}\``);
    }
    lines.push('');
  }

  return lines.join('\n');
}

function nodeId(name) {
  return name.replace(/[^A-Za-z0-9_]/g, '_');
}

function tierClass(tier) {
  switch (tier) {
    case 'xs': return 'tierXs';
    case 's': return 'tierS';
    case 'tech': return 'tierTech';
    case 'm': return 'tierM';
    case 'l': return 'tierL';
    default: return null;
  }
}

// ── 入口 ──────────────────────────────────────────────────────────

const __filename = fileURLToPath(import.meta.url);
if (process.argv[1] === __filename) {
  main().catch((err) => {
    console.error('[trace-graph] 失败:', err);
    process.exit(1);
  });
}
