/**
 * Dev-Coverage Validator: 校验开发包是否覆盖配套 PM 包的全部 REQ-FN-* / ACC-*。
 *
 * @compat OpenSpec 1.3.x
 *
 * 来源:用户明确诉求"PM 中的功能都覆盖,不要漏"。
 * 这是从 PM 包推导开发包(用 aiko-pm-to-dev skill)的机器化硬约束兜底。
 *
 * 命名约定:
 *   开发包 `<feature>` 与 PM 包 `<feature>-pm` 配对。
 *   例:add-meeting-room-apply ↔ add-meeting-room-apply-pm
 *
 * 校验范围(共 3 类):
 *
 *   A. **PM 包 REQ-FN-* 必须在开发包 specs/ 中作为 trace.upstream 出现**(ERROR)
 *      不允许漏功能。
 *
 *   B. **PM 包 ACC-* 必须在开发包 tasks / specs / proposal 中至少出现 1 次**(ERROR)
 *      验收门禁不能被开发包静默忽略。
 *
 *   C. **PM 包含 ai-boundary.fallback 的 REQ-FN-* 在开发包应有 fallback Scenario / 任务**(WARNING)
 *      软提示,可在 review-log 备注豁免。
 *
 * 适用范围:
 *   - 仅 spec-driven-* schema 启用(开发包)
 *   - 仅当配套 PM 包(同 feature 前缀 + `-pm` 后缀)存在时才校验
 *   - 无 PM 包(独立工程改动)→ 直接跳过,不报错
 *
 * 显式声明无 PM 包:
 *   .openspec.yaml 加 `aiko: { pm-package: none }`,Validator 直接 enabled() = false
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { parse as parseYaml } from 'yaml';

import type { ValidationIssue } from '../../core/validation/types.js';
import { AIKO_MESSAGES } from '../messages.js';
import type { AikoValidator, ValidatorContext } from '../validator-types.js';

// ── 配置 ──────────────────────────────────────────────────────────

const REQ_FN_REGEX = /^REQ-FN-[A-Z0-9_-]+$/;
const ACC_REGEX = /^ACC-[A-Z0-9_-]+$/;

// ── Validator 入口 ────────────────────────────────────────────────

export const devCoverageValidator: AikoValidator = {
  id: 'dev-coverage',
  description:
    '校验开发包(spec-driven-*)是否覆盖配套 PM 包的全部 REQ-FN-* / ACC-*,防止从 PM 包推导开发包时漏功能。',
  enabled(ctx: ValidatorContext): boolean {
    const schema = ctx.metadata.schema;
    if (!schema.startsWith('spec-driven-')) return false;

    // 显式声明无 PM 包
    const aikoCfg = (ctx.metadata as Record<string, unknown>).aiko;
    if (
      aikoCfg &&
      typeof aikoCfg === 'object' &&
      (aikoCfg as Record<string, unknown>)['pm-package'] === 'none'
    ) {
      return false;
    }
    return true;
  },
  run({ changeDir, projectRoot }: ValidatorContext): ValidationIssue[] {
    const projRoot = projectRoot ?? deriveProjectRoot(changeDir);
    const devName = path.basename(path.resolve(changeDir));
    const pmName = `${devName}-pm`;
    const pmDir = path.join(projRoot, 'openspec', 'changes', pmName);

    // PM 包不存在 → INFO 提示,不阻塞
    if (!fs.existsSync(pmDir)) {
      return [
        {
          level: 'INFO',
          path: '.openspec.yaml',
          message: AIKO_MESSAGES.DEV_COVERAGE_NO_PM_PACKAGE(devName, pmName),
        },
      ];
    }

    const issues: ValidationIssue[] = [];

    // 1. 提取 PM 包定义的全部 REQ-FN-* 与 ACC-* + ai-boundary.fallback 标记
    const pmEntries = extractPmEntries(pmDir);

    // 2. 收集开发包 specs/ + tasks.md + proposal.md 中所有提到的 ID 字符串
    const devReferences = collectDevReferences(changeDir);

    // A. PM 包每个 REQ-FN-* 必须在开发包 specs/ 中出现
    for (const req of pmEntries.reqFnIds) {
      if (!devReferences.specsIds.has(req.id)) {
        issues.push({
          level: 'ERROR',
          path: 'specs/',
          message: AIKO_MESSAGES.DEV_COVERAGE_REQ_NOT_COVERED(
            devName,
            req.id,
            req.sourceFile
          ),
        });
      }
    }

    // B. PM 包每个 ACC-* 必须在开发包 tasks / specs / proposal 中出现
    for (const accId of pmEntries.accIds) {
      if (!devReferences.allIds.has(accId)) {
        issues.push({
          level: 'ERROR',
          path: 'tasks.md',
          message: AIKO_MESSAGES.DEV_COVERAGE_ACC_NOT_COVERED(devName, accId),
        });
      }
    }

    // C. PM 含 ai-boundary.fallback 的 REQ → 开发包应有 fallback 标记
    for (const req of pmEntries.reqFnIds) {
      if (!req.hasFallback) continue;
      if (!devReferences.hasFallbackToken) {
        issues.push({
          level: 'WARNING',
          path: 'specs/',
          message: AIKO_MESSAGES.DEV_COVERAGE_AI_FALLBACK_NOT_COVERED(devName, req.id),
        });
        break; // 一次报警就够,不每条 REQ 都重复
      }
    }

    return issues;
  },
};

// ── PM 包扫描 ────────────────────────────────────────────────────

interface PmReqEntry {
  id: string;
  sourceFile: string; // 相对 PM 包目录(如 "requirements.md")
  hasFallback: boolean; // ai-boundary.fallback 是否非空
}

interface PmEntries {
  reqFnIds: PmReqEntry[];
  accIds: Set<string>;
}

function extractPmEntries(pmDir: string): PmEntries {
  const reqFnIds: PmReqEntry[] = [];
  const accIds = new Set<string>();

  const reqPath = path.join(pmDir, 'requirements.md');
  if (fs.existsSync(reqPath)) {
    const blocks = extractYamlBlocks(reqPath);
    for (const block of blocks) {
      if (block == null || typeof block !== 'object' || Array.isArray(block)) continue;
      const obj = block as Record<string, unknown>;
      const id = typeof obj.id === 'string' ? obj.id : null;
      if (!id || !REQ_FN_REGEX.test(id)) continue;
      reqFnIds.push({
        id,
        sourceFile: 'requirements.md',
        hasFallback: hasNonEmptyAiBoundaryFallback(obj),
      });
    }
  }

  const accPath = path.join(pmDir, 'acceptance.md');
  if (fs.existsSync(accPath)) {
    const blocks = extractYamlBlocks(accPath);
    for (const block of blocks) {
      if (block == null || typeof block !== 'object' || Array.isArray(block)) continue;
      const obj = block as Record<string, unknown>;
      const id = typeof obj.id === 'string' ? obj.id : null;
      if (id && ACC_REGEX.test(id)) accIds.add(id);
    }
  }

  return { reqFnIds, accIds };
}

function hasNonEmptyAiBoundaryFallback(obj: Record<string, unknown>): boolean {
  const aiBoundary = obj['ai-boundary'];
  if (!aiBoundary || typeof aiBoundary !== 'object') return false;
  const fallback = (aiBoundary as Record<string, unknown>).fallback;
  return typeof fallback === 'string' && fallback.trim().length > 0;
}

// ── 开发包扫描 ───────────────────────────────────────────────────

interface DevReferences {
  /** specs/ 下任意 .md 中出现的"看起来像 ID"字符串(REQ-* / ACC-*) */
  specsIds: Set<string>;
  /** 开发包根 + tasks.md + proposal.md + specs/ 下所有 ID 引用 */
  allIds: Set<string>;
  /** 是否在 specs / tasks 中出现 fallback 关键词 */
  hasFallbackToken: boolean;
}

