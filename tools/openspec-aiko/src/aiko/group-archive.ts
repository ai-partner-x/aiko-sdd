/**
 * Aiko 扩展: 统一组归档(group archive)。
 *
 * @compat OpenSpec 1.3.x
 *
 * 功能:
 *   1. 按 .openspec.yaml 的 `group` 字段或命名约定(*-pd/*-test/*-arch)识别关联包
 *   2. 读 config.yaml `aiko.archive.requireReview` 决定是否检查 status
 *   3. 调用 OpenSpec 原 specs-apply 处理 delta merge(specs/<cap>/spec.md → specs/capabilities/)
 *   4. 自定义 append merge 处理 architecture/ / requirements/ / test-baseline/ 增量
 *   5. 把所有关联包按角色分子目录归档到 archive/YYYY-MM-DD-<group>/
 *
 * 详见 docs/master-design.md §7.4。
 */

import { promises as fs } from 'fs';
import * as path from 'path';
import { parse as parseYaml } from 'yaml';
import chalk from 'chalk';

import {
  findSpecUpdates,
  buildUpdatedSpec,
  writeUpdatedSpec,
} from '../core/specs-apply.js';

import { readAikoChangeMetadataLoose } from './index.js';

// ── Types ─────────────────────────────────────────────────────────

export type ChangeRole = 'pd' | 'dev' | 'test' | 'arch';

export interface GroupedChange {
  /** Change name (directory name under openspec/changes/) */
  name: string;
  /** Absolute path to the change directory */
  dir: string;
  /** Detected role from suffix or schema */
  role: ChangeRole;
  /** Schema (e.g. spec-driven-s, pd-driven, test-driven, arch-driven) */
  schema: string;
  /** Status from .openspec.yaml */
  status: string;
  /** group field from .openspec.yaml (if set) */
  group: string | null;
  /** change-type from .openspec.yaml (if set) */
  changeType: string | null;
}

export interface MergeRule {
  source: string;
  target: string;
  strategy: 'delta' | 'append' | 'copy';
  matchBy?: 'id' | 'filename';
}

export interface ArchiveConfig {
  requireReview: boolean;
  groupByNaming: boolean;
  merge: MergeRule[];
}

const DEFAULT_MERGE_RULES: MergeRule[] = [
  { source: 'specs', target: 'capabilities', strategy: 'delta' },
  { source: 'architecture', target: 'architecture', strategy: 'append', matchBy: 'filename' },
  { source: 'requirements', target: 'requirements', strategy: 'append', matchBy: 'id' },
  { source: 'test-baseline', target: 'test-baseline', strategy: 'append', matchBy: 'id' },
];

const APPROVED_STATUSES = new Set(['approved', 'ready-to-archive']);

// ── Config 读取 ────────────────────────────────────────────────────

/**
 * 读取 openspec/config.yaml 的 aiko.archive 配置。
 * 缺失任何字段都用默认值。
 */
export async function readArchiveConfig(projectRoot: string): Promise<ArchiveConfig> {
  const configPath = path.join(projectRoot, 'openspec', 'config.yaml');
  let raw: any = null;
  try {
    const content = await fs.readFile(configPath, 'utf-8');
    raw = parseYaml(content);
  } catch {
    // config 缺失,用全部默认值
  }

  const archive = raw?.aiko?.archive ?? {};
  return {
    requireReview: archive.requireReview === true,
    groupByNaming: archive.groupByNaming !== false, // 默认 true
    merge: Array.isArray(archive.merge) && archive.merge.length > 0
      ? archive.merge
      : DEFAULT_MERGE_RULES,
  };
}

// ── 角色推导 ──────────────────────────────────────────────────────

/**
 * 从 schema 名 + 命名后缀推导制品包角色。
 *
 * 规则(优先级从高到低):
 *   - schema = pd-driven    → pd
 *   - schema = arch-driven  → arch
 *   - schema = test-driven  → test
 *   - schema = spec-driven-* → dev
 *   - 命名后缀 -pd / -test / -arch / 其他 → 推导
 */
export function inferRole(name: string, schema: string): ChangeRole {
  if (schema === 'pd-driven') return 'pd';
  if (schema === 'arch-driven') return 'arch';
  if (schema === 'test-driven') return 'test';
  if (schema.startsWith('spec-driven')) return 'dev';

  // schema 不明,看后缀
  if (name.endsWith('-pd')) return 'pd';
  if (name.endsWith('-test')) return 'test';
  if (name.endsWith('-arch')) return 'arch';
  return 'dev';
}

