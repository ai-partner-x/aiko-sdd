/**
 * Trace Validator: 校验制品 trace 字段引用的真实性。
 *
 * @compat OpenSpec 1.3.x
 *
 * 校验范围:
 *   1. 跨制品/跨 change 的路径引用,例: openspec/changes/foo/req.mdx#REQ-FN-001
 *      - 目标文件必须存在
 *      - 锚点(`#xxx` 部分)必须在目标文件中出现(作为 ID 字段或 Markdown 标题)
 *   2. 同 change 内的裸 ID 引用,例: VISION-001 / REQ-FN-NLP-001 / ACC-NLP-FALLBACK
 *      - ID 必须在本 change 内任意 .md 文件中定义
 *   3. 外部参考(以 AGENTS.md / docs/ 等开头),跳过校验
 *
 * trace 字段识别:
 *   - front-matter 顶部的 trace.upstream / downstream / requirement / glossary 等
 *   - 制品体内嵌入的 ```yaml ... trace: ... ``` 代码块
 *   两者都用 yaml 解析后递归遍历,凡是 string / array of string 的"看起来像引用"都校验。
 *
 * 不校验:
 *   - changes/archive/*(已归档不再变动)
 *   - 引用值含 §(章节标记) 或 'AGENTS.md' / 'docs/' 等显式外部源
 *   - YAML 中的非引用字段(例 baseline / dataset / metric)
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { parse as parseYaml } from 'yaml';

import type { ValidationIssue } from '../../core/validation/types.js';
import { isArtifactSourceFile, listArtifactSourceFiles } from '../artifact-sources.js';
import { AIKO_MESSAGES } from '../messages.js';
import type { AikoValidator, ValidatorContext } from '../validator-types.js';

// ── 配置 ──────────────────────────────────────────────────────────

/**
 * trace 字段的 yaml 键名(出现在 front-matter 或正文 yaml block 里)。
 * 值的类型为 array of string,本 Validator 会逐条校验。
 */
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

/**
 * 已知的外部引用前缀/特征,这些不做校验只跳过。
 */
const EXTERNAL_REF_HINTS = ['AGENTS.md', 'docs/', '业务输入', '§', '<', '客户合同'];

/**
 * 裸 ID 命中的正则(覆盖 docs/agile-tiers.md / requirements-package-contents.md 全部 ID 类型)。
 */
const BARE_ID_REGEX =
  /^(VISION|GOAL|PERSONA|SCOPE|MILE|SCEN|STORY|REQ-FN|REQ-ALG|REQ-SEC|REQ-DOC|REQ-NFR-PERF|REQ-NFR-AVAIL|REQ-NFR-SEC|REQ-NFR-OBS|REQ-NFR-COMPAT|REQ-NFR-I18N|REQ-NFR-A11Y|ACC|DESIGN|IA|INTERACT|INTEG|CONSTR|ASSUM|DEP|RISK|ROLL|METRIC|ALERT|SOP|GLOSS|AI-FRAME|MODEL|DATA|EVAL|GUARD|ARCH|ADR|QA-PERF|QA-AVAIL|QA-SEC|QA-OBS|QA-COMPAT|TC|EX)-[A-Z0-9_-]+$/;

// ── Validator 主入口 ───────────────────────────────────────────────

export const traceValidator: AikoValidator = {
  id: 'trace',
  description:
    '校验制品 trace 字段:跨 change 引用文件存在 + 锚点存在;同 change 引用 ID 存在(允许跨 change 引用项目内已定义 ID)。',
  run({ changeDir, projectRoot }: ValidatorContext): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    const projRoot = projectRoot ?? deriveProjectRoot(changeDir);

    // 1. 收集本 change 内所有 .md 文件(用于 ID 自有定义检查)
    const mdFiles = listArtifactSourceFiles(changeDir);
    if (mdFiles.length === 0) return issues;

    // 2. 收集本 change 内所有已定义 ID(供裸 ID 引用校验)
    const localIds = collectLocalIds(mdFiles);

    // 2.1 收集项目内全部已定义 ID(跨 change,作为兜底;支持 m/l 档跨角色协作)
    //     仅在本 change 未找到该裸 ID 时回退查项目级。
    const projectIds = collectProjectIds(projRoot, changeDir);

    // 3. 逐文件提取 trace 引用并校验
    for (const file of mdFiles) {
      const refs = extractTraceRefs(file);
      for (const ref of refs) {
        validateRef(ref, file, changeDir, projRoot, localIds, projectIds, issues);
      }
    }

    return issues;
  },
};

// ── ref 校验 ───────────────────────────────────────────────────────

