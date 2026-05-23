/**
 * Performance Budget Validator: 校验 AGENTS.md §0 §Hard Constraints 中的
 * 性能 / 准确率预算字段规范。
 *
 * @compat OpenSpec 1.3.x
 *
 * 校验范围(共 4 类 + 1 项目级软提示):
 *
 *   A. **5 字段必填**(ERROR)
 *      nfr.md / acceptance.md 任一 yaml block 含 `metric:` 必同时含
 *      `target / measurement / dataset / baseline`(unit 对 ratio 可省)。
 *
 *   B. **target 必须是 predicate**(ERROR)
 *      target 必须形如 "<= N" / ">= 0.NN" / "= 0" / "= 1.0",
 *      不接受形容词("快"/"准") 或裸数字。
 *
 *   C. **延迟 metric 命名 + target 方向**(ERROR)
 *      含 latency/duration/elapsed 关键字的 metric → 命名应含 _ms 或 _seconds,
 *      target 必须 "<= N"(不能 ">=")。
 *
 *   D. **准确率 metric target 方向**(ERROR)
 *      accuracy/satisfaction/recall/precision 类 metric → target 必须 ">=" 或 "= 1.0"。
 *
 *   E. **项目级硬约束 5 个数字**(WARNING,软提示)
 *      AGENTS.md §0 列举了 5 个项目级数字,出现一处提醒一次,缺失给 INFO 提示。
 *
 * 适用范围:
 *   - 仅扫 nfr.md / acceptance.md(其他文件可能含示例数据,不处理)
 *   - 跳过 yaml 中明显是 example/sample 字段的 block
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { parse as parseYaml } from 'yaml';

import type { ValidationIssue } from '../../core/validation/types.js';
import { isArtifactSourceFile, resolveNamedArtifactFile, resolvePdArtifactFile } from '../artifact-sources.js';
import { isDevSchema, isPdSchema } from '../index.js';
import { AIKO_MESSAGES } from '../messages.js';
import type { AikoValidator, ValidatorContext } from '../validator-types.js';

// ── 配置 ──────────────────────────────────────────────────────────

/** 仅扫描 nfr / acceptance 制品（.mdx 或 legacy .md） */
const TARGET_ARTIFACTS = ['nfr', 'acceptance'] as const;

/** ratio / count 类指标可不写 unit */
const RATIO_KEYWORDS = ['rate', 'ratio', 'coverage', 'accuracy', 'precision', 'recall', 'count'];

/** 延迟类 metric 关键词 */
const LATENCY_KEYWORDS = ['latency', 'duration', 'elapsed', 'response_time'];

/** 准确率 / 满意率类 metric 关键词 */
const ACCURACY_KEYWORDS = ['accuracy', 'satisfaction', 'recall', 'precision', 'pass_rate', 'success_rate'];

/** 项目级硬约束 5 个数字(AGENTS.md §0) */
interface ProjectBudget {
  name: string;
  expected: string;
  /** 命中规则: target 形如 "<= N" 且 N <= maxValue,或 ">= V" 且 V >= minValue */
  matcher: (metricName: string, target: string) => boolean;
}

const PROJECT_BUDGETS: ProjectBudget[] = [
  {
    name: '指令解析延迟',
    expected: 'P95 ≤ 5s',
    matcher: (m, t) =>
      /parse|command|nlp|intent/.test(m.toLowerCase()) &&
      /latency|duration|response/.test(m.toLowerCase()) &&
      isLeqWithBudget(t, 5000, ['ms']),
  },
  {
    name: '工位查询/匹配延迟',
    expected: 'P95 ≤ 3s',
    matcher: (m, t) =>
      /(seat|workstation|space|desk)/.test(m.toLowerCase()) &&
      /(latency|load|response|match)/.test(m.toLowerCase()) &&
      isLeqWithBudget(t, 3000, ['ms']),
  },
  {
    name: '统计汇总耗时',
    expected: '< 1 min (60000 ms)',
    matcher: (m, t) =>
      /(stat|aggregate|report|summary)/.test(m.toLowerCase()) &&
      /(latency|duration)/.test(m.toLowerCase()) &&
      isLeqWithBudget(t, 60000, ['ms']),
  },
  {
    name: '意图识别准确率',
    expected: '>= 0.90',
    matcher: (m, t) =>
      /(intent|nlp).*?(accuracy|recall|precision)|.*?intent_accuracy/.test(m.toLowerCase()) &&
      isGeqWithBudget(t, 0.9),
  },
  {
    name: '推荐准确率',
    expected: '>= 0.95',
    matcher: (m, t) =>
      /(recommend|reco).*?(accuracy|satisfaction|hit_rate)/.test(m.toLowerCase()) &&
      isGeqWithBudget(t, 0.95),
  },
];

