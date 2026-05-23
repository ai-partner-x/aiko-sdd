/**
 * dev-coverage Validator 单元测试。
 *
 * 覆盖:
 *   - enabled() 钩子:仅 spec-driven-* 启用,aiko.pd-package=none 时关闭
 *   - PD 包不存在 → INFO,不阻塞
 *   - PD REQ-FN-* 覆盖检查(specs/ trace.upstream)
 *   - PD ACC-* 覆盖检查(tasks/specs/proposal)
 *   - AI fallback 守门(WARNING)
 *   - 边界:PD 包空 / 开发包空 / 多 REQ 多 ACC 组合
 */
import { describe, it, expect, afterEach } from 'vitest';
import { promises as fs } from 'node:fs';
import path from 'node:path';

import { devCoverageValidator } from '../../src/aiko/validators/dev-coverage.js';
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

function makeMeta(overrides: Partial<AikoChangeMetadata> & Record<string, unknown> = {}): AikoChangeMetadata {
  return {
    schema: 'spec-driven-s',
    'change-type': 's',
    scale: 'small',
    ...overrides,
  } as AikoChangeMetadata;
}

/** 在 projectRoot/openspec/changes/<name>-pd 下建一个 PD 包 */
async function createPmPackage(
  projectRoot: string,
  featureName: string,
  reqs: Array<{ id: string; fallback?: string }>,
  accs: string[]
): Promise<string> {
  const pdDir = path.join(projectRoot, 'openspec', 'changes', `${featureName}-pd`);
  await fs.mkdir(pdDir, { recursive: true });

  // requirements.md
  const reqYaml = reqs
    .map((r) => {
      const aiBlock = r.fallback
        ? `\nai-boundary:\n  enabled: true\n  fallback: ${r.fallback}`
        : '';
      return `\`\`\`yaml\nid: ${r.id}\ncategory: functional${aiBlock}\n\`\`\``;
    })
    .join('\n\n');
  await fs.writeFile(
    path.join(pdDir, 'requirements.md'),
    `# req\n\n${reqYaml}\n`,
    'utf-8'
  );

  // acceptance.md
  if (accs.length > 0) {
    const accYaml = accs
      .map((id) => `\`\`\`yaml\nid: ${id}\ntype: functional\n\`\`\``)
      .join('\n\n');
    await fs.writeFile(
      path.join(pdDir, 'acceptance.md'),
      `# acc\n\n${accYaml}\n`,
      'utf-8'
    );
  }
  return pdDir;
}

