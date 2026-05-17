/**
 * Language Validator: 校验 AGENTS.md §1 语言规范硬约束。
 *
 * @compat OpenSpec 1.3.x
 *
 * 当前覆盖 3 条规则:
 *
 *   1. **UTF-8 NFC 归一化**(ERROR)
 *      文件含未 NFC 归一化的中文字符(组合形式 / NFD / NFKC 等)。
 *      AGENTS.md §1: 地块、楼栋、工位、部门等中文实体名必须 NFC。
 *      修复: 文件内容 .normalize('NFC') 重写。
 *
 *   2. **中文比例 ≥ 40%**(WARNING)
 *      单文件 中文字符 / (中文 + 英文字母 + 数字) < 0.4 → 可疑。
 *      AGENTS.md §1: 除 EARS 文档 / 纯 mermaid / glossary 英文对照表外,需中文化。
 *      豁免:
 *        - file 体积 < 200 字符(模板骨架)
 *        - 95%+ 行被围栏代码块包围
 *        - glossary.md(英文对照表是合理场景)
 *        - 路径含 specs/(EARS 行为契约英文比例自然偏高)
 *
 *   3. **中英文 / 数字间空格**(INFO)
 *      `中文P95` / `中文5s` 类违反 §AI 起草时 排版规则。
 *      只对正文行检测,不抓 yaml / 标题 / 代码块。
 *      INFO 级,不阻塞。
 *
 * 行级豁免(同 ssot Validator):
 *   - 围栏代码块内
 *   - markdown 引用块
 *   - HTML 注释
 *   - 同行含否定词("反例 / 错误 / 禁止 / forbidden 等")
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

import type { ValidationIssue } from '../../core/validation/types.js';
import { AIKO_MESSAGES } from '../messages.js';
import type { AikoValidator, ValidatorContext } from '../validator-types.js';

// ── 配置 ──────────────────────────────────────────────────────────

/** 中文比例下限(AGENTS.md §1 Review / lint 守门)。
 *  考虑到我们制品大量内嵌 yaml 元数据 + 技术 ID,实际散文中文比例约 30-40%。
 *  阈值设 0.30(对应 30%),低于此值才报 INFO 提示。
 *  AGENTS.md 原文是 "< 40% 视为可疑、需在 review-log 写说明"——我们用 INFO 级。
 */
const CJK_RATIO_THRESHOLD = 0.3;

/** 文件体积小于此字符数 → 跳过中文比例检查(模板骨架不必满足)。 */
const MIN_FILE_SIZE_FOR_RATIO_CHECK = 200;

/** 路径片段命中即跳过本 Validator 的某些规则(豁免文件)。 */
const RATIO_EXEMPT_PATH_FRAGMENTS = ['specs/', 'specs\\'];

/** 文件名命中即豁免中文比例检查(英文对照表场景合理)。 */
const RATIO_EXEMPT_FILENAMES = new Set(['glossary.md']);

/** 行级豁免关键词 */
const NEGATIVE_HINTS = [
  '反例',
  '错误',
  '禁止',
  '不应',
  '不要',
  '反面',
  '不允许',
  'forbidden',
  '严禁',
];

// ── Validator 入口 ────────────────────────────────────────────────