// ── Validator 入口 ────────────────────────────────────────────────

export const perfBudgetValidator: AikoValidator = {
  id: 'perf-budget',
  description:
    '校验 nfr.md / acceptance.md 性能字段:5 字段必填、target 是可断言 predicate、延迟与准确率 metric 命名/方向规范。',
  enabled(ctx: ValidatorContext): boolean {
    // 仅扫 PD 类 change(含 nfr.md / acceptance.md)与开发层(可能含 acceptance 引用)
    const schema = ctx.metadata.schema;
    return isPdSchema(schema) || isDevSchema(schema);
  },
  run({ changeDir, metadata }: ValidatorContext): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    const seenBudgets = new Set<string>();

    for (const artifactId of TARGET_ARTIFACTS) {
      const resolved =
        isPdSchema(metadata.schema)
          ? resolvePdArtifactFile(changeDir, artifactId)
          : resolveNamedArtifactFile(changeDir, artifactId);
      if (!resolved) continue;
      const fullPath = resolved.absPath;
      let content: string;
      try {
        content = fs.readFileSync(fullPath, 'utf-8');
      } catch {
        continue;
      }
      const sourceRel = resolved.relPath;

      const yamlBlocks = extractYamlBlocks(content);
      for (const block of yamlBlocks) {
        const metrics = collectMetricEntries(block);
        for (const m of metrics) {
          // A. 5 字段必填
          const missing = checkRequiredFields(m);
          if (missing.length > 0) {
            issues.push({
              level: 'ERROR',
              path: sourceRel,
              message: AIKO_MESSAGES.PERF_FIVE_FIELDS_INCOMPLETE(sourceRel, m.metric, missing),
            });
          }

          // B. target 必须是 predicate
          if (m.target !== undefined && !isPredicate(m.target)) {
            issues.push({
              level: 'ERROR',
              path: sourceRel,
              message: AIKO_MESSAGES.PERF_TARGET_INVALID(sourceRel, m.metric, m.target),
            });
            continue; // 后续命名/方向校验依赖合法 target,跳过本条
          }

          // C. 延迟类 metric
          if (isLatencyMetric(m.metric)) {
            if (!hasTimeUnitSuffix(m.metric) || !isLeqPredicate(m.target ?? '')) {
              issues.push({
                level: 'ERROR',
                path: sourceRel,
                message: AIKO_MESSAGES.PERF_LATENCY_NAMING(sourceRel, m.metric),
              });
            }
          }

          // D. 准确率类 metric
          if (isAccuracyMetric(m.metric)) {
            if (!isGeqOrEqPredicate(m.target ?? '')) {
              issues.push({
                level: 'ERROR',
                path: sourceRel,
                message: AIKO_MESSAGES.PERF_ACCURACY_NAMING(sourceRel, m.metric),
              });
            }
          }

          // E. 项目级硬约束记账
          for (const budget of PROJECT_BUDGETS) {
            try {
              if (budget.matcher(m.metric, m.target ?? '')) {
                seenBudgets.add(budget.name);
              }
            } catch {
              // matcher 异常不影响其他校验
            }
          }
        }
      }
    }

    // E (软提示): 项目级硬约束未命中
    // 严重度按 change-type 升级:
    //   xs/s/tech → INFO(小档位不强制覆盖项目级 5 数字,只提示)
    //   m / l     → WARNING(中大档位需要明确覆盖项目级硬约束,人工 review 必看)
    // 只在该 change 含 AI 能力 / 性能相关文件时才提示(避免对小 change 噪声过多)
    const hasPerfFile =
      metadata.schema === 'pd-driven'
        ? TARGET_ARTIFACTS.some((id) => resolvePdArtifactFile(changeDir, id) !== null)
        : TARGET_ARTIFACTS.some((id) => resolveNamedArtifactFile(changeDir, id) !== null);
    if (hasPerfFile) {
      const ct = metadata['change-type'];
      const projectBudgetLevel: 'INFO' | 'WARNING' = ct === 'm' || ct === 'l' ? 'WARNING' : 'INFO';
      const nfrRel = resolvePdArtifactFile(changeDir, 'nfr')?.relPath ?? 'nfr.mdx';
      for (const budget of PROJECT_BUDGETS) {
        if (!seenBudgets.has(budget.name)) {
          issues.push({
            level: projectBudgetLevel,
            path: nfrRel,
            message: AIKO_MESSAGES.PERF_PROJECT_BUDGET_MISSING(budget.name, budget.expected),
          });
        }
      }
    }

    return issues;
  },
};

