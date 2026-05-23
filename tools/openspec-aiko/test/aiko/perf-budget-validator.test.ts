/**
 * perf-budget Validator 单元测试。
 *
 * 覆盖:
 *   - 5 字段必填(target / unit / measurement / dataset / baseline)
 *   - unit 在 ratio/coverage/count 类指标可省
 *   - target 必须 predicate(拒绝裸数字 / 中文形容词)
 *   - 延迟 metric 命名 + target 方向
 *   - 准确率 metric target 方向
 *   - 项目级硬约束 5 个数字命中(WARNING/INFO 级软提示)
 *   - 仅扫 nfr.md / acceptance.md
 *   - enabled() 钩子: 仅 pd-driven / spec-driven-* 启用
 */
import { describe, it, expect, afterEach } from 'vitest';

import { perfBudgetValidator } from '../../src/aiko/validators/perf-budget.js';
import type { AikoChangeMetadata } from '../../src/aiko/change-metadata.aiko.js';
import { createTestChange, expectError, expectNoError, findIssues, countByLevel } from './helpers.js';
import type { TestChange } from './helpers.js';

const cleanups: TestChange[] = [];

afterEach(async () => {
  while (cleanups.length) {
    const c = cleanups.pop();
    if (c) await c.cleanup();
  }
});

function makeMeta(overrides: Partial<AikoChangeMetadata> = {}): AikoChangeMetadata {
  return {
    schema: 'pd-driven',
    'change-type': 's',
    scale: 'small',
    ...overrides,
  } as AikoChangeMetadata;
}

/** 完整 5 字段的 NFR yaml block */
const FULL_NFR_BLOCK = `\`\`\`yaml
metric: parse_latency_p95_ms
target: "<= 5000"
unit: ms
measurement: benchmark
dataset: nlp-1000-labeled
baseline: 92000
\`\`\``;