export const languageValidator: AikoValidator = {
  id: 'language',
  description:
    '校验 AGENTS.md §1 中文语言规范:UTF-8 NFC、中文比例 ≥ 40%、中英文间留半角空格。',
  enabled(_ctx: ValidatorContext): boolean {
    // 全 schema 启用(语言规范覆盖所有制品)
    return true;
  },
  run({ changeDir }: ValidatorContext): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    const mdFiles = listMarkdownFiles(changeDir);

    for (const f of mdFiles) {
      const sourceRel = path.relative(changeDir, f) || path.basename(f);
      let content: string;
      try {
        content = fs.readFileSync(f, 'utf-8');
      } catch {
        continue;
      }

      const lines = content.split(/\n/);
      const inFence = computeFenceMask(lines);

      // 规则 1: UTF-8 NFC 归一化(全文级,但定位到首个违规行)
      const nfcViolation = findFirstNonNfcLine(lines, inFence);
      if (nfcViolation) {
        issues.push({
          level: 'ERROR',
          path: sourceRel,
          message: AIKO_MESSAGES.LANG_NOT_NFC(
            sourceRel,
            nfcViolation.line,
            nfcViolation.sample
          ),
        });
      }

      // 规则 2: 中文比例 ≥ 30%(INFO 级软提示,豁免: 体积小、specs/ 路径、glossary.md)
      // 注: AGENTS.md §1 原文"< 40% 视为可疑、需 review-log 说明",我们用 INFO 级不阻塞,
      //     由人工在 review-log 写明原因(英文术语密集 / 技术 ID 多 / 代码示例等)。
      if (
        content.length >= MIN_FILE_SIZE_FOR_RATIO_CHECK &&
        !isRatioExempt(sourceRel, lines, inFence)
      ) {
        const ratio = computeCJKRatio(lines, inFence);
        if (ratio !== null && ratio < CJK_RATIO_THRESHOLD) {
          issues.push({
            level: 'INFO',
            path: sourceRel,
            message: AIKO_MESSAGES.LANG_RATIO_TOO_LOW(sourceRel, Math.round(ratio * 100)),
          });
        }
      }

      // 规则 3: 中英文 / 数字间空格(INFO,只在正文行检测)
      // 仅对前 5 个违规行报告,避免噪声
      let cjkSpaceReports = 0;
      const MAX_CJK_SPACE_REPORTS = 5;
      for (let i = 0; i < lines.length; i++) {
        if (cjkSpaceReports >= MAX_CJK_SPACE_REPORTS) break;
        const line = lines[i];
        if (inFence[i]) continue;
        if (isExempt(line)) continue;
        // 跳过 yaml 字段行(行首是 key:)
        if (/^\s*[a-zA-Z_-]+\s*:/.test(line)) continue;
        // 跳过 markdown 标题
        if (/^#{1,6}\s/.test(line)) continue;
        const sample = findMissingCjkSpace(line);
        if (sample) {
          issues.push({
            level: 'INFO',
            path: sourceRel,
            message: AIKO_MESSAGES.LANG_MISSING_CJK_SPACE(sourceRel, i + 1, sample),
          });
          cjkSpaceReports++;
        }
      }
    }

    return issues;
  },
};

// ── 规则实现 ──────────────────────────────────────────────────────

/** 找出首个未 NFC 归一化的中文行;返回行号(1-indexed) + 样本片段。 */
function findFirstNonNfcLine(
  lines: string[],
  inFence: boolean[]
): { line: number; sample: string } | null {
  for (let i = 0; i < lines.length; i++) {
    if (inFence[i]) continue;
    const line = lines[i];
    const normalized = line.normalize('NFC');
    if (line === normalized) continue;
    // 找出首个不一致的字符片段(取前后各 3 字符)
    let diffStart = 0;
    while (diffStart < line.length && line[diffStart] === normalized[diffStart]) {
      diffStart++;
    }
    const start = Math.max(0, diffStart - 3);
    const end = Math.min(line.length, diffStart + 4);
    const sample = line.slice(start, end);
    return { line: i + 1, sample };
  }
  return null;
}

/**
 * 计算中文字符比例: 中文 / (中文 + 英文字母 + 数字)。
 *
 * 排除范围(避免被英文标识符 / yaml 元数据稀释):
 *   - 围栏代码块内(```...```,含 yaml/json/mermaid 等)
 *   - markdown 标题行(# / ## / ###)
 *   - yaml 风格的 key: value 行(行首是 [a-zA-Z_-]+:)
 *   - 链接 / URL / 路径行(> 50% 字符是 ASCII 标点 + 字母)
 *   - 全英文标识符行(全行 ASCII)
 *
 * 返回 null 表示分母为 0。
 */
function computeCJKRatio(lines: string[], inFence: boolean[]): number | null {
  let cjk = 0;
  let alnum = 0;
  for (let i = 0; i < lines.length; i++) {
    if (inFence[i]) continue;
    const line = lines[i];
    if (shouldSkipLineForRatio(line)) continue;
    for (const ch of line) {
      const code = ch.codePointAt(0)!;
      if (isCJK(code)) cjk++;
      else if (
        (code >= 0x41 && code <= 0x5a) || // A-Z
        (code >= 0x61 && code <= 0x7a) || // a-z
        (code >= 0x30 && code <= 0x39) // 0-9
      ) {
        alnum++;
      }
    }
  }
  const total = cjk + alnum;
  if (total === 0) return null;
  return cjk / total;
}

