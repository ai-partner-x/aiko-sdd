/**
 * NFR-Acceptance Coverage Validator: 校验 NFR ↔ ACC 双向互覆盖。
 *
 * @compat OpenSpec 1.3.x
 *
 * 来源:docs/single-source-of-truth.md 事实归属表:
 *   - nfr.md 是非功能数字目标的 SSoT,引用 ACC-* 表达"如何验收"
 *   - acceptance.md 是验收门禁的 SSoT,引用 REQ-* 表达"验收哪个需求"
 *
 * 校验范围(2 类):
 *
 *   A. **每个 NFR 必有 acceptance 关联**(WARNING)
 *      nfr.md 内每个 yaml block 含 `id: REQ-NFR-*` 时,必须含非空 `acceptance:` 数组。
 *      若该 NFR 确无对应验收(如纯审计型 NFR),需在 review-log 显式备注豁免。
 *
 *   B. **NFR 引用的 ACC 必须存在**(ERROR)
 *      nfr.md 内 `acceptance:` 数组中的每个 ACC-* 必须在 acceptance.md 中真实定义。
 *      避免"引了不存在的 ACC"导致 SSoT 链断裂。
 *
 *   C. **每个 ACC 必有 requirements 关联**(WARNING)
 *      acceptance.md 内每个 yaml block 含 `id: ACC-*` 时,必须含非空 `requirements:` 数组。
 *      ACC 不应是孤立的"魔法数字"。
 *
 * 适用范围:
 *   - 仅 pd-driven schema(NFR / acceptance 主笔层)启用
 *   - nfr.md / acceptance.md 都不存在 → 跳过(其他校验已覆盖"档位必填")
 *
 * 注:本 Validator 不报"acceptance.md 中的 ACC 没被任何 NFR 引用",
 *     因为 ACC 来源不仅 NFR(还有功能 REQ-FN-* / 安全 REQ-SEC-* 等),
 *     反向校验交给 trace Validator 项目级 ID 兜底。
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { parse as parseYaml } from 'yaml';

import type { ValidationIssue } from '../../core/validation/types.js';
import { resolvePdArtifactFile } from '../artifact-sources.js';
import { AIKO_MESSAGES } from '../messages.js';
import type { AikoValidator, ValidatorContext } from '../validator-types.js';

// ── 配置 ──────────────────────────────────────────────────────────

const NFR_ID_REGEX = /^REQ-NFR-[A-Z0-9_-]+$/;
const ACC_ID_REGEX = /^ACC-[A-Z0-9_-]+$/;

// ── Validator 入口 ────────────────────────────────────────────────

export const nfrAcceptanceCoverageValidator: AikoValidator = {
  id: 'nfr-acceptance-coverage',
  description:
    '校验 nfr.md 中 NFR 与 acceptance.md 中 ACC 的双向互覆盖:NFR 必引 ACC、ACC 必回引 REQ、引用的 ACC 必须存在。',
  enabled(ctx: ValidatorContext): boolean {
    // 仅 pd-driven 启用(NFR 与 acceptance 的主笔层)
    return ctx.metadata.schema === 'pd-driven';
  },
  run({ changeDir }: ValidatorContext): ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    const nfrFile = resolvePdArtifactFile(changeDir, 'nfr');
    const accFile = resolvePdArtifactFile(changeDir, 'acceptance');
    const nfrRel = nfrFile?.relPath ?? 'nfr.mdx';
    const accRel = accFile?.relPath ?? 'acceptance.mdx';

    const nfrEntries = nfrFile ? extractEntries(nfrFile.absPath, NFR_ID_REGEX) : [];
    const accEntries = accFile ? extractEntries(accFile.absPath, ACC_ID_REGEX) : [];
    const accIdSet = new Set(accEntries.map((e) => e.id));

    // A + B: NFR 必有 acceptance + 引用 ACC 必须存在
    for (const nfr of nfrEntries) {
      const linkedAccs = nfr.referencedIds.filter((id) => ACC_ID_REGEX.test(id));
      if (linkedAccs.length === 0) {
        issues.push({
          level: 'WARNING',
          path: nfrRel,
          message: AIKO_MESSAGES.NFR_NO_ACCEPTANCE_LINK(nfrRel, nfr.id),
        });
      } else {
        const missing = linkedAccs.filter((id) => !accIdSet.has(id));
        if (missing.length > 0 && accFile) {
          // 仅当 acceptance 存在时才校验"引用的 ACC 必须存在"。
          // acceptance 不存在的情况由 matrix Validator(必填件缺失)负责。
          issues.push({
            level: 'ERROR',
            path: nfrRel,
            message: AIKO_MESSAGES.NFR_REFS_MISSING_ACC(nfrRel, nfr.id, missing),
          });
        }
      }
    }

    // C: 每个 ACC 必有 requirements 关联
    for (const acc of accEntries) {
      const hasReqLink = acc.referencedIds.some((id) => /^REQ-/.test(id));
      if (!hasReqLink) {
        issues.push({
          level: 'WARNING',
          path: accRel,
          message: AIKO_MESSAGES.ACC_NO_REQUIREMENT_LINK(accRel, acc.id),
        });
      }
    }

    return issues;
  },
};

// ── 解析:从 nfr.md / acceptance.md 抽出每个 yaml block 的 id 与引用集合 ──

interface Entry {
  id: string;
  /** 同一个 yaml block 中的字段(如 acceptance / requirements / related-* )下出现的 ID 字符串 */
  referencedIds: string[];
}

