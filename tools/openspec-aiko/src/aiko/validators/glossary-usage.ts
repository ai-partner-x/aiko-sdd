/**
 * Glossary-Usage Validator: 校验 glossary.md 中定义的 GLOSS-* 至少被引用一次。
 *
 * @compat OpenSpec 1.3.x
 *
 * 来源:docs/single-source-of-truth.md「术语 = glossary.md SSoT,其他制品引用」。
 * 反向校验:如果一个术语定义了但全 change 内没人用,八成是死代码或定义早了。
 *
 * 校验规则(1 类):
 *
 *   **glossary.md 中每个 GLOSS-* 必须在本 change 内任意 .md 中至少被引用一次**(INFO)
 *      - 排除 glossary.md 自身(自定义不算引用)
 *      - 引用形式不限(yaml 字段 / 正文链接 / front-matter trace 都算)
 *      - INFO 级:不强制,可在 review-log 备注"通用术语预定义"豁免
 *
 * 适用范围:
 *   - 仅 m / l 档启用(s / xs 档术语少不必校验)
 *   - 仅 pd-driven schema(glossary 主笔层)
 *   - glossary.md 不存在 → 跳过
 *
 * 注:本 Validator 不报"引了未定义术语"——那是 trace Validator 项目级 ID 兜底的职责。
 *     本 Validator 单向看"定义了但没用"。
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { parse as parseYaml } from 'yaml';

import type { ValidationIssue } from '../../core/validation/types.js';
import { isArtifactSourceFile, resolvePdArtifactFile } from '../artifact-sources.js';
import { AIKO_MESSAGES } from '../messages.js';
import type { AikoValidator, ValidatorContext } from '../validator-types.js';

const GLOSS_ID_REGEX = /^GLOSS-[A-Z0-9_-]+$/;
const GLOSS_REFERENCE_REGEX = /\bGLOSS-[A-Z0-9_-]+\b/g;

export const glossaryUsageValidator: AikoValidator = {
  id: 'glossary-usage',
  description:
    '校验 glossary.md 中定义的 GLOSS-* 是否在本 change 内被引用至少一次。仅 m/l 档启用。',
  enabled(ctx: ValidatorContext): boolean {
    if (ctx.metadata.schema !== 'pd-driven') return false;
    const ct = ctx.metadata['change-type'];
    return ct === 'm' || ct === 'l';
  },
  run({ changeDir }: ValidatorContext): ValidationIssue[] {
    const glossaryFile = resolvePdArtifactFile(changeDir, 'glossary');
    if (!glossaryFile) return [];

    const glossaryRel = glossaryFile.relPath;

    // 1. 抽 glossary 中定义的全部 GLOSS-* ID
    const definedIds = extractDefinedGlossIds(glossaryFile.absPath);
    if (definedIds.length === 0) return [];

    // 2. 在本 change 其他源文件中扫所有 GLOSS-* 引用
    const referencedIds = collectReferences(changeDir, glossaryFile.absPath);

    // 3. 报"定义了但没用"
    const issues: ValidationIssue[] = [];
    for (const id of definedIds) {
      if (!referencedIds.has(id)) {
        issues.push({
          level: 'INFO',
          path: glossaryRel,
          message: AIKO_MESSAGES.GLOSSARY_UNUSED(glossaryRel, id),
        });
      }
    }
    return issues;
  },
};

// ── helpers ──────────────────────────────────────────────────────

/**
 * 从 glossary.md 中提取所有定义的 GLOSS-* ID。
 *
 * 来源:
 *   - YAML block 中的 `id: GLOSS-*` 字段
 *   - Markdown 标题中显式列出的 ID(如 `### GLOSS-001: 楼栋`)
 */
function extractDefinedGlossIds(glossaryPath: string): string[] {
  let content: string;
  try {
    content = fs.readFileSync(glossaryPath, 'utf-8');
  } catch {
    return [];
  }

  const ids = new Set<string>();

  // YAML 中的 id: 字段(front-matter + ```yaml block)
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(content);
  const yamlSources: string[] = [];
  if (fm) yamlSources.push(fm[1]);
  const re = /```yaml\s*\n([\s\S]*?)```/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null) yamlSources.push(m[1]);

  for (const src of yamlSources) {
    let parsed: unknown;
    try {
      parsed = parseYaml(src);
    } catch {
      continue;
    }
    walkForIds(parsed, ids);
  }

  // Markdown 标题中的 ID
  const headingRegex = /^#{1,6}\s+(GLOSS-[A-Z0-9_-]+)/gm;
  while ((m = headingRegex.exec(content)) !== null) {
    if (GLOSS_ID_REGEX.test(m[1])) ids.add(m[1]);
  }

  return Array.from(ids);
}

function walkForIds(node: unknown, out: Set<string>): void {
  if (node == null) return;
  if (Array.isArray(node)) {
    for (const item of node) walkForIds(item, out);
    return;
  }
  if (typeof node === 'object') {
    const obj = node as Record<string, unknown>;
    if (typeof obj.id === 'string' && GLOSS_ID_REGEX.test(obj.id)) {
      out.add(obj.id);
    }
    for (const v of Object.values(obj)) walkForIds(v, out);
  }
}

/**
 * 在本 change 内除 glossary.md 外的所有 .md 中扫 GLOSS-* 引用。
 */
function collectReferences(changeDir: string, glossaryPath: string): Set<string> {
  const refs = new Set<string>();
  const glossaryAbs = path.resolve(glossaryPath);

  function walk(dir: string): void {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        walk(full);
      } else if (e.isFile() && isArtifactSourceFile(e.name)) {
        if (path.resolve(full) === glossaryAbs) continue; // 跳过 glossary 自身
        let content: string;
        try {
          content = fs.readFileSync(full, 'utf-8');
        } catch {
          continue;
        }
        let m: RegExpExecArray | null;
        const re = new RegExp(GLOSS_REFERENCE_REGEX.source, 'g');
        while ((m = re.exec(content)) !== null) {
          refs.add(m[0]);
        }
      }
    }
  }
  walk(changeDir);
  return refs;
}
