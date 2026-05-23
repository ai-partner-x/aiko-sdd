/**
 * pre-archive Validator 单元测试。
 *
 * 覆盖:
 *   - enabled() 钩子:env / metadata.status / 默认关闭
 *   - tasks.md 未完成项检测(行首列表标记前提)
 *   - test-evidence.md 严重度按档位:m/l ERROR、s/tech WARNING、xs 跳过
 *   - test-evidence.md 空内容检测
 *   - review-log.md 缺失 WARNING(xs 档跳过)
 *   - 多档位组合
 */
import { describe, it, expect, afterEach, beforeEach } from 'vitest';

import { preArchiveValidator } from '../../src/aiko/validators/pre-archive.js';
import type { AikoChangeMetadata } from '../../src/aiko/change-metadata.aiko.js';
import { createTestChange, findIssues, countByLevel } from './helpers.js';
import type { TestChange } from './helpers.js';

const cleanups: TestChange[] = [];

afterEach(async () => {
  while (cleanups.length) {
    const c = cleanups.pop();
    if (c) await c.cleanup();
  }
  delete process.env.AIKO_PRE_ARCHIVE;
});

beforeEach(() => {
  delete process.env.AIKO_PRE_ARCHIVE;
});

function makeMeta(overrides: Partial<AikoChangeMetadata> & Record<string, unknown> = {}): AikoChangeMetadata {
  return {
    schema: 'spec-driven-s',
    'change-type': 's',
    scale: 'small',
    ...overrides,
  } as AikoChangeMetadata;
}

const FILLED_EVIDENCE = `# 测试证据

| 用例 ID | 状态 | 日志 |
| :--- | :---: | :--- |
| TC-NLP-001 | ✅ | 见 ci/run-3421 |
| TC-NLP-002 | ✅ | 覆盖率 92% |
`;