function validateRef(
  ref: string,
  sourceFile: string,
  changeDir: string,
  projectRoot: string,
  localIds: Set<string>,
  projectIds: Set<string>,
  issues: ValidationIssue[]
): void {
  const cleaned = ref.trim();
  if (cleaned.length === 0) return;
  if (isExternalRef(cleaned)) return;

  const sourceRel = path.relative(changeDir, sourceFile) || path.basename(sourceFile);

  // 类型 1: 路径引用(可带 #锚点)
  if (cleaned.includes('/') || cleaned.endsWith('.md') || cleaned.endsWith('.mdx')) {
    const [refPath, anchor] = splitAnchor(cleaned);
    const absPath = resolveExistingRefPath(refPath, projectRoot);
    if (!absPath) {
      issues.push({
        level: 'ERROR',
        path: sourceRel,
        message: AIKO_MESSAGES.TRACE_FILE_NOT_FOUND(sourceRel, cleaned),
      });
      return;
    }
    if (anchor && !anchorExistsInFile(absPath, anchor)) {
      issues.push({
        level: 'ERROR',
        path: sourceRel,
        message: AIKO_MESSAGES.TRACE_ANCHOR_NOT_FOUND(sourceRel, cleaned, anchor),
      });
    }
    return;
  }

  // 类型 2: 裸 ID
  if (BARE_ID_REGEX.test(cleaned)) {
    if (localIds.has(cleaned)) return;          // 本 change 内定义,合法
    if (projectIds.has(cleaned)) return;        // 项目内其他 change 定义,合法(跨角色协作)
    issues.push({
      level: 'ERROR',
      path: sourceRel,
      message: AIKO_MESSAGES.TRACE_LOCAL_ID_NOT_DEFINED(sourceRel, cleaned),
    });
    return;
  }

  // 类型 3: 其他(例如 PRD-AI-MOD01-001 §x.y、自由文本) → 静默放过,不报错
  // 目的: 避免把 "业务输入: 员工工位申请效率提升计划" 这种自然语言短句当成错误
}

// ── 引用提取 ───────────────────────────────────────────────────────

interface ExtractedRef {
  value: string;
}

/**
 * 提取一个 .md 文件中所有 trace 字段的字符串引用。
 *
 * 范围:
 *   - 顶部 front-matter (--- ... ---)
 *   - 正文中所有 ```yaml ... ``` block
 *
 * 解析后递归遍历对象,凡是 key 在 TRACE_KEYS 集合中的字符串值都收集。
 */
function extractTraceRefs(file: string): string[] {
  let content: string;
  try {
    content = fs.readFileSync(file, 'utf-8');
  } catch {
    return [];
  }

  const yamlBlocks: string[] = [];

  // 1. front-matter
  const frontMatterMatch = /^---\n([\s\S]*?)\n---\n/.exec(content);
  if (frontMatterMatch) {
    yamlBlocks.push(frontMatterMatch[1]);
  }

  // 2. ```yaml ... ``` 代码块
  const yamlBlockRegex = /```yaml\s*\n([\s\S]*?)```/g;
  let m: RegExpExecArray | null;
  while ((m = yamlBlockRegex.exec(content)) !== null) {
    yamlBlocks.push(m[1]);
  }

  const refs: string[] = [];
  for (const block of yamlBlocks) {
    let parsed: unknown;
    try {
      parsed = parseYaml(block);
    } catch {
      continue;
    }
    collectRefsFromValue(parsed, false, refs);
  }
  return refs;
}

/**
 * 递归收集 yaml 解析结果中所有"在 trace key 路径下"的字符串值。
 *
 * @param value         当前 yaml 值
 * @param underTraceKey 父级 key 是否在 TRACE_KEYS 集合中
 * @param refs          收集结果
 */
function collectRefsFromValue(value: unknown, underTraceKey: boolean, refs: string[]): void {
  if (value == null) return;
  if (Array.isArray(value)) {
    for (const item of value) {
      collectRefsFromValue(item, underTraceKey, refs);
    }
    return;
  }
  if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const inTrace = underTraceKey || TRACE_KEYS.has(k);
      collectRefsFromValue(v, inTrace, refs);
    }
    return;
  }
  if (typeof value === 'string' && underTraceKey) {
    refs.push(value);
  }
}

// ── 工具函数 ───────────────────────────────────────────────────────

function isExternalRef(ref: string): boolean {
  return EXTERNAL_REF_HINTS.some((hint) => ref.includes(hint));
}

function splitAnchor(ref: string): [string, string | null] {
  const idx = ref.indexOf('#');
  if (idx === -1) return [ref, null];
  return [ref.slice(0, idx), ref.slice(idx + 1)];
}

function resolveRefPath(refPath: string, projectRoot: string): string {
  if (path.isAbsolute(refPath)) return refPath;
  return path.resolve(projectRoot, refPath);
}

/** 解析 trace 路径；.md 不存在时尝试同名 .mdx（PD 制品迁移兼容）。 */
function resolveExistingRefPath(refPath: string, projectRoot: string): string | null {
  const abs = resolveRefPath(refPath, projectRoot);
  if (fs.existsSync(abs)) return abs;
  if (refPath.endsWith('.md')) {
    const mdxPath = resolveRefPath(`${refPath.slice(0, -3)}.mdx`, projectRoot);
    if (fs.existsSync(mdxPath)) return mdxPath;
  }
  return null;
}