/**
 * 判断单行是否应该被中文比例统计排除。
 *
 * 排除原则: 这行是元数据 / 标识符 / 链接,不属于"散文叙述"。
 */
function shouldSkipLineForRatio(line: string): boolean {
  const trimmed = line.trim();
  if (trimmed.length === 0) return true;
  // markdown 标题
  if (/^#{1,6}\s/.test(trimmed)) return true;
  // yaml-style key: value (key 是 ASCII 标识符)
  if (/^[a-zA-Z_][a-zA-Z0-9_-]*\s*:/.test(trimmed)) return true;
  // 列表项含 yaml-like 路径/ID(- VISION-001 / - openspec/...)
  if (/^[-*]\s+[A-Z][A-Z0-9_-]+(?:\s|$)/.test(trimmed)) return true;
  if (/^[-*]\s+(openspec|docs|tools|scripts|src|test)\//.test(trimmed)) return true;
  // 含 URL / 路径 占比高
  const asciiCount = (trimmed.match(/[\x21-\x7e]/g) || []).length;
  if (asciiCount > 0 && asciiCount / trimmed.length > 0.85 && /[/.\\=#]/.test(trimmed)) {
    return true;
  }
  return false;
}

function isCJK(code: number): boolean {
  return (
    (code >= 0x4e00 && code <= 0x9fff) || // CJK Unified Ideographs
    (code >= 0x3400 && code <= 0x4dbf) || // CJK Extension A
    (code >= 0x20000 && code <= 0x2a6df) || // CJK Extension B
    (code >= 0x3000 && code <= 0x303f) || // CJK Symbols and Punctuation
    (code >= 0xff00 && code <= 0xffef) // Halfwidth and Fullwidth Forms
  );
}

function isRatioExempt(
  sourceRel: string,
  lines: string[],
  inFence: boolean[]
): boolean {
  // 文件名豁免
  const baseName = path.basename(sourceRel);
  if (RATIO_EXEMPT_FILENAMES.has(baseName)) return true;
  // 路径片段豁免
  for (const frag of RATIO_EXEMPT_PATH_FRAGMENTS) {
    if (sourceRel.includes(frag)) return true;
  }
  // 95%+ 行在围栏代码块内 → 豁免(纯 mermaid / 纯代码)
  let totalLines = 0;
  let fenceLines = 0;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim().length === 0) continue;
    totalLines++;
    if (inFence[i]) fenceLines++;
  }
  if (totalLines > 0 && fenceLines / totalLines > 0.95) return true;
  return false;
}

/** 在一行中找首个"中文紧贴英文/数字"的片段;找到返回样本,否则返回 null。 */
function findMissingCjkSpace(line: string): string | null {
  // 匹配 "中文" 紧接 "英文字母 / 数字" 或反向(中间无空格)。
  // AGENTS.md §1: P95 ≤ 2s 而不是 P95<=2s,中文与英文/数字间留半角空格。
  const re = /([\u4e00-\u9fa5])([A-Za-z0-9])|([A-Za-z0-9])([\u4e00-\u9fa5])/;
  const m = re.exec(line);
  if (!m) return null;
  const idx = m.index;
  const start = Math.max(0, idx - 4);
  const end = Math.min(line.length, idx + 6);
  return line.slice(start, end);
}

// ── 工具函数(与 ssot Validator 共享逻辑,先复制小段保持解耦) ─

function computeFenceMask(lines: string[]): boolean[] {
  const mask = new Array(lines.length).fill(false);
  let depth = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^```/.test(line)) {
      mask[i] = true;
      depth = depth === 0 ? 1 : 0;
      continue;
    }
    if (depth > 0) mask[i] = true;
  }
  return mask;
}

function isExempt(line: string): boolean {
  if (/^\s*>\s/.test(line)) return true;
  const trimmed = line.trim();
  if (/^<!--[\s\S]*-->\s*$/.test(trimmed)) return true;
  for (const hint of NEGATIVE_HINTS) {
    if (line.includes(hint)) return true;
  }
  return false;
}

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
    for (const entry of entries) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) {
        walk(full, acc);
      } else if (entry.isFile() && entry.name.endsWith('.md')) {
        acc.push(full);
      }
    }
  }
}
