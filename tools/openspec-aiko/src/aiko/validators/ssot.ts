/**
 * SSoT Validator: 检查制品是否违反 docs/single-source-of-truth.md 的"禁止重复清单"。
 *
 * @compat OpenSpec 1.3.x
 *
 * 当前覆盖 6 条机器化规则(精选误报最低、修复最明确的子集):
 *
 *   1. **vision/stories/requirements 不应出现完整 EARS 行为契约**
 *      EARS 只归 specs/**\/*.md。本文件的"系统 SHALL/MUST..."句式属重复。
 *
 *   2. **vision/stories/requirements/acceptance 不应出现 4 级 "#### Scenario:" 标题**
 *      Scenario 只归 specs/**\/*.md。
 *
 *   3. **acceptance.md 不应出现完整 EARS 行为契约**
 *      acceptance 写 predicate + 样例 + 验证方法,不重写需求 SHALL 句式。
 *
 *   4. **stories.md 不应出现"系统 SHALL/MUST"等系统视角句式**
 *      stories 必须用户视角("作为/我想/以便")。
 *
 *   5. **ai-spec.md 不应出现具体模型品牌名**(Qwen / Dify / FunASR / vLLM 等带版本号)
 *      品牌选型归 adr.md。
 *
 *   6. **glossary.md 不应出现 mermaid 流程/架构图**
 *      术语表只装定义 + 别名 + 示例。
 *
 * 误报豁免(行级):
 *   - 行属于围栏代码块内(```/```)
 *   - 行属于 markdown 引用块(行首 >)
 *   - 同行含"反例 / 错误 / 禁止 / 不应 / 不要 / 反面 / forbidden / NOT" 等否定词
 *   - 整行被 HTML 注释包裹(<!-- ... -->)
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

import type { ValidationIssue } from '../../core/validation/types.js';
import { AIKO_MESSAGES } from '../messages.js';
import type { AikoValidator, ValidatorContext } from '../validator-types.js';

// ── 配置 ──────────────────────────────────────────────────────────

/** EARS 行为契约句式(整词匹配 SHALL / MUST)。 */
const EARS_KEYWORDS = ['SHALL', 'MUST'];

/** 系统视角主语关键词(stories 不应出现) */
const SYSTEM_VOICE_PATTERNS = [
  /(系统|平台|后端|前端|本系统)\s*(SHALL|MUST)/,
  /\b(The system|系统)\s+(SHALL|MUST)/,
];

/** 具体模型品牌(可带版本号 / 大小);ai-spec.md 不应锁定 */
const MODEL_BRANDS = [
  'Qwen',
  'Qwen2',
  'Qwen2.5',
  'GPT-3.5',
  'GPT-4',
  'GPT-4o',
  'Claude-3',
  'Llama-2',
  'Llama-3',
  'Mistral',
  'Gemini-Pro',
  'BERT-base',
  'DeBERTa',
  'RoBERTa',
  'Dify',
  'vLLM',
  'FunASR',
  'Whisper',
  'Milvus',
  'Qdrant',
];

/** 行级豁免关键词(同行出现即放过) */
const NEGATIVE_HINTS = [
  '反例',
  '错误',
  '禁止',
  '不应',
  '不要',
  '反面',
  '不允许',
  'forbidden',
  'must not',
  'shall not',
  'do not',
  '严禁',
];

// ── Validator 入口 ────────────────────────────────────────────────

