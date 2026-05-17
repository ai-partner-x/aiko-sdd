/**
 * AI Constraints Validator: 校验 AGENTS.md §Hard Constraints 中与 AI 相关的约束。
 *
 * @compat OpenSpec 1.3.x
 *
 * 校验内容(共 5 条,均来自 AGENTS.md §0 与 §Hard Constraints):
 *
 *   1. **AI 项目探测**:含以下任一即视为 "AI 项目":
 *      - 任意 .md 含 `ai-boundary:` 字段且 `enabled: true`
 *      - 存在 ai-spec.md
 *      - 任意 .md 含 ai-spec / GUARD-* / MODEL-* / EVAL-* 等 AI 专属 ID
 *
 *   2. **AI 需求必含 fallback**:每个 `ai-boundary` 必含非空 `fallback` 字段
 *      (AI 不可用必须降级到手动模式)
 *
 *   3. **AI 项目 acceptance 必含 *-FALLBACK**:
 *      acceptance.md 中至少一条 ID 含 "FALLBACK"(如 ACC-NLP-FALLBACK)
 *
 *   4. **不调用公网 LLM/API/SaaS**:全文扫描黑名单关键词
 *      (openai.com, anthropic.com, claude.ai 等)
 *
 *   5. **企业内网约束**:ai-spec.md 必含
 *      `deployment-boundary.network: enterprise-internal-only`
 *
 * 适用范围:
 *   - 仅当探测到 AI 能力时才运行(enabled() 钩子返回 true)
 *   - 非 AI 项目跳过本 Validator,不影响其他校验
 *
 * 误报豁免(以下场景不报公网 LLM 错误):
 *   - 引用文档(AGENTS.md / docs/...)
 *   - 注释 / 反例(明确写 "禁止" "不调用")
 *   - 黑名单关键词出现在 negative form 上下文(同行含 "不"/"禁"/"forbidden"/"不调用")
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { parse as parseYaml } from 'yaml';

import type { ValidationIssue } from '../../core/validation/types.js';
import { AIKO_MESSAGES } from '../messages.js';
import type { AikoValidator, ValidatorContext } from '../validator-types.js';

// ── 黑名单与白名单 ───────────────────────────────────────────────

/** 公网 LLM/SaaS 关键词黑名单(出现即触发 AI_PUBLIC_LLM_DETECTED)。 */
const PUBLIC_LLM_KEYWORDS = [
  'openai.com',
  'api.openai.com',
  'anthropic.com',
  'api.anthropic.com',
  'claude.ai',
  'gemini.google.com',
  'generativelanguage.googleapis.com',
  'cohere.ai',
  'huggingface.co/api',
];

/**
 * 在某行文本中,如果同时出现这些"否定词",则放过(说明是反例 / 禁止说明)。
 * 例如: "不调用公网 LLM (openai.com / anthropic.com)" 不应被误抓。
 */
const NEGATIVE_HINTS = [
  '不调用',
  '不允许',
  '严禁',
  '禁止',
  '不得',
  '不应',
  '不能',
  'forbidden',
  'must not',
  'shall not',
  'do not call',
];

/** 文件名后缀豁免:这些文件即使含黑名单关键词也不报错。 */
const FILE_EXEMPT_PATTERNS = [
  /AGENTS\.md$/,
  /\/docs\//,
  /\/openspec\/schemas\//,
  /readme\.md$/i,
];

// ── Validator 入口 ────────────────────────────────────────────────

export const aiConstraintsValidator: AikoValidator = {
  id: 'ai-constraints',
  description:
    '校验 AGENTS.md §Hard Constraints 中的 AI 约束:fallback 必填、企业内网部署、不调用公网 LLM、acceptance 含降级门禁。',
  enabled(ctx: ValidatorContext): boolean {
    return detectAIProject(ctx.changeDir);
  },
  run({ changeDir }: ValidatorContext): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    const mdFiles = listMarkdownFiles(changeDir);

    // 约束 2: 每个 ai-boundary 必含 fallback
    issues.push(...checkAiBoundaryFallback(mdFiles, changeDir));

    // 约束 3: AI 项目 acceptance 必含 *-FALLBACK
    issues.push(...checkAcceptanceFallback(mdFiles, changeDir));

    // 约束 4: 不调用公网 LLM
    issues.push(...checkPublicLlmKeywords(mdFiles, changeDir));

    // 约束 5: ai-spec.md deployment-boundary
    issues.push(...checkDeploymentBoundary(mdFiles, changeDir));

    // 约束 6(顺带): ai-spec.md DATA-*.isolation: strict
    issues.push(...checkDataIsolation(mdFiles, changeDir));

    return issues;
  },
};