// ── metric 条目收集 ───────────────────────────────────────────────

interface MetricEntry {
  metric: string;
  target?: string;
  unit?: string;
  measurement?: string;
  dataset?: string;
  baseline?: string;
}

function collectMetricEntries(block: unknown): MetricEntry[] {
  const out: MetricEntry[] = [];
  walk(block);
  return out;

  function walk(node: unknown): void {
    if (node == null) return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    if (typeof node !== 'object') return;
    const obj = node as Record<string, unknown>;
    if (typeof obj.metric === 'string' && obj.metric.length > 0) {
      out.push({
        metric: obj.metric,
        target: stringOrUndefined(obj.target),
        unit: stringOrUndefined(obj.unit),
        measurement: stringOrUndefined(obj.measurement),
        dataset: stringOrUndefined(obj.dataset),
        baseline: stringOrUndefined(obj.baseline),
      });
    }
    for (const v of Object.values(obj)) walk(v);
  }
}

function stringOrUndefined(v: unknown): string | undefined {
  if (v == null) return undefined;
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return undefined;
}

// ── 校验规则 ──────────────────────────────────────────────────────

function checkRequiredFields(m: MetricEntry): string[] {
  const missing: string[] = [];
  if (m.target == null || String(m.target).trim().length === 0) missing.push('target');
  // unit: ratio / count 类 metric 可不写
  if ((m.unit == null || String(m.unit).trim().length === 0) && !isUnitlessMetric(m.metric)) {
    missing.push('unit');
  }
  if (m.measurement == null || String(m.measurement).trim().length === 0) missing.push('measurement');
  if (m.dataset == null || String(m.dataset).trim().length === 0) missing.push('dataset');
  if (m.baseline == null || String(m.baseline).trim().length === 0) missing.push('baseline');
  return missing;
}

function isUnitlessMetric(name: string): boolean {
  const lower = name.toLowerCase();
  return RATIO_KEYWORDS.some((k) => lower.includes(k));
}

/** target 必须形如 "<= N" / ">= 0.NN" / "= 0" / "= 1.0" / "Chrome >= 90, Edge >= 90" 等 */
function isPredicate(target: string): boolean {
  const t = target.trim();
  if (t.length === 0) return false;
  // 含至少一个比较运算符
  if (!/(>=|<=|>|<|==|=)/.test(t)) return false;
  // 排除明显的形容词
  if (/[\u4e00-\u9fa5]+(快|准|高|低|多|少|好|强)/.test(t)) return false;
  return true;
}

function isLatencyMetric(name: string): boolean {
  const lower = name.toLowerCase();
  return LATENCY_KEYWORDS.some((k) => lower.includes(k));
}

function isAccuracyMetric(name: string): boolean {
  const lower = name.toLowerCase();
  return ACCURACY_KEYWORDS.some((k) => lower.includes(k));
}

function hasTimeUnitSuffix(name: string): boolean {
  const lower = name.toLowerCase();
  return /_ms\b|_seconds?\b|_us\b|_ns\b/.test(lower);
}

function isLeqPredicate(target: string): boolean {
  return /^\s*<=?\s*\d/.test(target.trim());
}

function isGeqOrEqPredicate(target: string): boolean {
  const t = target.trim();
  return /^\s*>=?\s*[\d.]/.test(t) || /^\s*==?\s*1(\.0+)?$/.test(t);
}

/**
 * 判断 target 是否是 "<= N" 形式且 N <= budget(可选 unit 后缀)。
 * 用于项目级硬约束匹配。
 */
function isLeqWithBudget(target: string, budgetMs: number, _units: string[]): boolean {
  const m = /^\s*<=?\s*(\d+(?:\.\d+)?)/.exec(target);
  if (!m) return false;
  const n = parseFloat(m[1]);
  return n <= budgetMs;
}

function isGeqWithBudget(target: string, minValue: number): boolean {
  const m = /^\s*>=?\s*(\d+(?:\.\d+)?)/.exec(target);
  if (!m) return false;
  return parseFloat(m[1]) >= minValue;
}

// ── 工具 ──────────────────────────────────────────────────────────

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