describe('devCoverageValidator', () => {
  it('exposes stable id and chinese description', () => {
    expect(devCoverageValidator.id).toBe('dev-coverage');
    expect(devCoverageValidator.description).toMatch(/PD|REQ-FN|覆盖/);
  });

  describe('enabled() 钩子', () => {
    it('enabled for spec-driven-s', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      expect(
        devCoverageValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta(),
        })
      ).toBe(true);
    });

    it('disabled for pd-driven', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      expect(
        devCoverageValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta({ schema: 'pd-driven' }),
        })
      ).toBe(false);
    });

    it('disabled for arch-driven', async () => {
      const tc = await createTestChange({ schema: 'arch-driven', changeType: 'm' });
      cleanups.push(tc);
      expect(
        devCoverageValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta({ schema: 'arch-driven' }),
        })
      ).toBe(false);
    });

    it('disabled when aiko.pd-package=none(独立工程改动)', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-tech', changeType: 'tech' });
      cleanups.push(tc);
      expect(
        devCoverageValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta({
            schema: 'spec-driven-tech',
            aiko: { 'pd-package': 'none' },
          } as Record<string, unknown>),
        })
      ).toBe(false);
    });
  });

  describe('PD 包不存在', () => {
    it('emits INFO when PD package missing', async () => {
      const tc = await createTestChange({
        schema: 'spec-driven-s',
        changeType: 's',
        changeName: 'orphan-feature',
      });
      cleanups.push(tc);

      const issues = devCoverageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const counts = countByLevel(issues);
      expect(counts.INFO).toBe(1);
      expect(counts.ERROR).toBe(0);
      expect(issues[0].message).toMatch(/orphan-feature-pd/);
    });
  });

  describe('A. PD REQ-FN-* 覆盖', () => {
    it('passes when dev specs reference all PD REQ-FN-* IDs', async () => {
      const featureName = 'feature-a';
      const tc = await createTestChange({
        schema: 'spec-driven-s',
        changeType: 's',
        changeName: featureName,
      });
      cleanups.push(tc);
      await createPmPackage(tc.projectRoot, featureName, [{ id: 'REQ-FN-NLP-001' }], []);

      // 开发包 specs 引 REQ-FN-NLP-001
      await tc.writeFile(
        'specs/cap/spec.md',
        '## ADDED Requirements\n\n<!-- trace: REQ-FN-NLP-001 -->\n\n### Requirement: x\n\n#### Scenario: y\n- given\n- when\n- then\n'
      );

      const issues = devCoverageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expect(countByLevel(issues).ERROR).toBe(0);
    });

    it('reports ERROR when REQ-FN-* not referenced in dev specs', async () => {
      const featureName = 'feature-b';
      const tc = await createTestChange({
        schema: 'spec-driven-s',
        changeType: 's',
        changeName: featureName,
      });
      cleanups.push(tc);
      await createPmPackage(
        tc.projectRoot,
        featureName,
        [{ id: 'REQ-FN-NLP-001' }, { id: 'REQ-FN-NLP-002' }],
        []
      );
      // 开发 specs 仅引 001,漏 002
      await tc.writeFile(
        'specs/cap/spec.md',
        '## ADDED Requirements\n\n<!-- trace: REQ-FN-NLP-001 -->\n\n### Requirement: a\n\n#### Scenario: x\n- g\n- w\n- t\n'
      );

      const issues = devCoverageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const errs = findIssues(issues, 'REQ-FN-NLP-002');
      expect(errs.length).toBe(1);
      expect(errs[0].level).toBe('ERROR');
    });

    it('reports ERROR for each missing REQ', async () => {
      const featureName = 'feature-c';
      const tc = await createTestChange({
        schema: 'spec-driven-s',
        changeType: 's',
        changeName: featureName,
      });
      cleanups.push(tc);
      await createPmPackage(
        tc.projectRoot,
        featureName,
        [
          { id: 'REQ-FN-A-001' },
          { id: 'REQ-FN-A-002' },
          { id: 'REQ-FN-A-003' },
        ],
        []
      );
      // 开发 specs 一个都没引
      await tc.writeFile('specs/cap/spec.md', '# empty\n');

      const issues = devCoverageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const errs = issues.filter((i) => i.level === 'ERROR');
      expect(errs.length).toBe(3);
    });

    it('does not flag non-FN REQs(如 REQ-NFR-* / REQ-ALG-*),只看 REQ-FN-*', async () => {
      const featureName = 'feature-d';
      const tc = await createTestChange({
        schema: 'spec-driven-s',
        changeType: 's',
        changeName: featureName,
      });
      cleanups.push(tc);
      // PD 包只放一个 REQ-NFR-*(不是 REQ-FN-*)
      const pdDir = path.join(tc.projectRoot, 'openspec', 'changes', `${featureName}-pd`);
      await fs.mkdir(pdDir, { recursive: true });
      await fs.writeFile(
        path.join(pdDir, 'requirements.md'),
        '```yaml\nid: REQ-NFR-PERF-001\n```\n',
        'utf-8'
      );

      // 开发包没引 REQ-NFR-PERF-001 也不应报 ERROR(REQ-NFR-* 不是 dev-coverage 职责)
      await tc.writeFile('specs/cap/spec.md', '# empty\n');

      const issues = devCoverageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const errs = findIssues(issues, 'REQ-NFR-PERF-001');
      expect(errs.length).toBe(0);
    });
  });

  describe('B. PD ACC-* 覆盖', () => {
    it('passes when dev tasks reference all ACC IDs', async () => {
      const featureName = 'feature-e';
      const tc = await createTestChange({
        schema: 'spec-driven-s',
        changeType: 's',
        changeName: featureName,
      });
      cleanups.push(tc);
      await createPmPackage(
        tc.projectRoot,
        featureName,
        [{ id: 'REQ-FN-X-001' }],
        ['ACC-X-A', 'ACC-X-B']
      );
      await tc.writeFile(
        'specs/cap/spec.md',
        '## ADDED Requirements\n\n<!-- REQ-FN-X-001 -->\n\n### Requirement: x\n\n#### Scenario: y\n- g\n- w\n- t\n'
      );
      await tc.writeFile(
        'tasks.md',
        '## 1.\n- [ ] 1.1 跑 ACC-X-A 验证\n- [ ] 1.2 跑 ACC-X-B 验证\n'
      );

      const issues = devCoverageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expect(countByLevel(issues).ERROR).toBe(0);
    });

    it('reports ERROR for each ACC not referenced anywhere in dev', async () => {
      const featureName = 'feature-f';
      const tc = await createTestChange({
        schema: 'spec-driven-s',
        changeType: 's',
        changeName: featureName,
      });
      cleanups.push(tc);
      await createPmPackage(
        tc.projectRoot,
        featureName,
        [{ id: 'REQ-FN-X-001' }],
        ['ACC-X-A', 'ACC-X-B', 'ACC-X-C']
      );
      await tc.writeFile(
        'specs/cap/spec.md',
        '## ADDED Requirements\n\n<!-- REQ-FN-X-001 -->\n\n### Requirement: x\n\n#### Scenario: y\n- g\n- w\n- t\n'
      );
      await tc.writeFile('tasks.md', '## 1.\n- [ ] 1.1 跑 ACC-X-A 验证\n');
      // 漏 ACC-X-B 与 ACC-X-C

      const issues = devCoverageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const errs = issues.filter(
        (i) =>
          i.level === 'ERROR' &&
          (i.message.includes('ACC-X-B') || i.message.includes('ACC-X-C'))
      );
      expect(errs.length).toBe(2);
    });

    it('accepts ACC mention in proposal.md or specs(不限于 tasks)', async () => {
      const featureName = 'feature-g';
      const tc = await createTestChange({
        schema: 'spec-driven-s',
        changeType: 's',
        changeName: featureName,
      });
      cleanups.push(tc);
      await createPmPackage(
        tc.projectRoot,
        featureName,
        [{ id: 'REQ-FN-X-001' }],
        ['ACC-X-IN-PROPOSAL', 'ACC-X-IN-SPEC']
      );
      await tc.writeFile(
        'specs/cap/spec.md',
        '## ADDED Requirements\n\n<!-- REQ-FN-X-001 / ACC-X-IN-SPEC -->\n\n### Requirement: x\n\n#### Scenario: y\n- g\n- w\n- t\n'
      );
      await tc.writeFile('proposal.md', '## why\n本次实现 ACC-X-IN-PROPOSAL 验收\n');
      await tc.writeFile('tasks.md', '## 1.\n- [ ] 1.1 任务\n');
      // tasks.md 里没引,但 proposal 与 spec 各有一个 → 应通过

      const issues = devCoverageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expect(countByLevel(issues).ERROR).toBe(0);
    });
  });

  describe('C. AI fallback 守门(WARNING)', () => {
    it('emits WARNING when PD REQ has fallback but dev has no fallback token', async () => {
      const featureName = 'feature-h';
      const tc = await createTestChange({
        schema: 'spec-driven-s',
        changeType: 's',
        changeName: featureName,
      });
      cleanups.push(tc);
      await createPmPackage(
        tc.projectRoot,
        featureName,
        [{ id: 'REQ-FN-AI-001', fallback: '切换到表单' }],
        []
      );
      await tc.writeFile(
        'specs/cap/spec.md',
        '## ADDED Requirements\n\n<!-- REQ-FN-AI-001 -->\n\n### Requirement: x\n\n#### Scenario: y\n- g\n- w\n- t\n'
      );
      // 没出现 fallback / 降级 / 兜底任何关键词

      const issues = devCoverageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const warns = issues.filter((i) => i.level === 'WARNING');
      expect(warns.length).toBeGreaterThanOrEqual(1);
      expect(warns[0].message).toMatch(/fallback/);
    });

    it('passes when dev has fallback token in spec', async () => {
      const featureName = 'feature-i';
      const tc = await createTestChange({
        schema: 'spec-driven-s',
        changeType: 's',
        changeName: featureName,
      });
      cleanups.push(tc);
      await createPmPackage(
        tc.projectRoot,
        featureName,
        [{ id: 'REQ-FN-AI-001', fallback: '切换到表单' }],
        []
      );
      await tc.writeFile(
        'specs/cap/spec.md',
        '## ADDED Requirements\n\n<!-- REQ-FN-AI-001 -->\n\n### Requirement: x\n\n#### Scenario: fallback path\n- given AI 不可用\n- when call\n- then 降级到表单\n'
      );

      const issues = devCoverageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expect(countByLevel(issues).WARNING).toBe(0);
    });

    it('only emits one fallback WARNING regardless of how many REQs need fallback', async () => {
      const featureName = 'feature-j';
      const tc = await createTestChange({
        schema: 'spec-driven-s',
        changeType: 's',
        changeName: featureName,
      });
      cleanups.push(tc);
      await createPmPackage(
        tc.projectRoot,
        featureName,
        [
          { id: 'REQ-FN-AI-001', fallback: 'a' },
          { id: 'REQ-FN-AI-002', fallback: 'b' },
          { id: 'REQ-FN-AI-003', fallback: 'c' },
        ],
        []
      );
      // 全引 + 但无 fallback 关键词
      await tc.writeFile(
        'specs/cap/spec.md',
        '## ADDED Requirements\n<!-- REQ-FN-AI-001 / REQ-FN-AI-002 / REQ-FN-AI-003 -->\n### Requirement: x\n#### Scenario: y\n- g\n- w\n- t\n'
      );

      const issues = devCoverageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const warns = issues.filter((i) => i.level === 'WARNING');
      // 一次 WARNING 就够,不刷屏
      expect(warns.length).toBe(1);
    });
  });

  describe('集成场景', () => {
    it('完美开发包:覆盖全部 PD REQ + ACC + fallback', async () => {
      const featureName = 'feature-perfect';
      const tc = await createTestChange({
        schema: 'spec-driven-s',
        changeType: 's',
        changeName: featureName,
      });
      cleanups.push(tc);
      await createPmPackage(
        tc.projectRoot,
        featureName,
        [
          { id: 'REQ-FN-X-001', fallback: 'manual' },
          { id: 'REQ-FN-X-002' },
        ],
        ['ACC-X-A', 'ACC-X-FALLBACK']
      );
      await tc.writeFile(
        'specs/cap/spec.md',
        `## ADDED Requirements

<!-- trace: REQ-FN-X-001 / REQ-FN-X-002 / ACC-X-A / ACC-X-FALLBACK -->

### Requirement: a
#### Scenario: happy
- given x
- when y
- then z
#### Scenario: fallback path
- given AI 不可用
- when y
- then 降级
`
      );
      await tc.writeFile(
        'tasks.md',
        '## 1.\n- [ ] 1.1 ACC-X-A 验证\n- [ ] 1.2 ACC-X-FALLBACK 验证\n'
      );

      const issues = devCoverageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const counts = countByLevel(issues);
      expect(counts.ERROR).toBe(0);
      expect(counts.WARNING).toBe(0);
    });
  });
});