function collectDevReferences(changeDir: string): DevReferences {
  const specsIds = new Set<string>();
  const allIds = new Set<string>();
  let hasFallbackToken = false;

  const specsDir = path.join(changeDir, 'specs');
  if (fs.existsSync(specsDir)) {
    walkMd(specsDir, (file, content) => {
      collectIdsFromText(content, specsIds);
      collectIdsFromText(content, allIds);
      if (/fallback|降级|兜底/i.test(content)) hasFallbackToken = true;
    });
  }

  for (const f of ['tasks.md', 'proposal.md', 'design.md', 'review-log.md']) {
    const fp = path.join(changeDir, f);
    if (fs.existsSync(fp)) {
      let content = '';
      try {
        content = fs.readFileSync(fp, 'utf-8');
      } catch {
        continue;
      }
      collectIdsFromText(content, allIds);
      if (/fallback|降级|兜底/i.test(content)) hasFallbackToken = true;
    }
  }

  return { specsIds, allIds, hasFallbackToken };
}

function collectIdsFromText(text: string, out: Set<string>): void {
  // 整词 ID 匹配:REQ-FN-* / REQ-NFR-* / REQ-ALG-* / REQ-SEC-* / REQ-DOC-* / ACC-*
  const re = /\b((?:REQ-(?:FN|NFR-PERF|NFR-AVAIL|NFR-SEC|NFR-OBS|NFR-COMPAT|NFR-I18N|NFR-A11Y|ALG|SEC|DOC)|ACC)-[A-Z0-9_-]+)\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) out.add(m[1]);
}

function walkMd(dir: string, cb: (file: string, content: string) => void): void {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walkMd(full, cb);
    else if (e.isFile() && e.name.endsWith('.md')) {
      let content = '';
      try {
        content = fs.readFileSync(full, 'utf-8');
      } catch {
        continue;
      }
      cb(full, content);
    }
  }
}

// ── yaml 提取 ────────────────────────────────────────────────────

function extractYamlBlocks(filePath: string): unknown[] {
  let content = '';
  try {
    content = fs.readFileSync(filePath, 'utf-8');
  } catch {
    return [];
  }
  const out: unknown[] = [];

  // front-matter
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(content);
  if (fm) {
    try {
      out.push(parseYaml(fm[1]));
    } catch {
      // ignore
    }
  }
  // ```yaml
  const re = /```yaml\s*\n([\s\S]*?)```/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null) {
    try {
      out.push(parseYaml(m[1]));
    } catch {
      // ignore
    }
  }
  return out;
}

function deriveProjectRoot(changeDir: string): string {
  const parts = path.resolve(changeDir).split(path.sep);
  const idx = parts.lastIndexOf('changes');
  if (idx >= 2 && parts[idx - 1] === 'openspec') {
    return parts.slice(0, idx - 1).join(path.sep) || path.sep;
  }
  return path.dirname(changeDir);
}