describe('preArchiveValidator', () => {
  it('exposes stable id and chinese description', () => {
    expect(preArchiveValidator.id).toBe('pre-archive');
    expect(preArchiveValidator.description).toMatch(/归档/);
  });

  describe('enabled() 钩子', () => {
    it('disabled by default(no env / no status)', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      expect(
        preArchiveValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta(),
        })
      ).toBe(false);
    });

    it('enabled when AIKO_PRE_ARCHIVE=1', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      process.env.AIKO_PRE_ARCHIVE = '1';
      expect(
        preArchiveValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta(),
        })
      ).toBe(true);
    });

    it('enabled when AIKO_PRE_ARCHIVE=true', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      process.env.AIKO_PRE_ARCHIVE = 'true';
      expect(
        preArchiveValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta(),
        })
      ).toBe(true);
    });

    it('disabled when AIKO_PRE_ARCHIVE=0', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      process.env.AIKO_PRE_ARCHIVE = '0';
      expect(
        preArchiveValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta(),
        })
      ).toBe(false);
    });

    it('enabled when metadata.status is ready-to-archive', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      expect(
        preArchiveValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta({ status: 'ready-to-archive' } as Record<string, unknown>),
        })
      ).toBe(true);
    });

    it('enabled when metadata.status is archived', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      expect(
        preArchiveValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta({ status: 'archived' } as Record<string, unknown>),
        })
      ).toBe(true);
    });

    it('disabled when metadata.status is in-progress', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      expect(
        preArchiveValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta({ status: 'in-progress' } as Record<string, unknown>),
        })
      ).toBe(false);
    });
  });

  describe('A. tasks.md 任务勾选完成度', () => {
    it('reports WARNING when "- [ ]" present', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('tasks.md', '# tasks\n\n- [ ] 1.1 todo\n- [x] 1.2 done\n- [ ] 1.3 todo\n');

      const issues = preArchiveValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const warns = findIssues(issues, '未完成任务');
      expect(warns.length).toBe(1);
      expect(warns[0].level).toBe('WARNING');
      expect(warns[0].message).toMatch(/2 个/);
    });

    it('passes when all tasks completed', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('tasks.md', '# tasks\n\n- [x] 1.1 done\n- [x] 1.2 done\n');

      const issues = preArchiveValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expect(findIssues(issues, '未完成任务').length).toBe(0);
    });

    it('does not match "- [ ]" inside code blocks (best-effort: still detects, but acceptable noise)', async () => {
      // 边界:代码块里出现 "- [ ]" 也会被匹配,这是已知保守行为,
      // 因为 tasks.md 不应该在归档前的代码块里写未完成项。
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('tasks.md', '# tasks\n\n- [x] done\n\n```\n说明示例: - [ ] 不算\n```\n');

      const issues = preArchiveValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      // 行首被 "  " 缩进的也会匹配,代码块里以 "- [ ]" 开头的要被识别;
      // 这里是 "说明示例: - [ ]" 不在行首,不该匹配。
      expect(findIssues(issues, '未完成任务').length).toBe(0);
    });

    it('passes when tasks.md absent', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      // 不写 tasks.md
      const issues = preArchiveValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expect(findIssues(issues, '未完成任务').length).toBe(0);
    });
  });

  describe('B. test-evidence.md 严重度按档位(仅 test-driven schema)', () => {
    it('m 档(test-driven):missing → ERROR', async () => {
      const tc = await createTestChange({ schema: 'test-driven', changeType: 'm' });
      cleanups.push(tc);

      const issues = preArchiveValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ schema: 'test-driven', 'change-type': 'm' }),
      });
      const errs = findIssues(issues, 'test-evidence');
      expect(errs.length).toBe(1);
      expect(errs[0].level).toBe('ERROR');
      expect(errs[0].message).toMatch(/m/);
    });

    it('l 档(test-driven):missing → ERROR', async () => {
      const tc = await createTestChange({ schema: 'test-driven', changeType: 'l' });
      cleanups.push(tc);

      const issues = preArchiveValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ schema: 'test-driven', 'change-type': 'l' }),
      });
      const errs = findIssues(issues, 'test-evidence');
      expect(errs.some((i) => i.level === 'ERROR')).toBe(true);
    });

    it('m 档(pd-driven):skip(test-evidence 归 test 包)', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 'm' });
      cleanups.push(tc);

      const issues = preArchiveValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ schema: 'pd-driven', 'change-type': 'm' }),
      });
      // pd-driven 包没 test-evidence 是预期(test-evidence 归 test-driven)
      expect(findIssues(issues, 'test-evidence').length).toBe(0);
    });

    it('m 档(spec-driven-m):skip(test-evidence 归 test 包)', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-m', changeType: 'm' });
      cleanups.push(tc);

      const issues = preArchiveValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ schema: 'spec-driven-m', 'change-type': 'm' }),
      });
      expect(findIssues(issues, 'test-evidence').length).toBe(0);
    });

    it('m 档(arch-driven):skip(test-evidence 归 test 包)', async () => {
      const tc = await createTestChange({ schema: 'arch-driven', changeType: 'm' });
      cleanups.push(tc);

      const issues = preArchiveValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ schema: 'arch-driven', 'change-type': 'm' }),
      });
      expect(findIssues(issues, 'test-evidence').length).toBe(0);
    });

    it('s 档(test-driven):missing → 不报错(允许略)', async () => {
      const tc = await createTestChange({ schema: 'test-driven', changeType: 's' });
      cleanups.push(tc);

      const issues = preArchiveValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ schema: 'test-driven' }),
      });
      expect(findIssues(issues, 'test-evidence').length).toBe(0);
    });

    it('tech 档(test-driven):missing → 不报错', async () => {
      const tc = await createTestChange({ schema: 'test-driven', changeType: 'tech' });
      cleanups.push(tc);

      const issues = preArchiveValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ schema: 'test-driven', 'change-type': 'tech' }),
      });
      expect(findIssues(issues, 'test-evidence').length).toBe(0);
    });

    it('xs 档(test-driven):always passes(完全跳过)', async () => {
      const tc = await createTestChange({ schema: 'test-driven', changeType: 'xs' });
      cleanups.push(tc);
      const issues = preArchiveValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ schema: 'test-driven', 'change-type': 'xs' }),
      });
      expect(findIssues(issues, 'test-evidence').length).toBe(0);
    });

    it('m 档(test-driven):存在但内容为空 → ERROR', async () => {
      const tc = await createTestChange({ schema: 'test-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile('test-evidence.md', '# todo\n');

      const issues = preArchiveValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ schema: 'test-driven', 'change-type': 'm' }),
      });
      const errs = findIssues(issues, 'test-evidence');
      expect(errs.length).toBe(1);
      expect(errs[0].level).toBe('ERROR');
      expect(errs[0].message).toMatch(/为空|占位/);
    });

    it('s 档(test-driven):存在但为空 → WARNING', async () => {
      const tc = await createTestChange({ schema: 'test-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('test-evidence.md', '# todo\n');

      const issues = preArchiveValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ schema: 'test-driven' }),
      });
      const warns = findIssues(issues, 'test-evidence');
      expect(warns.length).toBe(1);
      expect(warns[0].level).toBe('WARNING');
    });

    it('m 档(test-driven):有内容 → 通过', async () => {
      const tc = await createTestChange({ schema: 'test-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile('test-evidence.md', FILLED_EVIDENCE);

      const issues = preArchiveValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ schema: 'test-driven', 'change-type': 'm' }),
      });
      expect(findIssues(issues, 'test-evidence').length).toBe(0);
    });
  });

  describe('C. review-log.md 缺失', () => {
    it('s 档:missing → WARNING', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('tasks.md', '- [x] done\n');

      const issues = preArchiveValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const warns = findIssues(issues, 'review-log');
      expect(warns.length).toBe(1);
      expect(warns[0].level).toBe('WARNING');
    });

    it('xs 档:missing → 不报警(跳过)', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-xs', changeType: 'xs' });
      cleanups.push(tc);
      await tc.writeFile('tasks.md', '- [x] done\n');

      const issues = preArchiveValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ schema: 'spec-driven-xs', 'change-type': 'xs' }),
      });
      expect(findIssues(issues, 'review-log').length).toBe(0);
    });

    it('m 档:missing → WARNING', async () => {
      const tc = await createTestChange({ schema: 'test-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile('test-evidence.md', FILLED_EVIDENCE);

      const issues = preArchiveValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ schema: 'test-driven', 'change-type': 'm' }),
      });
      const warns = findIssues(issues, 'review-log');
      expect(warns.length).toBe(1);
      expect(warns[0].level).toBe('WARNING');
    });

    it('any tier:exists → 通过', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('review-log.md', '## 评审记录\n2026-05-17 通过。\n');

      const issues = preArchiveValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expect(findIssues(issues, 'review-log').length).toBe(0);
    });
  });

  describe('集成场景', () => {
    it('s 档完美归档场景:无任何 issue', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('tasks.md', '- [x] 1.1 done\n- [x] 1.2 done\n');
      await tc.writeFile('review-log.md', '## 评审记录\n通过。\n');
      // s 档不要求 test-evidence

      const issues = preArchiveValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const counts = countByLevel(issues);
      expect(counts.ERROR).toBe(0);
      expect(counts.WARNING).toBe(0);
    });

    it('m 档完美归档场景:无任何 issue', async () => {
      const tc = await createTestChange({ schema: 'test-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile('tasks.md', '- [x] 1.1 done\n- [x] 1.2 done\n');
      await tc.writeFile('review-log.md', '## 评审记录\n2026-05-17 已通过。\n');
      await tc.writeFile('test-evidence.md', FILLED_EVIDENCE);

      const issues = preArchiveValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ schema: 'test-driven', 'change-type': 'm' }),
      });
      const counts = countByLevel(issues);
      expect(counts.ERROR).toBe(0);
      expect(counts.WARNING).toBe(0);
    });

    it('m 档最差场景(test-driven):任务未完成 + test-evidence 缺 + review-log 缺', async () => {
      const tc = await createTestChange({ schema: 'test-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile('tasks.md', '- [ ] 1.1 todo\n- [ ] 1.2 todo\n');

      const issues = preArchiveValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ schema: 'test-driven', 'change-type': 'm' }),
      });
      const counts = countByLevel(issues);
      expect(counts.ERROR).toBe(1); // test-evidence 缺(test-driven m 档强制)
      expect(counts.WARNING).toBe(2); // tasks 未完成 + review-log 缺
    });
  });
});