/**
 * 从 change 名推导 group(去掉 -pd/-test/-arch 后缀)。
 *
 * 例:
 *   add-foo-pd   → add-foo
 *   add-foo-test → add-foo
 *   add-foo-arch → add-foo
 *   add-foo      → add-foo
 */
export function inferGroupFromName(name: string): string {
  if (name.endsWith('-pd')) return name.slice(0, -3);
  if (name.endsWith('-test')) return name.slice(0, -5);
  if (name.endsWith('-arch')) return name.slice(0, -5);
  return name;
}

// ── 关联包识别 ────────────────────────────────────────────────────

/**
 * 列出所有 active change(排除 archive 目录),读各自 .openspec.yaml 拿元信息。
 */
export async function listActiveChanges(projectRoot: string): Promise<GroupedChange[]> {
  const changesDir = path.join(projectRoot, 'openspec', 'changes');
  let entries: import('fs').Dirent[];
  try {
    entries = await fs.readdir(changesDir, { withFileTypes: true });
  } catch {
    return [];
  }

  const results: GroupedChange[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (entry.name === 'archive') continue;

    const dir = path.join(changesDir, entry.name);
    const metadata = readAikoChangeMetadataLoose(dir) as any;

    // 兜底:metadata 解析失败时仍尝试只读 schema/status/group
    let schema = metadata?.schema ?? 'unknown';
    let status: string = metadata?.status ?? 'draft';
    let group: string | null = metadata?.group ?? null;
    let changeType: string | null = metadata?.['change-type'] ?? null;

    if (!metadata) {
      // 宽松读取一次,只取关心字段
      try {
        const content = await fs.readFile(path.join(dir, '.openspec.yaml'), 'utf-8');
        const raw = parseYaml(content) as any;
        schema = raw?.schema ?? schema;
        status = raw?.status ?? status;
        group = raw?.group ?? group;
        changeType = raw?.['change-type'] ?? changeType;
      } catch {
        // ignore
      }
    }

    results.push({
      name: entry.name,
      dir,
      role: inferRole(entry.name, schema),
      schema,
      status: String(status),
      group,
      changeType,
    });
  }
  return results;
}

/**
 * 根据用户输入的 groupId 找出所有关联包。
 *
 * 优先级:
 *   1. 显式 group 字段匹配(精确)
 *   2. 命名约定匹配(<group>-pd / <group> / <group>-test / <group>-arch)
 */
export async function findGroupMembers(
  projectRoot: string,
  groupId: string,
  cfg: ArchiveConfig
): Promise<GroupedChange[]> {
  const all = await listActiveChanges(projectRoot);
  const members: GroupedChange[] = [];
  const seen = new Set<string>();

  // 1. group 字段精确匹配
  for (const c of all) {
    if (c.group === groupId) {
      members.push(c);
      seen.add(c.name);
    }
  }

  // 2. 命名约定补充(避免重复)
  if (cfg.groupByNaming) {
    const candidates = [
      `${groupId}-pd`,
      groupId,
      `${groupId}-test`,
      `${groupId}-arch`,
    ];
    for (const candidate of candidates) {
      if (seen.has(candidate)) continue;
      const found = all.find(c => c.name === candidate);
      if (found) {
        members.push(found);
        seen.add(found.name);
      }
    }
  }

  return members;
}

// ── 状态检查 ──────────────────────────────────────────────────────

export interface StatusCheckResult {
  ok: boolean;
  blocked: GroupedChange[];
}

export function checkGroupStatus(
  members: GroupedChange[],
  cfg: ArchiveConfig
): StatusCheckResult {
  if (!cfg.requireReview) {
    return { ok: true, blocked: [] };
  }
  const blocked = members.filter(c => !APPROVED_STATUSES.has(c.status));
  return { ok: blocked.length === 0, blocked };
}

// ── Append merge 引擎 ─────────────────────────────────────────────

/**
 * 从 markdown 内容中提取 ID 段。
 *
 * 约定:
 *   - 一级匹配 `### <ID>`(标准 markdown header)
 *   - 二级匹配 `## <ID>`(松散兼容)
 *   - ID 形式 `<PREFIX>-<...>` 或 `ADR-001`
 *
 * 返回 Map<id, raw block(从 header 到下一个同级 header 之前)>
 */
