/**
 * nfr-acceptance-coverage Validator 单元测试。
 *
 * 覆盖:
 *   - enabled() 钩子:仅 pd-driven 启用
 *   - A. 每个 NFR 必有 acceptance 关联(WARNING)
 *   - B. NFR 引用的 ACC 必须存在(ERROR)
 *   - C. 每个 ACC 必有 requirements 关联(WARNING)
 *   - 边界:nfr.md / acceptance.md 缺失场景
 *   - 多 NFR / 多 ACC 复合
 */
import { describe, it, expect, afterEach } from 'vitest';

import { nfrAcceptanceCoverageValidator } from '../../src/aiko/validators/nfr-acceptance-coverage.js';
import type { AikoChangeMetadata } from '../../src/aiko/change-metadata.aiko.js';
import { createTestChange, findIssues, countByLevel } from './helpers.js';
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
    'change-type': 'm',
    scale: 'medium',
    ...overrides,
  } as AikoChangeMetadata;
}

const NFR_WITH_ACC = `\`\`\`yaml
id: REQ-NFR-PERF-001
metric: parse_latency_p95_ms
target: "<= 5000"
unit: ms
measurement: benchmark
dataset: nlp-1000
baseline: 0
acceptance:
  - ACC-NLP-LATENCY
\`\`\``;

const NFR_NO_ACC = `\`\`\`yaml
id: REQ-NFR-PERF-002
metric: speech_to_text_latency_p95_ms
target: "<= 3000"
unit: ms
measurement: benchmark
dataset: nlp-speech
baseline: 0
\`\`\``;

const ACC_WITH_REQ = `\`\`\`yaml
id: ACC-NLP-LATENCY
type: performance
expr: parse_latency_p95_ms <= 5000
metric: parse_latency_p95_ms
target: "<= 5000"
requirements:
  - REQ-NFR-PERF-001
  - REQ-FN-NLP-001
\`\`\``;

const ACC_NO_REQ = `\`\`\`yaml
id: ACC-OBS-TRACE
type: observability
expr: trace_id_coverage == 1.0
\`\`\``;