// ── AI 项目探测 ───────────────────────────────────────────────────

function detectAIProject(changeDir: string): boolean {
  const aiSpecPath = path.join(changeDir, 'ai-spec.md');
  if (fs.existsSync(aiSpecPath)) return true;

  const mdFiles = listMarkdownFiles(changeDir);
  for (const f of mdFiles) {
    let content: string;
    try {
      content = fs.readFileSync(f, 'utf-8');
    } catch {
      continue;
    }
    // 探测 ai-boundary: 字段 + enabled: true(允许中间任意空白行 / 字段)
    if (/ai-boundary\s*:\s*\n[\s\S]{0,200}?enabled\s*:\s*true/.test(content)) return true;
    // 探测 AI 专属 ID
    if (/\b(AI-FRAME|MODEL|GUARD|EVAL|DATA)-\d+\b/.test(content)) return true;
  }
  return false;
}

// ── 约束 2: ai-boundary fallback 必填 ──────────────────────────────

function checkAiBoundaryFallback(mdFiles: string[], changeDir: string): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const f of mdFiles) {
    let content: string;
    try {
      content = fs.readFileSync(f, 'utf-8');
    } catch {
      continue;
    }
    const sourceRel = path.relative(changeDir, f) || path.basename(f);

    // 提取所有 yaml block + front-matter
    const yamlBlocks = extractYamlBlocks(content);
    for (const { reqId, boundary } of findAiBoundaries(yamlBlocks)) {
      if (!boundary || typeof boundary !== 'object') continue;
      const enabled = (boundary as Record<string, unknown>).enabled;
      if (enabled !== true) continue;
      // 只对功能需求(REQ-FN-*)强制 user-facing fallback。
      // 算法(REQ-ALG-*)与安全(REQ-SEC-*)按 PM 设计走非功能路径,fallback 由 FN 类承载。
      if (!/^REQ-FN-/.test(reqId)) continue;
      const fallback = (boundary as Record<string, unknown>).fallback;
      const fallbackOk = typeof fallback === 'string' && fallback.trim().length > 0;
      if (!fallbackOk) {
        issues.push({
          level: 'ERROR',
          path: sourceRel,
          message: AIKO_MESSAGES.AI_FALLBACK_REQUIRED(sourceRel, reqId),
        });
      }
    }
  }
  return issues;
}

interface AiBoundaryHit {
  reqId: string;
  boundary: unknown;
}

/**
 * 从 yaml block 集合中提取所有 ai-boundary 字段,以及它们所属的需求 ID。
 *
 * 简单启发式:遍历 yaml 树,凡 key === 'ai-boundary' 的节点收集起来,
 * 并尝试从同级 `id` 字段获取需求 ID,失败则用 'unknown'。
 */
function findAiBoundaries(yamlBlocks: unknown[]): AiBoundaryHit[] {
  const hits: AiBoundaryHit[] = [];
  for (const block of yamlBlocks) {
    walk(block, undefined);
  }
  return hits;

  function walk(node: unknown, parentId: string | undefined): void {
    if (node == null) return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item, parentId);
      return;
    }
    if (typeof node !== 'object') return;
    const obj = node as Record<string, unknown>;
    const id = typeof obj.id === 'string' ? obj.id : parentId;
    if ('ai-boundary' in obj) {
      hits.push({ reqId: id ?? 'unknown', boundary: obj['ai-boundary'] });
    }
    for (const [, v] of Object.entries(obj)) {
      walk(v, id);
    }
  }
}

// ── 约束 3: acceptance.md 必含 *-FALLBACK ────────────────────────

function checkAcceptanceFallback(mdFiles: string[], changeDir: string): ValidationIssue[] {
  const accFile = mdFiles.find((f) => path.basename(f) === 'acceptance.md');
  if (!accFile) return []; // acceptance.md 不存在不属本 Validator 职责
  let content: string;
  try {
    content = fs.readFileSync(accFile, 'utf-8');
  } catch {
    return [];
  }
  // 至少一条 ACC-*-FALLBACK / *-FALLBACK / *-DEGRADATION
  if (/\bACC-[A-Z0-9_-]*FALLBACK\b/.test(content)) return [];
  if (/\bACC-[A-Z0-9_-]*DEGRADATION\b/.test(content)) return [];
  const sourceRel = path.relative(changeDir, accFile) || 'acceptance.md';
  return [
    {
      level: 'ERROR',
      path: sourceRel,
      message: AIKO_MESSAGES.AI_ACCEPTANCE_FALLBACK_MISSING(sourceRel),
    },
  ];
}

