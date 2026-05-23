/**
 * matrix Validator 单元测试。
 *
 * 覆盖:
 *   - PD/arch/test/spec-driven-* 五种 schema 的 layer 限定
 *   - required 缺失 → ERROR
 *   - skip 出现 → ERROR
 *   - conditional 出现 → INFO
 *   - optional 出现 → 静默
 *   - 跨 schema 不串扰(pm change 不报架构制品缺失)
 */
import { describe, it, expect, afterEach } from 'vitest';

import { matrixValidator } from '../../src/aiko/validators/matrix.js';
import type { AikoChangeMetadata } from '../../src/aiko/change-metadata.aiko.js';
import { createTestChange, countByLevel, expectError, expectNoError } from './helpers.js';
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

describe('matrixValidator', () => {
  describe('id / description', () => {
    it('exposes stable id', () => {
      expect(matrixValidator.id).toBe('matrix');
    });
    it('has chinese description', () => {
      expect(matrixValidator.description).toMatch(/矩阵/);
    });
  });

  describe('pd-driven s 档', () => {
    it('passes when required (requirements + acceptance) exist and skip ones absent', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('requirements.md', '# req');
      await tc.writeFile('acceptance.md', '# acc');

      const issues = matrixValidator.run({
        changeDir: tc.changeDir,
        metadata: makeMeta({ schema: 'pd-driven', 'change-type': 's' }),
        projectRoot: tc.projectRoot,
      });
      expectNoError(issues);
    });

    it('reports ERROR when required requirements.md missing', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('acceptance.md', '# acc'); // requirements.md 故意缺

      const issues = matrixValidator.run({
        changeDir: tc.changeDir,
        metadata: makeMeta({ schema: 'pd-driven', 'change-type': 's' }),
        projectRoot: tc.projectRoot,
      });
      expectError(issues, '档位 s 必填制品 "requirements"');
    });

    it('reports ERROR when skip artifact (stories.md) appears in s tier', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('requirements.md', '# req');
      await tc.writeFile('acceptance.md', '# acc');
      await tc.writeFile('stories.md', '# stories'); // s 档不应有

      const issues = matrixValidator.run({
        changeDir: tc.changeDir,
        metadata: makeMeta({ schema: 'pd-driven', 'change-type': 's' }),
        projectRoot: tc.projectRoot,
      });
      expectError(issues, '档位 s 不应包含制品 "stories"');
    });

    it('emits INFO (not ERROR) when conditional ai-spec.md present', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('requirements.md', '# req');
      await tc.writeFile('acceptance.md', '# acc');
      await tc.writeFile('ai-spec.md', '# ai'); // conditional in s

      const issues = matrixValidator.run({
        changeDir: tc.changeDir,
        metadata: makeMeta({ schema: 'pd-driven', 'change-type': 's' }),
        projectRoot: tc.projectRoot,
      });
      const counts = countByLevel(issues);
      expect(counts.INFO).toBeGreaterThanOrEqual(1);
      expect(counts.ERROR).toBe(0);
      const info = issues.find((i) => i.message.includes('ai-spec') && i.level === 'INFO');
      expect(info).toBeDefined();
    });
  });

  describe('pd-driven m 档', () => {
    it('reports ERROR when m-tier required vision/stories missing', async () => {
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile('requirements.md', '# req');
      await tc.writeFile('acceptance.md', '# acc');
      await tc.writeFile('nfr.md', '# nfr');
      await tc.writeFile('rollout.md', '# rollout');
      await tc.writeFile('glossary.md', '# gloss');
      // 故意缺 vision.md + stories.md

      const issues = matrixValidator.run({
        changeDir: tc.changeDir,
        metadata: makeMeta({ schema: 'pd-driven', 'change-type': 'm' }),
        projectRoot: tc.projectRoot,
      });
      expectError(issues, '档位 m 必填制品 "vision"');
      expectError(issues, '档位 m 必填制品 "stories"');
    });
  });

  describe('layer 限定 (跨 schema 不串扰)', () => {
    it('pd-driven change does NOT report missing architecture/proposal/test-cases', async () => {
      // PD change 只该校验 PD layer 10 件,不校验架构/开发/测试制品
      const tc = await createTestChange({ schema: 'pd-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('requirements.md', '# req');
      await tc.writeFile('acceptance.md', '# acc');

      const issues = matrixValidator.run({
        changeDir: tc.changeDir,
        metadata: makeMeta({ schema: 'pd-driven', 'change-type': 's' }),
        projectRoot: tc.projectRoot,
      });
      expectNoError(issues);
      // 关键: 不抱怨 architecture / proposal / test-cases 缺失
      const errMsgs = issues.map((i) => i.message).join('\n');
      expect(errMsgs).not.toMatch(/architecture/);
      expect(errMsgs).not.toMatch(/proposal/);
      expect(errMsgs).not.toMatch(/test-cases/);
    });

    it('arch-driven s tier: skip everything, valid even with empty change', async () => {
      const tc = await createTestChange({ schema: 'arch-driven', changeType: 's' });
      cleanups.push(tc);
      // s 档 arch-driven: architecture/quality-attributes 跳过, adr 触发条件式 → 都不强制

      const issues = matrixValidator.run({
        changeDir: tc.changeDir,
        metadata: makeMeta({ schema: 'arch-driven', 'change-type': 's' }),
        projectRoot: tc.projectRoot,
      });
      expectNoError(issues);
    });

    it('spec-driven-s requires proposal/specs/tasks but not PD artifacts', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      // 故意缺 proposal/specs/tasks

      const issues = matrixValidator.run({
        changeDir: tc.changeDir,
        metadata: makeMeta({ schema: 'spec-driven-s', 'change-type': 's' }),
        projectRoot: tc.projectRoot,
      });
      expectError(issues, '档位 s 必填制品 "proposal"');
      expectError(issues, '档位 s 必填制品 "specs"');
      expectError(issues, '档位 s 必填制品 "tasks"');
      // 但不抱怨 PD 制品(vision/requirements 等)
      const errMsgs = issues
        .filter((i) => i.level === 'ERROR')
        .map((i) => i.message)
        .join('\n');
      expect(errMsgs).not.toMatch(/"vision"/);
      expect(errMsgs).not.toMatch(/"requirements"/);
    });

    it('test-driven s tier: only test-cases required, test-evidence optional', async () => {
      const tc = await createTestChange({ schema: 'test-driven', changeType: 's' });
      cleanups.push(tc);
      // 故意缺 test-cases.md

      const issues = matrixValidator.run({
        changeDir: tc.changeDir,
        metadata: makeMeta({ schema: 'test-driven', 'change-type': 's' }),
        projectRoot: tc.projectRoot,
      });
      expectError(issues, '档位 s 必填制品 "test-cases"');
    });
  });

  describe('specs/ 目录特例', () => {
    it('treats specs/ directory with files as "exists"', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('proposal.md', '# proposal');
      await tc.writeFile('specs/foo/spec.md', '# spec');
      await tc.writeFile('tasks.md', '# tasks');

      const issues = matrixValidator.run({
        changeDir: tc.changeDir,
        metadata: makeMeta({ schema: 'spec-driven-s', 'change-type': 's' }),
        projectRoot: tc.projectRoot,
      });
      expectNoError(issues);
    });

    it('treats empty specs/ directory as "missing"', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('proposal.md', '# proposal');
      await tc.writeFile('tasks.md', '# tasks');
      // 创建空 specs/ 目录
      const emptyDir = require('node:path').join(tc.changeDir, 'specs');
      await require('node:fs').promises.mkdir(emptyDir, { recursive: true });

      const issues = matrixValidator.run({
        changeDir: tc.changeDir,
        metadata: makeMeta({ schema: 'spec-driven-s', 'change-type': 's' }),
        projectRoot: tc.projectRoot,
      });
      expectError(issues, '档位 s 必填制品 "specs"');
    });
  });

  describe('xs 档极简场景', () => {
    it('xs tier passes with only tasks.md (开发) or empty (PD)', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-xs', changeType: 'xs' });
      cleanups.push(tc);
      await tc.writeFile('tasks.md', '# tasks');

      const issues = matrixValidator.run({
        changeDir: tc.changeDir,
        metadata: makeMeta({ schema: 'spec-driven-xs', 'change-type': 'xs' }),
        projectRoot: tc.projectRoot,
      });
      expectNoError(issues);
    });
  });
});