/**
 * 判断 anchor 是否在目标文件里出现。
 *
 * 接受的形式:
 *   - 任意 ID-类正则(REQ-/ACC-/...)出现在文件任意位置
 *   - Markdown 标题中(`### Requirement: <name>` / `#### Scenario: <name>` 等)
 *   - YAML 字段 `id: <anchor>` 形式
 *
 * 这里采用宽松匹配:只要 anchor 字符串在文件里**作为整词**出现就算找到。
 * 把"是否合法 ID 形式"的判断留给 BARE_ID_REGEX。
 */
function anchorExistsInFile(filePath: string, anchor: string): boolean {
  let content: string;
  try {
    content = fs.readFileSync(filePath, 'utf-8');
  } catch {
    return false;
  }
  // 整词匹配,避免 "REQ-FN-NLP-001" 误命中 "REQ-FN-NLP-001-OLD"
  const escaped = anchor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(^|[^A-Za-z0-9_-])${escaped}([^A-Za-z0-9_-]|$)`, 'm');
  return re.test(content);
}

/**
 * 从一组制品源文件中提取所有"已定义"的 ID(可被本地裸 ID 引用)。
 *
 * 来源:
 *   - YAML block 中的 `id: <ID>` 字段
 *   - Markdown 标题中显式列出的 ID,例如 `## REQ-FN-NLP-010: 楼栋筛选...`
 *
 * 误差容忍: 收集到的 ID 集合可能略多于真实 ID(例如把 baseline 字段当 ID),
 *           但不会少。Validator 报错时只看"集合里有没有",所以宁多勿少。
 */
function collectLocalIds(mdFiles: string[]): Set<string> {
  const ids = new Set<string>();
  for (const f of mdFiles) {
    let content: string;
    try {
      content = fs.readFileSync(f, 'utf-8');
    } catch {
      continue;
    }
    // YAML id: 字段
    const idLineRegex = /^\s*id:\s*([A-Z][A-Z0-9_-]*)\s*$/gm;
    let m: RegExpExecArray | null;
    while ((m = idLineRegex.exec(content)) !== null) {
      if (BARE_ID_REGEX.test(m[1])) ids.add(m[1]);
    }
    // Markdown 标题中显式 ID(### 任意级别)
    const headingIdRegex = /^#{1,6}\s+([A-Z][A-Z0-9_-]+)(?:[:\s]|$)/gm;
    while ((m = headingIdRegex.exec(content)) !== null) {
      if (BARE_ID_REGEX.test(m[1])) ids.add(m[1]);
    }
    // Markdown 加粗/表格中的 ID(**REQ-NFR-PERF-001** / | ACC-EXPORT-001 |)
    const boldIdRegex = /\*\*([A-Z][A-Z0-9_-]+)/g;
    while ((m = boldIdRegex.exec(content)) !== null) {
      if (BARE_ID_REGEX.test(m[1])) ids.add(m[1]);
    }
  }
  return ids;
}

/**
 * 跨 change 收集项目级 ID(用作裸 ID 引用的兜底匹配)。
 *
 * 设计意图:m/l 档跨角色协作时,arch / dev / test 包会大量裸引 PD 包定义的 ID
 * (REQ-FN-NLP-001 / ACC-NLP-LATENCY 等),这是预期行为而非错误。
 * 本函数扫 <projectRoot>/openspec/changes/<other>/ 下所有 .md,
 * 提取它们定义的 ID 作为本 change 校验的兜底集合。
 *
 * 注意:不扫归档(archive/),不扫本 change 自己(避免重复),
 *       不扫 projectRoot/openspec/specs(已稳定契约,后续若需要可加)。
 *
 * 容错:扫目录失败 / 项目结构不符返回空 Set,validateRef 仍报本地未定义错误。
 */
function collectProjectIds(projectRoot: string, currentChangeDir: string): Set<string> {
  const ids = new Set<string>();
  const changesDir = path.join(projectRoot, 'openspec', 'changes');
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(changesDir, { withFileTypes: true });
  } catch {
    return ids;
  }

  const currentName = path.basename(path.resolve(currentChangeDir));
  for (const e of entries) {
    if (!e.isDirectory()) continue;
    if (e.name === 'archive') continue;
    if (e.name.startsWith('.')) continue;
    if (e.name === currentName) continue;        // 不重复扫本 change

    const otherDir = path.join(changesDir, e.name);
    const otherFiles = listArtifactSourceFiles(otherDir);
    for (const id of collectLocalIds(otherFiles)) {
      ids.add(id);
    }
  }
  return ids;
}

/**
 * changeDir 形如 <projectRoot>/openspec/changes/<name>。
 * 回退两级得到 projectRoot;若结构不符则原样返回。
 */
function deriveProjectRoot(changeDir: string): string {
  const parts = path.resolve(changeDir).split(path.sep);
  const idx = parts.lastIndexOf('changes');
  if (idx >= 2 && parts[idx - 1] === 'openspec') {
    return parts.slice(0, idx - 1).join(path.sep) || path.sep;
  }
  return path.dirname(changeDir);
}