describe('perfBudgetValidator', () => {
  it('exposes stable id and chinese description', () => {
    expect(perfBudgetValidator.id).toBe('perf-budget');
    expect(perfBudgetValidator.description).toMatch(/性能/);
  });

  describe('enabled() 钩子', () => {
    it('enabled for pd-driven', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      expect(
        perfBudgetValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta({ schema: 'pd-driven' }),
        })
      ).toBe(true);
    });

    it('enabled for spec-driven-*', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      expect(
        perfBudgetValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta({ schema: 'spec-driven-s' }),
        })
      ).toBe(true);
    });

    it('disabled for arch-driven', async () => {
      const tc = await createTestChange({ schema: 'arch-driven', changeType: 's' });
      cleanups.push(tc);
      expect(
        perfBudgetValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta({ schema: 'arch-driven' }),
        })
      ).toBe(false);
    });

    it('disabled for test-driven', async () => {
      const tc = await createTestChange({ schema: 'test-driven', changeType: 's' });
      cleanups.push(tc);
      expect(
        perfBudgetValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta({ schema: 'test-driven' }),
        })
      ).toBe(false);
    });
  });

  describe('A. 5 字段必填', () => {
    it('passes with all 5 fields', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('nfr.md', FULL_NFR_BLOCK);

      const issues = perfBudgetValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const errs = issues.filter((i) => i.level === 'ERROR');
      expect(errs.length).toBe(0);
    });

    it('reports ERROR when target missing', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'nfr.md',
        `\`\`\`yaml\nmetric: parse_latency_p95_ms\nunit: ms\nmeasurement: benchmark\ndataset: x\nbaseline: 0\n\`\`\``
      );

      const issues = perfBudgetValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const errs = findIssues(issues, '缺字段');
      expect(errs.length).toBeGreaterThan(0);
      expect(errs[0].message).toMatch(/target/);
    });

    it('reports ERROR with all 4 missing fields listed', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'nfr.md',
        `\`\`\`yaml\nmetric: parse_latency_p95_ms\ntarget: "<= 5000"\n\`\`\``
      );

      const issues = perfBudgetValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const errs = findIssues(issues, '缺字段');
      expect(errs.length).toBe(1);
      const msg = errs[0].message;
      expect(msg).toMatch(/unit/);
      expect(msg).toMatch(/measurement/);
      expect(msg).toMatch(/dataset/);
      expect(msg).toMatch(/baseline/);
    });

    it('unit is optional for ratio/coverage/count metrics', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      // intent_accuracy(ratio 类)无 unit 应该合规
      await tc.writeFile(
        'acceptance.md',
        `\`\`\`yaml\nmetric: intent_accuracy\ntarget: ">= 0.90"\nmeasurement: offline-eval\ndataset: nlp-eval-v1\nbaseline: 0\n\`\`\``
      );

      const issues = perfBudgetValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const errs = findIssues(issues, '缺字段');
      expect(errs.length).toBe(0);
    });

    it('unit IS required for latency_ms metric', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      // 故意不写 unit
      await tc.writeFile(
        'nfr.md',
        `\`\`\`yaml\nmetric: parse_latency_p95_ms\ntarget: "<= 5000"\nmeasurement: benchmark\ndataset: nlp-1000\nbaseline: 0\n\`\`\``
      );

      const issues = perfBudgetValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const errs = findIssues(issues, '缺字段');
      expect(errs.length).toBe(1);
      expect(errs[0].message).toMatch(/unit/);
    });
  });

  describe('B. target 必须是 predicate', () => {
    it('reports ERROR for bare numeric target', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'acceptance.md',
        `\`\`\`yaml\nmetric: parse_latency_p95_ms\ntarget: 5000\nunit: ms\nmeasurement: benchmark\ndataset: x\nbaseline: 0\n\`\`\``
      );

      const issues = perfBudgetValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectError(issues, '不是可断言 predicate');
    });

    it('reports ERROR for chinese adjective target', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'acceptance.md',
        `\`\`\`yaml\nmetric: parse_latency_p95_ms\ntarget: 比较快\nunit: ms\nmeasurement: benchmark\ndataset: x\nbaseline: 0\n\`\`\``
      );

      const issues = perfBudgetValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectError(issues, '不是可断言 predicate');
    });

    it.each([
      '<= 5000',
      '>= 0.90',
      '= 0',
      '= 1.0',
      '== 1.0',
      '< 60000',
      '> 0.85',
    ])('accepts predicate "%s"', async (predicate) => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'nfr.md',
        `\`\`\`yaml\nmetric: foo_count\ntarget: "${predicate}"\nmeasurement: x\ndataset: x\nbaseline: 0\n\`\`\``
      );

      const issues = perfBudgetValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const predicateErrs = findIssues(issues, '不是可断言 predicate');
      expect(predicateErrs.length).toBe(0);
    });
  });

  describe('C. 延迟 metric 命名 + target 方向', () => {
    it('latency metric without _ms/_seconds suffix triggers naming error', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'nfr.md',
        `\`\`\`yaml\nmetric: parse_latency\ntarget: "<= 5000"\nunit: ms\nmeasurement: benchmark\ndataset: x\nbaseline: 0\n\`\`\``
      );

      const issues = perfBudgetValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectError(issues, '延迟类 metric');
    });

    it('latency metric with ">=" target triggers direction error', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'nfr.md',
        `\`\`\`yaml\nmetric: parse_latency_p95_ms\ntarget: ">= 5000"\nunit: ms\nmeasurement: benchmark\ndataset: x\nbaseline: 0\n\`\`\``
      );

      const issues = perfBudgetValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectError(issues, '延迟类 metric');
    });

    it('latency metric with proper "_ms" + "<=" passes', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('nfr.md', FULL_NFR_BLOCK);

      const issues = perfBudgetValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const latErrs = findIssues(issues, '延迟类 metric');
      expect(latErrs.length).toBe(0);
    });
  });

  describe('D. 准确率 metric target 方向', () => {
    it('accuracy metric with "<=" target triggers direction error', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'acceptance.md',
        `\`\`\`yaml\nmetric: intent_accuracy\ntarget: "<= 0.90"\nmeasurement: offline-eval\ndataset: x\nbaseline: 0\n\`\`\``
      );

      const issues = perfBudgetValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectError(issues, '准确率类 metric');
    });

    it('accuracy metric with proper ">=" passes', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'acceptance.md',
        `\`\`\`yaml\nmetric: intent_accuracy\ntarget: ">= 0.90"\nmeasurement: offline-eval\ndataset: x\nbaseline: 0\n\`\`\``
      );

      const issues = perfBudgetValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const accErrs = findIssues(issues, '准确率类 metric');
      expect(accErrs.length).toBe(0);
    });

    it('accuracy metric with "= 1.0" passes', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'acceptance.md',
        `\`\`\`yaml\nmetric: fallback_pass_rate\ntarget: "= 1.0"\nmeasurement: chaos-test\ndataset: fallback-suite\nbaseline: 0\n\`\`\``
      );

      const issues = perfBudgetValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const accErrs = findIssues(issues, '准确率类 metric');
      expect(accErrs.length).toBe(0);
    });
  });

  describe('E. 项目级硬约束 5 个数字(按档位 INFO/WARNING)', () => {
    it('xs/s/tech 档位:emits INFO when project budget not covered', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      // 只写一个无关 metric,5 个项目硬约束都不命中
      await tc.writeFile(
        'nfr.md',
        `\`\`\`yaml\nmetric: foo_count\ntarget: "= 0"\nmeasurement: audit\ndataset: x\nbaseline: 0\n\`\`\``
      );

      const issues = perfBudgetValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ 'change-type': 's' }),
      });
      const counts = countByLevel(issues);
      expect(counts.INFO).toBe(5); // s 档:5 个项目硬约束都未命中,INFO 级
      expect(counts.WARNING).toBe(0);
      expect(counts.ERROR).toBe(0);
    });

    it('m 档位:emits WARNING (升级)', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile(
        'nfr.md',
        `\`\`\`yaml\nmetric: foo_count\ntarget: "= 0"\nmeasurement: audit\ndataset: x\nbaseline: 0\n\`\`\``
      );

      const issues = perfBudgetValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ schema: 'pd-driven', 'change-type': 'm' }),
      });
      const counts = countByLevel(issues);
      expect(counts.WARNING).toBe(5); // m 档:升级到 WARNING
      expect(counts.INFO).toBe(0);
      expect(counts.ERROR).toBe(0);
    });

    it('l 档位:emits WARNING', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 'l' });
      cleanups.push(tc);
      await tc.writeFile(
        'nfr.md',
        `\`\`\`yaml\nmetric: foo_count\ntarget: "= 0"\nmeasurement: audit\ndataset: x\nbaseline: 0\n\`\`\``
      );

      const issues = perfBudgetValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ schema: 'pd-driven', 'change-type': 'l' }),
      });
      const counts = countByLevel(issues);
      expect(counts.WARNING).toBe(5);
    });

    it('does not emit anything when nfr/acceptance both absent', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      // 没有 nfr.md / acceptance.md → 不报项目硬约束
      await tc.writeFile('requirements.md', '# req\n');

      const issues = perfBudgetValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const counts = countByLevel(issues);
      expect(counts.INFO).toBe(0);
      expect(counts.WARNING).toBe(0);
      expect(counts.ERROR).toBe(0);
    });

    it('reduces project-budget reports when one budget is hit', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      // 命中 "指令解析延迟" 硬约束(parse_latency_p95_ms <= 5000)
      await tc.writeFile('nfr.md', FULL_NFR_BLOCK);

      const issues = perfBudgetValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const infoMsgs = issues.filter((i) => i.level === 'INFO').map((i) => i.message);
      // 应少了"指令解析延迟"那条
      expect(infoMsgs.some((m) => m.includes('指令解析延迟'))).toBe(false);
      // 但仍应提示其他 4 条
      expect(infoMsgs.length).toBe(4);
    });
  });

  describe('扫描范围', () => {
    it('does NOT scan files other than nfr.md / acceptance.md', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      // 一个非目标文件,即便有错误也不该被抓
      await tc.writeFile(
        'requirements.md',
        `\`\`\`yaml\nmetric: parse_latency_p95_ms\ntarget: 5000\n\`\`\``
      );

      const issues = perfBudgetValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      // 不应有 perf 类 ERROR
      const errs = issues.filter((i) => i.level === 'ERROR');
      expect(errs.length).toBe(0);
    });

    it('scans both nfr.md and acceptance.md', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'nfr.md',
        `\`\`\`yaml\nmetric: parse_latency_p95_ms\ntarget: 5000\nunit: ms\nmeasurement: x\ndataset: x\nbaseline: 0\n\`\`\``
      );
      await tc.writeFile(
        'acceptance.md',
        `\`\`\`yaml\nmetric: intent_accuracy\ntarget: 比较准\nmeasurement: x\ndataset: x\nbaseline: 0\n\`\`\``
      );

      const issues = perfBudgetValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      // 两个文件都应有 predicate 错误
      const errs = findIssues(issues, '不是可断言 predicate');
      expect(errs.length).toBe(2);
      expect(errs.some((e) => e.path === 'nfr.md')).toBe(true);
      expect(errs.some((e) => e.path === 'acceptance.md')).toBe(true);
    });
  });
});
