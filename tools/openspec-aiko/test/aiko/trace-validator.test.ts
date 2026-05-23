/**
 * trace Validator 单元测试。
 *
 * 覆盖三种引用类型 + 外部豁免 + ID 收集:
 *   - 路径#锚点 → 文件 / 锚点存在性
 *   - 纯路径 → 文件存在性
 *   - 同 change 裸 ID → 本地定义
 *   - AGENTS.md / docs / § 等外部引用 → 跳过
 */
import { describe, it, expect, afterEach } from 'vitest';

import { traceValidator } from '../../src/aiko/validators/trace.js';
import type { AikoChangeMetadata } from '../../src/aiko/change-metadata.aiko.js';
import { createTestChange, expectError, expectNoError } from './helpers.js';
import type { TestChange } from './helpers.js';
import { promises as fs } from 'node:fs';
import path from 'node:path';

const cleanups: TestChange[] = [];

afterEach(async () => {
  while (cleanups.length) {
    const c = cleanups.pop();
    if (c) await c.cleanup();
  }
});

function makeMeta(): AikoChangeMetadata {
  return {
    schema: 'pd-driven',
    'change-type': 's',
    scale: 'small',
  } as AikoChangeMetadata;
}

describe('traceValidator', () => {
  it('exposes stable id and chinese description', () => {
    expect(traceValidator.id).toBe('trace');
    expect(traceValidator.description).toMatch(/trace/);
  });

  describe('路径 + 锚点', () => {
    it('passes when file and anchor both exist', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);

      // 上游文件含 REQ-FN-DEMO-001
      const upstreamRel = `openspec/changes/upstream-pd/requirements.mdx`;
      const upstreamFull = path.join(tc.projectRoot, upstreamRel);
      await fs.mkdir(path.dirname(upstreamFull), { recursive: true });
      await fs.writeFile(upstreamFull, '## REQ-FN-DEMO-001 一些需求\n', 'utf-8');

      await tc.writeFile(
        'requirements.md',
        `---\ntrace:\n  upstream:\n    - ${upstreamRel}#REQ-FN-DEMO-001\n---\n# req\n`
      );

      const issues = traceValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectNoError(issues);
    });

    it('reports ERROR when file does not exist', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);

      await tc.writeFile(
        'requirements.md',
        `---\ntrace:\n  upstream:\n    - openspec/changes/non-existent/req.mdx#REQ-FN-X\n---\n# req\n`
      );

      const issues = traceValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectError(issues, '引用的上游文件不存在');
    });

    it('reports ERROR when file exists but anchor missing', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);

      const upstreamRel = `openspec/changes/upstream-pd/requirements.mdx`;
      const upstreamFull = path.join(tc.projectRoot, upstreamRel);
      await fs.mkdir(path.dirname(upstreamFull), { recursive: true });
      await fs.writeFile(upstreamFull, '## REQ-FN-OTHER 别的需求\n', 'utf-8');

      await tc.writeFile(
        'requirements.md',
        `---\ntrace:\n  upstream:\n    - ${upstreamRel}#REQ-FN-NOT-EXIST\n---\n# req\n`
      );

      const issues = traceValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectError(issues, '锚点 "REQ-FN-NOT-EXIST" 在目标文件中找不到');
    });

    it('passes when anchor matches yaml id field', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);

      const upstreamRel = `openspec/changes/upstream-pd/requirements.mdx`;
      const upstreamFull = path.join(tc.projectRoot, upstreamRel);
      await fs.mkdir(path.dirname(upstreamFull), { recursive: true });
      await fs.writeFile(
        upstreamFull,
        '```yaml\nid: REQ-FN-NLP-001\n```\n',
        'utf-8'
      );

      await tc.writeFile(
        'requirements.md',
        `---\ntrace:\n  upstream:\n    - ${upstreamRel}#REQ-FN-NLP-001\n---\n# req\n`
      );

      const issues = traceValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectNoError(issues);
    });
  });

  describe('裸 ID(同 change 内引用)', () => {
    it('passes when bare ID is defined in some local md', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);

      // requirements.md 定义 REQ-FN-NLP-010
      await tc.writeFile(
        'requirements.md',
        '## REQ-FN-NLP-010 楼栋筛选\n\n```yaml\nid: REQ-FN-NLP-010\n```\n'
      );
      // acceptance.md 引用它
      await tc.writeFile(
        'acceptance.md',
        `---\ntrace:\n  requirement:\n    - REQ-FN-NLP-010\n---\n# acc\n`
      );

      const issues = traceValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectNoError(issues);
    });

    it('reports ERROR when bare ID not defined anywhere in change', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);

      await tc.writeFile('requirements.md', '## REQ-FN-OK 已定义\n');
      await tc.writeFile(
        'acceptance.md',
        `---\ntrace:\n  requirement:\n    - REQ-FN-MISSING-999\n---\n# acc\n`
      );

      const issues = traceValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectError(issues, '本地 ID "REQ-FN-MISSING-999"');
    });

    it('also recognizes IDs declared in markdown headings', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);

      // 没有 yaml id 字段,但 H2 标题里有
      await tc.writeFile(
        'requirements.md',
        '## VISION-001\n\n本期愿景。\n'
      );
      await tc.writeFile(
        'stories.md',
        `---\ntrace:\n  upstream:\n    - VISION-001\n---\n# stories\n`
      );

      const issues = traceValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectNoError(issues);
    });
  });

  describe('裸 ID(项目级跨 change 兜底)', () => {
    it('passes when bare ID is defined in another change in the same project', async () => {
      const tc = await createTestChange({
        schema: 'arch-driven',
        changeType: 'm',
        changeName: 'feature-arch',
      });
      cleanups.push(tc);

      // 在另一个兄弟 change 中定义 REQ-FN-NLP-001(模拟 PD 包定义,arch 包跨 change 引)
      const siblingDir = path.join(
        tc.projectRoot,
        'openspec',
        'changes',
        'feature-pd'
      );
      await fs.mkdir(siblingDir, { recursive: true });
      await fs.writeFile(
        path.join(siblingDir, 'requirements.md'),
        '## REQ-FN-NLP-001\n\n```yaml\nid: REQ-FN-NLP-001\n```\n',
        'utf-8'
      );

      // 本 change(feature-arch)在 adr 中裸引上游 PD 包的 ID
      await tc.writeFile(
        'adr.md',
        `---\ntrace:\n  upstream:\n    - REQ-FN-NLP-001\n---\n# adr\n`
      );

      const issues = traceValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: { schema: 'arch-driven', 'change-type': 'm', scale: 'medium' } as AikoChangeMetadata,
      });
      expectNoError(issues);
    });

    it('still ERROR when bare ID is defined nowhere in project', async () => {
      const tc = await createTestChange({
        schema: 'arch-driven',
        changeType: 'm',
        changeName: 'feature-arch',
      });
      cleanups.push(tc);

      // 兄弟 change 存在但不含目标 ID
      const siblingDir = path.join(
        tc.projectRoot,
        'openspec',
        'changes',
        'feature-pd'
      );
      await fs.mkdir(siblingDir, { recursive: true });
      await fs.writeFile(
        path.join(siblingDir, 'requirements.md'),
        '## REQ-FN-OTHER-001\n',
        'utf-8'
      );

      await tc.writeFile(
        'adr.md',
        `---\ntrace:\n  upstream:\n    - REQ-FN-NLP-999\n---\n# adr\n`
      );

      const issues = traceValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: { schema: 'arch-driven', 'change-type': 'm', scale: 'medium' } as AikoChangeMetadata,
      });
      expectError(issues, 'REQ-FN-NLP-999');
    });

    it('does not collect ID from archive/ subfolder', async () => {
      const tc = await createTestChange({
        schema: 'arch-driven',
        changeType: 'm',
        changeName: 'feature-arch',
      });
      cleanups.push(tc);

      // 在 archive 下定义 ID,不应被收集
      const archiveDir = path.join(
        tc.projectRoot,
        'openspec',
        'changes',
        'archive',
        'old-pd'
      );
      await fs.mkdir(archiveDir, { recursive: true });
      await fs.writeFile(
        path.join(archiveDir, 'requirements.md'),
        '## REQ-FN-ARCHIVED-001\n',
        'utf-8'
      );

      await tc.writeFile(
        'adr.md',
        `---\ntrace:\n  upstream:\n    - REQ-FN-ARCHIVED-001\n---\n# adr\n`
      );

      const issues = traceValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: { schema: 'arch-driven', 'change-type': 'm', scale: 'medium' } as AikoChangeMetadata,
      });
      expectError(issues, 'REQ-FN-ARCHIVED-001');
    });
  });

  describe('外部引用豁免', () => {
    it.each([
      'AGENTS.md §Hard Constraints',
      'AGENTS.md §0',
      'docs/agile-tiers.md',
      'docs/single-source-of-truth.md',
      '业务输入：员工工位申请效率提升计划',
      'PRD-AI-MOD01-001 §2.2',
      '客户合同',
      '<待补>',
    ])('skips external/free-text reference: "%s"', async (refValue) => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);

      await tc.writeFile(
        'vision.md',
        `---\ntrace:\n  upstream:\n    - ${refValue}\n---\n# vision\n`
      );

      const issues = traceValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectNoError(issues);
    });
  });

  describe('多种 trace 字段名', () => {
    it.each([
      'upstream',
      'downstream',
      'requirement',
      'requirements',
      'glossary',
      'acceptance',
      'related-acceptance',
      'related-guard',
      'related-eval',
    ])('detects refs under trace.%s', async (key) => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);

      await tc.writeFile(
        'requirements.md',
        `---\ntrace:\n  ${key}:\n    - openspec/changes/missing/x.mdx#FAKE\n---\n# req\n`
      );

      const issues = traceValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectError(issues, '引用的上游文件不存在');
    });
  });

  describe('zero refs / empty', () => {
    it('passes when no trace fields at all', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('requirements.md', '# 没有 trace\n');

      const issues = traceValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectNoError(issues);
    });

    it('passes when trace.upstream is empty array', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        `---\ntrace:\n  upstream: []\n---\n# req\n`
      );

      const issues = traceValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectNoError(issues);
    });
  });
});