function extractIdBlocks(content: string): Map<string, string> {
  const lines = content.split('\n');
  const result = new Map<string, string>();
  // 匹配形如 "### XXX-001 ..." 或 "### XXX-FOO ..."
  const idRe = /^(###?)\s+(([A-Z]+(?:-[A-Z]+)*-\d+|ADR-\d+|GLOSS-[A-Z0-9-]+|ACC-[A-Z0-9-]+))\b/;

  let currentId: string | null = null;
  let currentLevel: string | null = null;
  let buffer: string[] = [];

  const flush = () => {
    if (currentId !== null) {
      result.set(currentId, buffer.join('\n').trimEnd());
    }
  };

  for (const line of lines) {
    const m = line.match(idRe);
    if (m) {
      flush();
      currentId = m[2];
      currentLevel = m[1];
      buffer = [line];
    } else if (currentId !== null) {
      // 同级或更高级 header 切断
      const headerMatch = line.match(/^(#+)\s/);
      if (headerMatch && currentLevel && headerMatch[1].length <= currentLevel.length) {
        // 但若是新的 ID block,会在外层下一次循环处理
        // 这里先 flush 当前
        flush();
        currentId = null;
        currentLevel = null;
        buffer = [];
        // 不 push line(让下一次循环重新匹配)
        // 但这样会丢失非 ID header 的内容,改成保留
        if (line.match(idRe)) {
          // 不会进到这,因为上面已经匹配过
        }
      } else {
        buffer.push(line);
      }
    }
  }
  flush();
  return result;
}

/**
 * append merge:把 source 文件的 ID 块追加/替换到 target 文件。
 */
async function appendMergeFile(
  sourceFile: string,
  targetFile: string,
  matchBy: 'id' | 'filename'
): Promise<{ added: number; replaced: number }> {
  const sourceContent = await fs.readFile(sourceFile, 'utf-8');

  // 确保目标目录存在
  await fs.mkdir(path.dirname(targetFile), { recursive: true });

  let targetContent = '';
  try {
    targetContent = await fs.readFile(targetFile, 'utf-8');
  } catch {
    // 不存在,从空开始
    const baseTitle = path.basename(targetFile, '.md');
    targetContent = `# ${baseTitle}\n\n_Auto-generated by aiko group-archive merge._\n\n`;
  }

  if (matchBy === 'id') {
    const sourceBlocks = extractIdBlocks(sourceContent);
    const targetBlocks = extractIdBlocks(targetContent);

    let added = 0;
    let replaced = 0;
    for (const [id, block] of sourceBlocks) {
      if (targetBlocks.has(id)) {
        // 替换
        const oldBlock = targetBlocks.get(id)!;
        targetContent = targetContent.replace(oldBlock, block);
        replaced++;
      } else {
        // 追加
        targetContent = targetContent.trimEnd() + '\n\n' + block + '\n';
        added++;
      }
    }
    await fs.writeFile(targetFile, targetContent.trimEnd() + '\n');
    return { added, replaced };
  }

  // 默认按文件级合并:整个 source 内容追加(不重复时)
  if (!targetContent.includes(sourceContent.trim())) {
    targetContent = targetContent.trimEnd() + '\n\n' + sourceContent.trim() + '\n';
    await fs.writeFile(targetFile, targetContent);
    return { added: 1, replaced: 0 };
  }
  return { added: 0, replaced: 0 };
}

/**
 * 递归收集目录下所有 .md / .mdx 文件。
 */
async function collectMarkdownFiles(dir: string): Promise<string[]> {
  const files: string[] = [];
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const e of entries) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        files.push(...(await collectMarkdownFiles(p)));
      } else if (e.isFile() && (p.endsWith('.md') || p.endsWith('.mdx'))) {
        files.push(p);
      }
    }
  } catch {
    // 不存在
  }
  return files;
}

/** Aiko flat artifact layout: `<artifact>.mdx` at change root when no subdir exists. */
const FLAT_APPEND_SOURCES: Record<string, string[]> = {
  requirements: [
    'requirements.mdx', 'requirements.md',
    'glossary.mdx', 'glossary.md',
    'acceptance.mdx', 'acceptance.md',
  ],
  architecture: [
    'architecture.mdx', 'architecture.md',
    'adr.mdx', 'adr.md',
    'quality-attributes.mdx', 'quality-attributes.md',
  ],
  'test-baseline': ['acceptance-registry.mdx', 'acceptance-registry.md'],
};