/**
 * 扫一个 .md 文件,从所有 yaml block 中收集"含 id: <PREFIX>-* 字段"的 entry。
 *
 * 每个 entry 的 referencedIds 收集策略:
 *   - 同 block 内任意字段值(string / array of string)中提取看起来像 ID 的(全大写 + 横杠)
 *   - 跳过 yaml 中嵌套对象的 id 字段(那是子条目的自身 ID,不算引用)
 *
 * 不解析正文 markdown,仅看 yaml block(front-matter 与 ```yaml block)。
 */
function extractEntries(filePath: string, idRegex: RegExp): Entry[] {
  let content: string;
  try {
    content = fs.readFileSync(filePath, 'utf-8');
  } catch {
    return [];
  }

  const blocks: unknown[] = [];

  // front-matter
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(content);
  if (fm) {
    try {
      blocks.push(parseYaml(fm[1]));
    } catch {
      // ignore
    }
  }
  // ```yaml ... ```
  const re = /```yaml\s*\n([\s\S]*?)```/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null) {
    try {
      blocks.push(parseYaml(m[1]));
    } catch {
      // ignore
    }
  }

  const entries: Entry[] = [];
  for (const block of blocks) {
    if (block == null || typeof block !== 'object' || Array.isArray(block)) continue;
    const obj = block as Record<string, unknown>;
    const id = typeof obj.id === 'string' ? obj.id : null;
    if (!id || !idRegex.test(id)) continue;

    const refs: string[] = [];
    collectRefs(obj, refs, /* skipFirstId */ true);
    entries.push({ id, referencedIds: refs });
  }
  return entries;
}

/**
 * 递归从一个 yaml 对象中收集所有"看起来像 ID"的字符串。
 *
 * @param node           当前节点
 * @param refs           收集结果
 * @param skipFirstId    顶层 id 字段不计入(那是 entry 自身 ID)
 */
function collectRefs(node: unknown, refs: string[], skipFirstId: boolean): void {
  if (node == null) return;
  if (Array.isArray(node)) {
    for (const item of node) collectRefs(item, refs, false);
    return;
  }
  if (typeof node === 'object') {
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      if (skipFirstId && k === 'id') continue;
      collectRefs(v, refs, false);
    }
    return;
  }
  if (typeof node === 'string') {
    const trimmed = node.trim();
    // 形式 1: 整串就是 ID(如 ACC-NLP-LATENCY)
    if (/^[A-Z][A-Z0-9_-]+$/.test(trimmed)) {
      refs.push(trimmed);
      return;
    }
    // 形式 2: 路径锚点(如 openspec/changes/.../requirements.mdx#REQ-FN-NLP-010)
    //         抓 # 后的部分,也算一次引用
    const anchorMatch = /#([A-Z][A-Z0-9_-]+)\s*$/.exec(trimmed);
    if (anchorMatch) {
      refs.push(anchorMatch[1]);
      return;
    }
    // 形式 3: 字符串中嵌入 ACC-* / REQ-* 字样(如 "见 REQ-FN-NLP-010 与 REQ-NFR-PERF-001")
    //         扫所有匹配
    const inlineRegex = /\b(ACC-[A-Z0-9_-]+|REQ-[A-Z0-9_-]+)\b/g;
    let m: RegExpExecArray | null;
    while ((m = inlineRegex.exec(trimmed)) !== null) {
      refs.push(m[1]);
    }
  }
}