export const ssotValidator: AikoValidator = {
  id: 'ssot',
  description:
    '校验制品是否违反 SSoT 禁止重复清单(EARS 仅 spec / Scenario 仅 spec / 系统视角不在 stories / 品牌不在 ai-spec / mermaid 不在 glossary)。',
  enabled(ctx: ValidatorContext): boolean {
    // pm-driven / spec-driven-* 启用;arch-driven / test-driven 跳过
    const schema = ctx.metadata.schema;
    return schema === 'pm-driven' || schema.startsWith('spec-driven-');
  },
  run({ changeDir }: ValidatorContext): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    const mdFiles = listMarkdownFiles(changeDir);

    for (const f of mdFiles) {
      const baseName = path.basename(f);
      const sourceRel = path.relative(changeDir, f) || baseName;
      let content: string;
      try {
        content = fs.readFileSync(f, 'utf-8');
      } catch {
        continue;
      }

      // 跳过 specs/ 下文件(行为契约本就归 spec.md)
      if (sourceRel.startsWith('specs/') || sourceRel.startsWith('specs\\')) continue;

      const lines = content.split(/\n/);
      const inFence = computeFenceMask(lines); // 用于排除 ``` 代码块

      // 规则 1 + 3: vision / stories / requirements / acceptance 不应出现完整 EARS
      if (
        baseName === 'vision.md' ||
        baseName === 'stories.md' ||
        baseName === 'requirements.md' ||
        baseName === 'acceptance.md'
      ) {
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (inFence[i]) continue;
          if (isExempt(line)) continue;
          if (containsEars(line)) {
            const expected = baseName === 'acceptance.md' ? 'specs/**/*.md' : 'specs/**/*.md';
            issues.push({
              level: 'ERROR',
              path: sourceRel,
              message: AIKO_MESSAGES.SSOT_FORBIDDEN_EARS(sourceRel, expected, i + 1),
            });
          }
        }
      }

      // 规则 2: vision / stories / requirements / acceptance 不应出现 #### Scenario:
      if (
        baseName === 'vision.md' ||
        baseName === 'stories.md' ||
        baseName === 'requirements.md' ||
        baseName === 'acceptance.md'
      ) {
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (inFence[i]) continue;
          if (isExempt(line)) continue;
          if (/^####\s+Scenario\s*:/.test(line)) {
            issues.push({
              level: 'ERROR',
              path: sourceRel,
              message: AIKO_MESSAGES.SSOT_FORBIDDEN_SCENARIO_HEADER(sourceRel, i + 1),
            });
          }
        }
      }

      // 规则 4: stories.md 不应出现系统视角句式
      if (baseName === 'stories.md') {
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (inFence[i]) continue;
          if (isExempt(line)) continue;
          if (SYSTEM_VOICE_PATTERNS.some((re) => re.test(line))) {
            issues.push({
              level: 'ERROR',
              path: sourceRel,
              message: AIKO_MESSAGES.SSOT_FORBIDDEN_SYSTEM_VOICE(sourceRel, i + 1),
            });
          }
        }
      }

      // 规则 5: ai-spec.md 不应出现具体模型品牌
      if (baseName === 'ai-spec.md') {
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (inFence[i]) continue;
          if (isExempt(line)) continue;
          for (const brand of MODEL_BRANDS) {
            // 整词匹配,避免 "Qwen2.5" 命中 "Qwen" 后又命中 "Qwen2.5" 报两次:从长到短优先
            const re = new RegExp(`\\b${escapeRegex(brand)}\\b`);
            if (re.test(line)) {
              issues.push({
                level: 'ERROR',
                path: sourceRel,
                message: AIKO_MESSAGES.SSOT_FORBIDDEN_MODEL_BRAND(sourceRel, brand, i + 1),
              });
              break; // 一行只报一次
            }
          }
        }
      }

      // 规则 6: glossary.md 不应出现 mermaid 块
      if (baseName === 'glossary.md') {
        for (let i = 0; i < lines.length; i++) {
          if (/^```mermaid\b/.test(lines[i])) {
            issues.push({
              level: 'ERROR',
              path: sourceRel,
              message: AIKO_MESSAGES.SSOT_FORBIDDEN_MERMAID(sourceRel, i + 1),
            });
          }
        }
      }
    }

    return issues;
  },
};

// ── 工具函数 ──────────────────────────────────────────────────────

/** 整行是否在 ``` 围栏代码块内(包括 ```yaml / ```mermaid 等) */
function computeFenceMask(lines: string[]): boolean[] {
  const mask = new Array(lines.length).fill(false);
  let depth = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^```/.test(line)) {
      // 围栏开闭都在当前行
      mask[i] = true; // 围栏行本身视为代码块边界,跳过
      depth = depth === 0 ? 1 : 0;
      continue;
    }
    if (depth > 0) mask[i] = true;
  }
  return mask;
}

/** 行是否含豁免上下文 */
function isExempt(line: string): boolean {
  // markdown 引用块(行首 > 后跟空白)
  if (/^\s*>\s/.test(line)) return true;
  // HTML 注释整行包裹
  const trimmed = line.trim();
  if (/^<!--[\s\S]*-->\s*$/.test(trimmed)) return true;
  // 同行含否定词
  for (const hint of NEGATIVE_HINTS) {
    if (line.includes(hint)) return true;
  }
  return false;
}

/** 行是否含 EARS 关键词(整词,大小写敏感) */
function containsEars(line: string): boolean {
  for (const kw of EARS_KEYWORDS) {
    const re = new RegExp(`\\b${kw}\\b`);
    if (re.test(line)) return true;
  }
  return false;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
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