async function collectAppendSources(
  memberDir: string,
  rule: MergeRule
): Promise<Array<{ sourceFile: string; targetRel: string }>> {
  const sourceDir = path.join(memberDir, rule.source);
  const results: Array<{ sourceFile: string; targetRel: string }> = [];

  try {
    await fs.access(sourceDir);
    const files = await collectMarkdownFiles(sourceDir);
    for (const sourceFile of files) {
      results.push({
        sourceFile,
        targetRel: path.relative(sourceDir, sourceFile),
      });
    }
    return results;
  } catch {
    // fall through to flat artifact files at change root
  }

  for (const name of FLAT_APPEND_SOURCES[rule.source] ?? []) {
    const sourceFile = path.join(memberDir, name);
    try {
      await fs.access(sourceFile);
      const targetRel = name.replace(/\.mdx$/, '.md');
      results.push({ sourceFile, targetRel });
    } catch {
      // not present in this change package
    }
  }
  return results;
}

// ── 主流程 ────────────────────────────────────────────────────────

export interface GroupArchiveOptions {
  /** 跳过 status 检查(覆盖 config requireReview) */
  skipReview?: boolean;
  /** dry-run:不执行,只显示计划 */
  dryRun?: boolean;
  /** -y:跳过交互确认 */
  yes?: boolean;
  /** 跳过 specs/ delta + append merge */
  skipSpecs?: boolean;
}

export interface GroupArchiveResult {
  groupId: string;
  archiveDir: string;
  members: GroupedChange[];
  mergeStats: {
    deltaSpecsApplied: number;
    appendBlocksAdded: number;
    appendBlocksReplaced: number;
  };
}

/**
 * 执行统一组归档。
 *
 * @param projectRoot 项目根
 * @param groupId     组 ID(通常是去掉后缀的功能名)
 */