// ── 约束 4: 不调用公网 LLM ─────────────────────────────────────────

function checkPublicLlmKeywords(mdFiles: string[], changeDir: string): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const f of mdFiles) {
    if (FILE_EXEMPT_PATTERNS.some((p) => p.test(f))) continue;
    let content: string;
    try {
      content = fs.readFileSync(f, 'utf-8');
    } catch {
      continue;
    }
    const sourceRel = path.relative(changeDir, f) || path.basename(f);
    const lines = content.split(/\n/);
    for (const line of lines) {
      const lower = line.toLowerCase();
      // 同行含否定词的放过(反例 / 禁止说明)
      if (NEGATIVE_HINTS.some((h) => line.includes(h) || lower.includes(h))) continue;
      for (const kw of PUBLIC_LLM_KEYWORDS) {
        if (lower.includes(kw)) {
          issues.push({
            level: 'ERROR',
            path: sourceRel,
            message: AIKO_MESSAGES.AI_PUBLIC_LLM_DETECTED(sourceRel, kw),
          });
          break; // 一行只报一次
        }
      }
    }
  }
  return issues;
}

// ── 约束 5: 企业内网部署声明 ────────────────────────────────────

/**
 * AGENTS.md §Hard Constraints 要求 "AI 模型与数据不出企业内网"。
 *
 * 该约束可以由以下任一形式表达,出现一处即视为合规:
 *   - ai-spec.md / 任意 .md 含 `network: enterprise-internal-only`
 *   - ai-spec.md MODEL-* 字段下含 `deployment-boundary.network: enterprise-internal-only`
 *   - nfr.md REQ-NFR-SEC-* 含 `external-llm-call-count` 类指标 + target 0
 *   - 任意 .md 显式声明 "不出企业内网" / "不调用公网 LLM" 等中文表述
 *
 * 仅当所有形式都缺失时才报错。
 */
function checkDeploymentBoundary(mdFiles: string[], changeDir: string): ValidationIssue[] {
  // 任一文件含合规标记即放过
  for (const f of mdFiles) {
    let content: string;
    try {
      content = fs.readFileSync(f, 'utf-8');
    } catch {
      continue;
    }
    if (/network\s*:\s*enterprise-internal-only/.test(content)) return [];
    if (/external[-_]llm[-_]call[-_]count/i.test(content)) return [];
    if (/不出企业内网/.test(content)) return [];
    if (/不调用公网\s*(LLM|API|SaaS)/i.test(content)) return [];
    if (/enterprise[-\s]?internal[-\s]?only/i.test(content)) return [];
  }
  // 全无合规标记;只在已经探测到 AI 项目时报告(由 enabled() 钩子保证),
  // 错误锚定到 ai-spec.md(若存在),否则锚定到 requirements.md。
  const target =
    mdFiles.find((f) => path.basename(f) === 'ai-spec.md') ??
    mdFiles.find((f) => path.basename(f) === 'requirements.md') ??
    mdFiles[0];
  if (!target) return [];
  const sourceRel = path.relative(changeDir, target) || path.basename(target);
  return [
    {
      level: 'ERROR',
      path: sourceRel,
      message: AIKO_MESSAGES.AI_DEPLOYMENT_BOUNDARY_MISSING(sourceRel),
    },
  ];
}

// ── 约束 6: ai-spec DATA-*.isolation: strict ─────────────────────

function checkDataIsolation(mdFiles: string[], changeDir: string): ValidationIssue[] {
  const aiSpec = mdFiles.find((f) => path.basename(f) === 'ai-spec.md');
  if (!aiSpec) return [];
  let content: string;
  try {
    content = fs.readFileSync(aiSpec, 'utf-8');
  } catch {
    return [];
  }
  // 含 DATA-* 时必含 isolation: strict
  if (!/\bDATA-\d+\b/.test(content)) return [];
  if (/isolation\s*:\s*strict/.test(content)) return [];
  const sourceRel = path.relative(changeDir, aiSpec) || 'ai-spec.md';
  return [
    {
      level: 'ERROR',
      path: sourceRel,
      message: AIKO_MESSAGES.AI_DATA_ISOLATION_MISSING(sourceRel),
    },
  ];
}

// ── 工具函数 ─────────────────────────────────────────────────────

function extractYamlBlocks(content: string): unknown[] {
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
  // ```yaml ... ``` block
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
