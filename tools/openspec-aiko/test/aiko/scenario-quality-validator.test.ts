/**
 * scenario-quality Validator 单元测试。
 *
 * 覆盖:
 *   - A. 每个 Requirement 至少 1 个 Scenario
 *   - B. Gherkin 三段(GIVEN/WHEN/THEN)完整性
 *   - C. Scenario 名不重复
 *   - D. Requirement 名不重复
 *   - 边界:无 specs/ 目录、空 spec、嵌套 specs/<capability>/spec.md
 *   - 代码块内的 ### 不被误识别为 Requirement 标题
 */
import { describe, it, expect, afterEach } from 'vitest';

import { scenarioQualityValidator } from '../../src/aiko/validators/scenario-quality.js';
import type { AikoChangeMetadata } from '../../src/aiko/change-metadata.aiko.js';
import { createTestChange, expectError, findIssues, countByLevel } from './helpers.js';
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
    schema: 'spec-driven-s',
    'change-type': 's',
    scale: 'small',
    ...overrides,
  } as AikoChangeMetadata;
}

const VALID_SPEC = `## ADDED Requirements

### Requirement: 系统应支持 X

The system SHALL X.

#### Scenario: X 成功

- **GIVEN** 前置条件
- **WHEN** 触发事件
- **THEN** 预期结果

#### Scenario: X 失败

- **GIVEN** 错误前置
- **WHEN** 触发错误
- **THEN** 错误响应
`;

describe('scenarioQualityValidator', () => {
  it('exposes stable id and chinese description', () => {
    expect(scenarioQualityValidator.id).toBe('scenario-quality');
    expect(scenarioQualityValidator.description).toMatch(/Scenario|Requirement/);
  });

  describe('A. Requirement 至少 1 个 Scenario', () => {
    it('passes when Requirement has scenarios', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('specs/foo/spec.md', VALID_SPEC);

      const issues = scenarioQualityValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expect(countByLevel(issues).ERROR).toBe(0);
    });

    it('reports ERROR when Requirement has no Scenario', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'specs/foo/spec.md',
        `### Requirement: 孤立的需求\n\n描述但没有 Scenario\n`
      );

      const issues = scenarioQualityValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectError(issues, '孤立的需求');
      expect(findIssues(issues, '没有任何 #### Scenario').length).toBe(1);
    });

    it('reports ERROR per orphan requirement', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'specs/foo/spec.md',
        `### Requirement: A\n\n无场景\n\n### Requirement: B\n\n也无场景\n`
      );

      const issues = scenarioQualityValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const errs = findIssues(issues, '没有任何 #### Scenario');
      expect(errs.length).toBe(2);
    });
  });

  describe('B. Gherkin 三段完整性', () => {
    it('reports ERROR when missing WHEN', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'specs/foo/spec.md',
        `### Requirement: X

#### Scenario: 缺 WHEN

- **GIVEN** 前置
- **THEN** 结果
`
      );

      const issues = scenarioQualityValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const errs = findIssues(issues, '缺 WHEN');
      expect(errs.length).toBe(1);
      expect(errs[0].message).toMatch(/缺 WHEN/);
    });

    it('reports ERROR when missing GIVEN and THEN', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'specs/foo/spec.md',
        `### Requirement: X

#### Scenario: 仅 WHEN

- **WHEN** 触发
`
      );

      const issues = scenarioQualityValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const errs = findIssues(issues, '仅 WHEN');
      expect(errs.length).toBe(1);
      expect(errs[0].message).toMatch(/GIVEN/);
      expect(errs[0].message).toMatch(/THEN/);
    });

    it('accepts case-insensitive Gherkin keywords', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'specs/foo/spec.md',
        `### Requirement: X

#### Scenario: 小写关键词

- given 前置
- when 触发
- then 结果
`
      );

      const issues = scenarioQualityValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expect(countByLevel(issues).ERROR).toBe(0);
    });

    it('accepts AND clauses without re-checking', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'specs/foo/spec.md',
        `### Requirement: X

#### Scenario: 含 AND

- **GIVEN** 前置 1
- **AND** 前置 2
- **WHEN** 触发
- **AND** 同时另一个动作
- **THEN** 结果
`
      );

      const issues = scenarioQualityValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expect(countByLevel(issues).ERROR).toBe(0);
    });
  });

  describe('C. Scenario 名不重复', () => {
    it('reports ERROR for duplicate scenario name', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'specs/foo/spec.md',
        `### Requirement: X

#### Scenario: 同名

- **GIVEN** g
- **WHEN** w
- **THEN** t

#### Scenario: 同名

- **GIVEN** g
- **WHEN** w
- **THEN** t
`
      );

      const issues = scenarioQualityValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const errs = findIssues(issues, 'Scenario 名称 "同名"');
      expect(errs.length).toBe(1);
    });
  });

  describe('D. Requirement 名不重复', () => {
    it('reports ERROR for duplicate requirement name', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'specs/foo/spec.md',
        `### Requirement: 同名

#### Scenario: a

- **GIVEN** g
- **WHEN** w
- **THEN** t

### Requirement: 同名

#### Scenario: b

- **GIVEN** g
- **WHEN** w
- **THEN** t
`
      );

      const issues = scenarioQualityValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const errs = findIssues(issues, 'Requirement 名称 "同名"');
      expect(errs.length).toBe(1);
    });
  });

  describe('边界', () => {
    it('passes when no specs/ dir', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile('requirements.md', '# req\n');

      const issues = scenarioQualityValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ schema: 'pd-driven', 'change-type': 'm' }),
      });
      expect(issues.length).toBe(0);
    });

    it('walks nested specs/<capability>/spec.md structure', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-m', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile('specs/cap-a/spec.md', VALID_SPEC);
      await tc.writeFile('specs/cap-b/spec.md', VALID_SPEC);

      const issues = scenarioQualityValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ schema: 'spec-driven-m', 'change-type': 'm' }),
      });
      expect(issues.length).toBe(0);
    });

    it('does not parse ### inside code fence as Requirement', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'specs/foo/spec.md',
        `### Requirement: 真实需求

#### Scenario: 有效

- **GIVEN** g
- **WHEN** w
- **THEN** t

\`\`\`
### Requirement: 假的(在代码块内)
\`\`\`
`
      );

      const issues = scenarioQualityValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      // 代码块内的 Requirement 不应被算为孤立需求
      expect(countByLevel(issues).ERROR).toBe(0);
    });

    it('handles empty spec.md', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('specs/foo/spec.md', '\n');

      const issues = scenarioQualityValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      // 没有 Requirement → 不报错(matrix Validator 负责"必填"层面)
      expect(issues.length).toBe(0);
    });
  });
});