describe('nfrAcceptanceCoverageValidator', () => {
  it('exposes stable id and chinese description', () => {
    expect(nfrAcceptanceCoverageValidator.id).toBe('nfr-acceptance-coverage');
    expect(nfrAcceptanceCoverageValidator.description).toMatch(/互覆盖|NFR/);
  });

  describe('enabled() 钩子', () => {
    it('enabled for pd-driven', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 'm' });
      cleanups.push(tc);
      expect(
        nfrAcceptanceCoverageValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta(),
        })
      ).toBe(true);
    });

    it('disabled for arch-driven', async () => {
      const tc = await createTestChange({ schema: 'arch-driven', changeType: 'm' });
      cleanups.push(tc);
      expect(
        nfrAcceptanceCoverageValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta({ schema: 'arch-driven' }),
        })
      ).toBe(false);
    });

    it('disabled for spec-driven-m', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-m', changeType: 'm' });
      cleanups.push(tc);
      expect(
        nfrAcceptanceCoverageValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta({ schema: 'spec-driven-m' }),
        })
      ).toBe(false);
    });

    it('disabled for test-driven', async () => {
      const tc = await createTestChange({ schema: 'test-driven', changeType: 'm' });
      cleanups.push(tc);
      expect(
        nfrAcceptanceCoverageValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta({ schema: 'test-driven' }),
        })
      ).toBe(false);
    });
  });

  describe('A. NFR 必有 acceptance 关联', () => {
    it('passes when NFR has acceptance link and ACC exists', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile('nfr.md', NFR_WITH_ACC);
      await tc.writeFile('acceptance.md', ACC_WITH_REQ);

      const issues = nfrAcceptanceCoverageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expect(countByLevel(issues).ERROR).toBe(0);
      expect(countByLevel(issues).WARNING).toBe(0);
    });

    it('reports WARNING when NFR has no acceptance field', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile('nfr.md', NFR_NO_ACC);
      await tc.writeFile('acceptance.md', ACC_WITH_REQ);

      const issues = nfrAcceptanceCoverageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const warns = findIssues(issues, '缺非空 acceptance');
      expect(warns.length).toBe(1);
      expect(warns[0].level).toBe('WARNING');
      expect(warns[0].message).toMatch(/REQ-NFR-PERF-002/);
    });

    it('reports WARNING for each NFR independently', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 'm' });
      cleanups.push(tc);
      // 两个 NFR,一个有 ACC,一个无
      await tc.writeFile('nfr.md', `${NFR_WITH_ACC}\n\n${NFR_NO_ACC}`);
      await tc.writeFile('acceptance.md', ACC_WITH_REQ);

      const issues = nfrAcceptanceCoverageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const warns = findIssues(issues, '缺非空 acceptance');
      expect(warns.length).toBe(1);
      expect(warns[0].message).toMatch(/REQ-NFR-PERF-002/);
    });
  });

  describe('B. NFR 引用 ACC 必须存在', () => {
    it('reports ERROR when NFR refs an ACC not in acceptance.md', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 'm' });
      cleanups.push(tc);
      // NFR 引 ACC-MISSING-001,不存在
      await tc.writeFile(
        'nfr.md',
        `\`\`\`yaml
id: REQ-NFR-PERF-003
metric: foo_ms
target: "<= 100"
acceptance:
  - ACC-MISSING-001
\`\`\``
      );
      await tc.writeFile('acceptance.md', ACC_WITH_REQ);

      const issues = nfrAcceptanceCoverageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const errs = findIssues(issues, 'ACC-MISSING-001');
      expect(errs.length).toBe(1);
      expect(errs[0].level).toBe('ERROR');
    });

    it('passes when all referenced ACCs exist', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile('nfr.md', NFR_WITH_ACC);
      await tc.writeFile('acceptance.md', ACC_WITH_REQ);

      const issues = nfrAcceptanceCoverageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expect(countByLevel(issues).ERROR).toBe(0);
    });

    it('skips ACC-existence check when acceptance.md is missing', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 'm' });
      cleanups.push(tc);
      // 仅 nfr.md,没 acceptance.md
      await tc.writeFile('nfr.md', NFR_WITH_ACC);

      const issues = nfrAcceptanceCoverageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      // 没 ACC 存在性 ERROR(matrix Validator 会报缺件)
      expect(countByLevel(issues).ERROR).toBe(0);
    });

    it('reports all missing ACC ids in one message', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile(
        'nfr.md',
        `\`\`\`yaml
id: REQ-NFR-PERF-004
metric: foo_ms
target: "<= 100"
acceptance:
  - ACC-MISSING-A
  - ACC-NLP-LATENCY
  - ACC-MISSING-B
\`\`\``
      );
      await tc.writeFile('acceptance.md', ACC_WITH_REQ); // 仅含 ACC-NLP-LATENCY

      const issues = nfrAcceptanceCoverageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const errs = findIssues(issues, '未定义');
      expect(errs.length).toBe(1);
      expect(errs[0].message).toMatch(/ACC-MISSING-A/);
      expect(errs[0].message).toMatch(/ACC-MISSING-B/);
      expect(errs[0].message).not.toMatch(/ACC-NLP-LATENCY/);
    });
  });

  describe('C. ACC 必有 requirements 关联', () => {
    it('reports WARNING when ACC has no requirements field', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile('nfr.md', NFR_WITH_ACC);
      await tc.writeFile('acceptance.md', `${ACC_WITH_REQ}\n\n${ACC_NO_REQ}`);

      const issues = nfrAcceptanceCoverageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const warns = findIssues(issues, '缺非空 requirements');
      expect(warns.length).toBe(1);
      expect(warns[0].level).toBe('WARNING');
      expect(warns[0].message).toMatch(/ACC-OBS-TRACE/);
    });

    it('passes when all ACC have requirements', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile('nfr.md', NFR_WITH_ACC);
      await tc.writeFile('acceptance.md', ACC_WITH_REQ);

      const issues = nfrAcceptanceCoverageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expect(countByLevel(issues).WARNING).toBe(0);
    });

    it('accepts trace.requirement path-anchor form', async () => {
      // 现实样板里常见:trace.requirement: [openspec/changes/.../requirements.mdx#REQ-FN-NLP-010]
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile('nfr.md', NFR_WITH_ACC);
      await tc.writeFile(
        'acceptance.md',
        `\`\`\`yaml
id: ACC-NLP-LATENCY
type: performance
trace:
  requirement:
    - openspec/changes/sibling/requirements.mdx#REQ-FN-NLP-010
    - openspec/changes/sibling/nfr.mdx#REQ-NFR-PERF-001
\`\`\``
      );

      const issues = nfrAcceptanceCoverageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      // ACC 有 requirement 链接(锚点形式) → 不报 WARNING
      expect(countByLevel(issues).WARNING).toBe(0);
    });
  });

  describe('边界', () => {
    it('passes when both nfr.md and acceptance.md absent', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile('vision.md', '# vision\n');

      const issues = nfrAcceptanceCoverageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expect(issues.length).toBe(0);
    });

    it('handles nfr.md with no NFR-id yaml block', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 'm' });
      cleanups.push(tc);
      // 只有 front-matter 没 yaml block
      await tc.writeFile('nfr.md', '---\nid: nlp-pd\n---\n# nfr\n');

      const issues = nfrAcceptanceCoverageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expect(issues.length).toBe(0);
    });
  });
});
