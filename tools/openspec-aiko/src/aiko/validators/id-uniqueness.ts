/**
 * ID-Uniqueness Validator: 校验同 change 内 ID 不重复定义。
 *
 * @compat OpenSpec 1.3.x
 *
 * 来源:docs/single-source-of-truth.md「一处定义」铁律。
 * 同一个 ID(REQ-FN-NLP-001 / ACC-NLP-LATENCY 等)在同一 change 内只能定义一次。
 *
 * 校验规则(共 1 类):
 *
 *   **同 change 内 ID 唯一**(ERROR)
 *      ID 定义来源:
 *        - YAML 顶层 `id: <ID>` 字段(整行匹配)
 *        - Markdown 标题中显式 ID(如 `## REQ-FN-NLP-001:...`)
 *      多次定义 → 报告所有出现位置(file:line)。
 *
 * 适用范围:
 *   - 任何 schema 都启用(全档位)
 *   - 跳过 specs/ 下的 ID(specs 中 IDs 是 Requirement 的具体实例,与 PM 包不冲突)
 *
 * 注:本 Validator 只看"同 change 内"是否重复。跨 change 同 ID 是预期(下游引上游),
 *     由 trace Validator 项目级 ID 兜底正面校验。
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

import type { ValidationIssue } from '../../core/validation/types.js';
import { AIKO_MESSAGES } from '../messages.js';
import type { AikoValidator, ValidatorContext } from '../validator-types.js';

// ── 配置 ──────────────────────────────────────────────────────────

/** ID 类型前缀(参 docs/agile-tiers.md / requirements-package-contents.md 全部 ID 类型)。 */
const ID_PREFIX_REGEX =
  /^(VISION|GOAL|PERSONA|SCOPE|MILE|SCEN|STORY|REQ-FN|REQ-ALG|REQ-SEC|REQ-DOC|REQ-NFR-PERF|REQ-NFR-AVAIL|REQ-NFR-SEC|REQ-NFR-OBS|REQ-NFR-COMPAT|REQ-NFR-I18N|REQ-NFR-A11Y|ACC|DESIGN|IA|INTERACT|INTEG|CONSTR|ASSUM|DEP|RISK|ROLL|METRIC|ALERT|SOP|GLOSS|AI-FRAME|MODEL|DATA|EVAL|GUARD|ARCH|ADR|QA-PERF|QA-AVAIL|QA-SEC|QA-OBS|QA-COMPAT|TC|EV)-[A-Z0-9_-]+$/;

// ── Validator 入口 ────────────────────────────────────────────────

export const idUniquenessValidator: AikoValidator = {
  id: 'id-uniqueness',
  description: '校验同 change 内每个 ID 仅定义一次,防止 SSoT 双源歧义。',
  enabled(_ctx: ValidatorContext): boolean {
    return true;
  },
  run({ changeDir }: ValidatorContext): ValidationIssue[] {
    const mdFiles = listMarkdownFiles(changeDir);
    if (mdFiles.length === 0) return [];

    /** id → list of "file:line" */
    const occurrences = new Map<string, string[]>();

    for (const file of mdFiles) {
      // 跳过 specs/ 下的文件:Spec 中 Requirement / Scenario 的 ID 不算 SSoT 唯一定义
      // (它们对应 PM 包 REQ-* 的实现,允许同 ID 在 spec 中再次出现)
      if (file.includes(`${path.sep}specs${path.sep}`)) continue;

      const content = safeRead(file);
      if (content == null) continue;
      const sourceRel = path.relative(changeDir, file) || path.basename(file);

      for (const occ of extractIdDefinitions(content, sourceRel)) {
        const list = occurrences.get(occ.id) ?? [];
        list.push(`${occ.file}:${occ.line}`);
        occurrences.set(occ.id, list);
      }
    }

    const issues: ValidationIssue[] = [];
    for (const [id, locations] of occurrences) {
      if (locations.length > 1) {
        // 报告路径锚定到第一处定义,详细位置列表附在 message 中
        const firstFile = locations[0].split(':')[0];
        issues.push({
          level: 'ERROR',
          path: firstFile,
          message: AIKO_MESSAGES.ID_DUPLICATE_DEFINITION(id, locations),
        });
      }
    }
    return issues;
  },
};

// ── 提取 ID 定义 ──────────────────────────────────────────────────

interface Occurrence {
  id: string;
  file: string;
  line: number;
}

function extractIdDefinitions(content: string, sourceRel: string): Occurrence[] {
  const out: Occurrence[] = [];
  const lines = content.split(/\r?\n/);

  let inFence = false;
  let inFrontMatter = false;
  let inYamlBlock = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNo = i + 1;

    // front-matter 边界
    if (line === '---') {
      if (i === 0) {
        inFrontMatter = true;
        continue;
      }
      if (inFrontMatter) {
        inFrontMatter = false;
        continue;
      }
    }

    // 代码块边界
    const fenceMatch = /^(```+|~~~+)\s*(\w*)\s*$/.exec(line);
    if (fenceMatch) {
      if (!inFence) {
        inFence = true;
        inYamlBlock = fenceMatch[2].toLowerCase() === 'yaml';
      } else {
        inFence = false;
        inYamlBlock = false;
      }
      continue;
    }

    // 仅 YAML 顶层 id: 字段视为权威定义。
    // 设计取舍:Markdown 标题中的 ID(如 "### TC-NLP-INPUT-001: 空输入拒绝")
    //   通常只是"自描述标题"+紧跟一个 yaml block 含同 ID 的 id 字段,
    //   把两者都算定义会大量误报。约定:权威定义在 yaml,标题仅可读化。
    //   若用户只用标题表达 ID(没 yaml 块),本 Validator 不报重复——
    //   也不报缺失(那是 trace Validator 项目级 ID 兜底的事)。
    if (inFrontMatter || inYamlBlock) {
      // 仅匹配行首无缩进 / 单层缩进的 id(避免子条目 id 误算)
      // 真正的"嵌套子 id"会带 2+ 层缩进,本规则按列数限制
      const idMatch = /^( {0,2})id:\s*([A-Z][A-Z0-9_-]*)\s*$/.exec(line);
      if (idMatch && ID_PREFIX_REGEX.test(idMatch[2])) {
        out.push({ id: idMatch[2], file: sourceRel, line: lineNo });
      }
      continue;
    }
  }
  return out;
}

// ── 工具 ──────────────────────────────────────────────────────────

function listMarkdownFiles(dir: string): string[] {
  const out: string[] = [];
  walk(dir, out);
  return out;

  function walk(d: string, acc: string[]): void {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) walk(full, acc);
      else if (e.isFile() && e.name.endsWith('.md')) acc.push(full);
    }
  }
}

function safeRead(file: string): string | null {
  try {
    return fs.readFileSync(file, 'utf-8');
  } catch {
    return null;
  }
}