export async function executeGroupArchive(
  projectRoot: string,
  groupId: string,
  options: GroupArchiveOptions = {}
): Promise<GroupArchiveResult> {
  const cfg = await readArchiveConfig(projectRoot);

  // 1. 找关联包
  const members = await findGroupMembers(projectRoot, groupId, cfg);
  if (members.length === 0) {
    throw new Error(`没有找到 group "${groupId}" 的关联制品包。`);
  }

  console.log(chalk.bold(`\n[group-archive] Group: ${groupId}`));
  console.log(`关联制品包 ${members.length} 个:`);
  for (const m of members) {
    console.log(`  - ${m.name.padEnd(40)} role=${m.role.padEnd(5)} schema=${m.schema.padEnd(20)} status=${m.status}`);
  }

  // 2. 状态检查
  if (!options.skipReview) {
    const result = checkGroupStatus(members, cfg);
    if (!result.ok) {
      console.log(chalk.red('\n以下包未通过状态检查(需要 approved 或 ready-to-archive):'));
      for (const c of result.blocked) {
        console.log(chalk.red(`  ✗ ${c.name}: status=${c.status}`));
      }
      throw new Error('Status 检查未通过。使用 --skip-review 跳过(或先把 status 改为 approved)。');
    }
    if (cfg.requireReview) {
      console.log(chalk.green('Status 检查: 全部通过 ✓'));
    }
  } else {
    console.log(chalk.yellow('Status 检查: 已跳过(--skip-review 或 requireReview=false)'));
  }

  // 3. Merge specs
  const mergeStats = {
    deltaSpecsApplied: 0,
    appendBlocksAdded: 0,
    appendBlocksReplaced: 0,
  };
  const mainSpecsDir = path.join(projectRoot, 'openspec', 'specs');

  if (!options.skipSpecs) {
    for (const member of members) {
      for (const rule of cfg.merge) {
        if (rule.strategy === 'delta') {
          if (rule.source !== 'specs') continue;
          // 调用 OpenSpec 原生 specs-apply 逻辑(只对 source=specs 有效)
          const updates = await findSpecUpdates(member.dir, path.join(mainSpecsDir, rule.target));
          if (updates.length === 0) continue;

          if (options.dryRun) {
            console.log(chalk.cyan(`[dry-run] 会 delta merge ${updates.length} 个 spec(${member.name} → specs/${rule.target}/)`));
            continue;
          }

          for (const update of updates) {
            const built = await buildUpdatedSpec(update, member.name);
            await writeUpdatedSpec(update, built.rebuilt, built.counts);
            mergeStats.deltaSpecsApplied++;
          }
        } else if (rule.strategy === 'append') {
          const appendSources = await collectAppendSources(member.dir, rule);
          for (const { sourceFile, targetRel } of appendSources) {
            const targetFile = path.join(mainSpecsDir, rule.target, targetRel);

            if (options.dryRun) {
              console.log(chalk.cyan(`[dry-run] 会 append merge: ${targetRel} → specs/${rule.target}/${targetRel}`));
              continue;
            }

            const matchBy = rule.matchBy ?? 'id';
            const r = await appendMergeFile(sourceFile, targetFile, matchBy);
            mergeStats.appendBlocksAdded += r.added;
            mergeStats.appendBlocksReplaced += r.replaced;
            if (r.added || r.replaced) {
              console.log(`  append merge: ${targetRel} → specs/${rule.target}/${targetRel}  (+${r.added} ~${r.replaced})`);
            }
          }
        }
        // copy strategy 暂留扩展
      }
    }
  } else {
    console.log(chalk.yellow('Specs merge: 已跳过(--skip-specs)'));
  }

  // 4. 移动到 archive
  const date = new Date().toISOString().slice(0, 10);
  const archiveBase = path.join(projectRoot, 'openspec', 'changes', 'archive', `${date}-${groupId}`);

  if (options.dryRun) {
    console.log(chalk.cyan(`\n[dry-run] 会归档到: ${archiveBase}/`));
    for (const m of members) {
      console.log(chalk.cyan(`  ${m.name} → ${archiveBase}/${roleSubdir(m, members)}`));
    }
    return { groupId, archiveDir: archiveBase, members, mergeStats };
  }

  // 检查是否已存在
  try {
    await fs.access(archiveBase);
    throw new Error(`归档目标已存在: ${archiveBase}`);
  } catch (err: any) {
    if (err.code !== 'ENOENT' && !err.message?.startsWith('归档目标已存在')) {
      // ENOENT 是预期的,继续
    } else if (err.message?.startsWith('归档目标已存在')) {
      throw err;
    }
  }

  await fs.mkdir(archiveBase, { recursive: true });

  for (const member of members) {
    const sub = roleSubdir(member, members);
    const dest = path.join(archiveBase, sub);
    await fs.rename(member.dir, dest);

    // 归档即冻结: 把 prd 引用的共享原型 html 快照进本包 prototype/，引用改写为 ./prototype/<file>，
    // 使归档自包含(SSOT 引用模型 → 归档后定格)。非 PD 包(无 prd)自动 no-op。
    try {
      await freezePrototypeRefs(dest, projectRoot);
    } catch {
      // 冻结失败不阻断归档
    }

    // 更新 status 为 archived
    const metaPath = path.join(dest, '.openspec.yaml');
    try {
      let content = await fs.readFile(metaPath, 'utf-8');
      if (/^status:\s*\S+/m.test(content)) {
        content = content.replace(/^status:\s*\S+/m, 'status: archived');
      } else {
        content = content.trimEnd() + '\nstatus: archived\n';
      }
      await fs.writeFile(metaPath, content);
    } catch {
      // metadata 缺失,跳过
    }

    console.log(`  归档: ${member.name} → archive/${path.basename(archiveBase)}/${sub}/`);
  }

  // 5. 总结
  console.log(chalk.bold.green(`\n✓ 统一归档完成`));
  console.log(`  Group: ${groupId}`);
  console.log(`  位置: ${path.relative(projectRoot, archiveBase)}/`);
  console.log(`  Delta specs: ${mergeStats.deltaSpecsApplied}`);
  console.log(`  Append blocks: +${mergeStats.appendBlocksAdded} added, ~${mergeStats.appendBlocksReplaced} replaced`);

  return { groupId, archiveDir: archiveBase, members, mergeStats };
}

/**
 * 决定一个成员归档到子目录哪个名字。
 *
 * - 单角色 → role 名(pm / dev / test / arch)
 * - 多 dev 包 → dev-<去前缀的名字>
 */
/** 路径存在性(promises 版)。 */
async function pathExists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

