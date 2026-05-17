/**
 * glossary-usage Validator 单元测试。
 *
 * 覆盖:
 *   - enabled() 钩子:仅 m / l 档 + pm-driven 启用
 *   - GLOSS-* 在 yaml block 与 markdown 标题两种定义方式
 *   - 跨制品引用统计(stories / requirements / acceptance / ai-spec 等)
 *   - 未引用报 INFO
 *   - 边界:glossary.md 缺失 / 空 / 无 GLOSS-*
 */
import { describe, it, expect, afterEach } from 'vitest';

import { glossaryUsageValidator } from '../../src/aiko/validators/glossary-usage.js';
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
    schema: 'pm-driven',
    'change-type': 'm',
    scale: 'medium',
    ...overrides,
  } as AikoChangeMetadata;
}

const GLOSSARY_TWO = `\`\`\`yaml
id: GLOSS-001
term: 楼栋
definition: 一栋建筑物
\`\`\`

\`\`\`yaml
id: GLOSS-002
term: 工位
definition: 一个员工座位
\`\`\``;

describe('glossaryUsageValidator', () => {
  it('exposes stable id and chinese description', () => {
    expect(glossaryUsageValidator.id).toBe('glossary-usage');
    expect(glossaryUsageValidator.description).toMatch(/glossary|术语/);
  });

  describe('enabled() 钩子', () => {
    it('enabled for pm-driven + m', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      expect(
        glossaryUsageValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta({ 'change-type': 'm' }),
        })
      ).toBe(true);
    });

    it('enabled for pm-driven + l', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'l' });
      cleanups.push(tc);
      expect(
        glossaryUsageValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta({ 'change-type': 'l' }),
        })
      ).toBe(true);
    });

    it('disabled for pm-driven + s', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      expect(
        glossaryUsageValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta({ 'change-type': 's' }),
        })
      ).toBe(false);
    });

    it('disabled for arch-driven', async () => {
      const tc = await createTestChange({ schema: 'arch-driven', changeType: 'm' });
      cleanups.push(tc);
      expect(
        glossaryUsageValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta({ schema: 'arch-driven' }),
        })
      ).toBe(false);
    });
  });

  describe('引用扫描', () => {
    it('passes when all GLOSS-* are referenced', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile('glossary.md', GLOSSARY_TWO);
      await tc.writeFile(
        'requirements.md',
        '本需求与 GLOSS-001、GLOSS-002 关联,详见术语表。'
      );

      const issues = glossaryUsageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expect(issues.length).toBe(0);
    });

    it('reports INFO for unused GLOSS-*', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile('glossary.md', GLOSSARY_TWO);
      // 仅引用 GLOSS-001
      await tc.writeFile('requirements.md', '本需求引用 GLOSS-001');

      const issues = glossaryUsageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const infos = findIssues(issues, 'GLOSS-002');
      expect(infos.length).toBe(1);
      expect(infos[0].level).toBe('INFO');
    });

    it('reports INFO for both unused', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile('glossary.md', GLOSSARY_TWO);
      await tc.writeFile('requirements.md', '本需求与术语无关');

      const issues = glossaryUsageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const infos = findIssues(issues, 'GLOSS-');
      expect(infos.length).toBe(2);
    });

    it('does not count glossary.md self-mention as reference', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      // glossary.md 内部互引(GLOSS-002 别名引用 GLOSS-001)不算外部引用
      await tc.writeFile(
        'glossary.md',
        `\`\`\`yaml
id: GLOSS-001
term: 楼栋
\`\`\`

\`\`\`yaml
id: GLOSS-002
term: 工位
related: GLOSS-001
\`\`\``
      );

      const issues = glossaryUsageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const infos = findIssues(issues, 'GLOSS-');
      expect(infos.length).toBe(2);
    });

    it('recognizes GLOSS-* defined via markdown heading', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      // 标题形式定义,无 yaml id
      await tc.writeFile(
        'glossary.md',
        '## GLOSS-099\n\n楼栋:一栋建筑物。\n'
      );
      await tc.writeFile('requirements.md', '本需求引用 GLOSS-099');

      const issues = glossaryUsageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expect(issues.length).toBe(0);
    });

    it('counts reference in any md file (e.g. ai-spec, stories)', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile('glossary.md', GLOSSARY_TWO);
      await tc.writeFile('stories.md', 'STORY-001 关联 GLOSS-001');
      await tc.writeFile('ai-spec.md', '模型解析 GLOSS-002');

      const issues = glossaryUsageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expect(issues.length).toBe(0);
    });
  });

  describe('边界', () => {
    it('passes when glossary.md absent', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile('requirements.md', '# req\n');

      const issues = glossaryUsageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expect(issues.length).toBe(0);
    });

    it('passes when glossary.md has no GLOSS-*', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile('glossary.md', '# 空 glossary\n');

      const issues = glossaryUsageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expect(issues.length).toBe(0);
    });

    it('handles change with only glossary.md present', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile('glossary.md', GLOSSARY_TWO);
      // 没其他 md → 全部未引用 → 全报 INFO

      const issues = glossaryUsageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expect(countByLevel(issues).INFO).toBe(2);
    });
  });
});