/**
 * 归档即冻结: 将归档包(memberDir)内 prd 引用的共享原型 html 复制进 memberDir/prototype/，
 * 并把引用(frontmatter `prototype:` + 正文 `<PrototypeFrame src=...>`)改写为 ./prototype/<file>。
 * 引用模型(SSOT)在 change 阶段共享 prototype-kit；归档时定格快照，使归档包自包含、可独立查阅。
 * @returns 冻结的 html 数量(0 表示无原型引用或非 PD 包)。
 */
async function freezePrototypeRefs(memberDir: string, projectRoot: string): Promise<number> {
  // 1. 定位 prd 文件
  let prdFile = '';
  for (const name of ['prd.md', 'prd.mdx']) {
    const p = path.join(memberDir, name);
    if (await pathExists(p)) {
      prdFile = p;
      break;
    }
  }
  if (!prdFile) return 0;

  let text = await fs.readFile(prdFile, 'utf-8');
  const protoDir = path.join(memberDir, 'prototype');
  let frozen = 0;

  // src → 绝对路径(@kit/ 指共享 kit dist；相对优先 memberDir 再回退 projectRoot)
  const resolveSrc = (src: string): string => {
    if (src.startsWith('@kit/')) {
      return path.join(projectRoot, 'prototype-kit', 'dist', src.slice(5));
    }
    if (path.isAbsolute(src)) return src;
    return path.resolve(projectRoot, src);
  };

  // 复制单个 html → prototype/<base>，返回归档内相对路径
  const freezeFile = async (abs: string): Promise<string | null> => {
    if (!(await pathExists(abs))) return null;
    try {
      const stat = await fs.stat(abs);
      if (!stat.isFile()) return null;
      const base = path.basename(abs);
      await fs.mkdir(protoDir, { recursive: true });
      await fs.copyFile(abs, path.join(protoDir, base));
      frozen++;
      return `./prototype/${base}`;
    } catch {
      return null;
    }
  };

  // 2. 正文 <PrototypeFrame src="..."> 逐个改写
  const tags = text.match(/<PrototypeFrame\b[^>]*>/g) ?? [];
  for (const tag of tags) {
    const m = tag.match(/src=(["'])([^"']+)\1/);
    if (!m) continue;
    const src = m[2];
    if (src.startsWith('./prototype/')) continue; // 已是本地快照
    const local = path.resolve(memberDir, src);
    const abs = (await pathExists(local)) ? local : resolveSrc(src);
    const rel = await freezeFile(abs);
    if (!rel) continue;
    const newTag = tag.replace(/src=(["'])[^"']+\1/, `src="${rel}"`);
    text = text.replace(tag, newTag);
  }

  // 3. frontmatter prototype: 引用(目录→拷全部 html；单文件→拷该文件)
  const fmMatch = text.match(/^---\n([\s\S]*?)\n---/);
  if (fmMatch) {
    const protoLine = fmMatch[1].match(/^prototype:\s*([^\n#]+?)\s*(?:#.*)?$/m);
    if (protoLine) {
      const val = protoLine[1].trim().replace(/^["']|["']$/g, '');
      if (val && !val.startsWith('./prototype')) {
        const abs = resolveSrc(val);
        if (await pathExists(abs)) {
          const stat = await fs.stat(abs);
          if (stat.isDirectory()) {
            await fs.mkdir(protoDir, { recursive: true });
            for (const e of await fs.readdir(abs)) {
              if (e.endsWith('.html')) {
                await fs.copyFile(path.join(abs, e), path.join(protoDir, e));
                frozen++;
              }
            }
          } else {
            await freezeFile(abs);
          }
          // frontmatter 引用统一改写为本地目录(整行替换，保留行内注释格式，避免吃掉 # 前空格致 YAML 误读)
          text = text.replace(
            /^prototype:[^\n]*/m,
            'prototype: ./prototype          # 归档已定格快照(原引用共享 kit)'
          );
        }
      }
    }
  }

  if (frozen > 0) {
    await fs.writeFile(prdFile, text);
    console.log(`  冻结原型: ${frozen} 个 html → ${path.basename(memberDir)}/prototype/`);
  }
  return frozen;
}

function roleSubdir(member: GroupedChange, all: GroupedChange[]): string {
  if (member.role !== 'dev') return member.role;
  const devCount = all.filter(c => c.role === 'dev').length;
  if (devCount === 1) return 'dev';
  // 多 dev 包,取去 group 前缀后的尾部
  return `dev-${member.name}`;
}
