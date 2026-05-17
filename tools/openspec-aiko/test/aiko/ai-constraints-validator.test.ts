/**
 * ai-constraints Validator 单元测试。
 *
 * 覆盖:
 *   - AI 项目探测(ai-boundary / ai-spec.md / AI 类 ID)
 *   - REQ-FN- fallback 必填,REQ-ALG- 与 REQ-SEC- 不强制
 *   - acceptance.md 必含 -FALLBACK
 *   - 公网 LLM 关键词检测 + negative-hint 豁免 + 文件路径豁免
 *   - deployment-boundary 多种合规表达
 *   - DATA-.isolation: strict
 */
import { describe, it, expect, afterEach } from 'vitest';

import { aiConstraintsValidator } from '../../src/aiko/validators/ai-constraints.js';
import type { AikoChangeMetadata } from '../../src/aiko/change-metadata.aiko.js';
import { createTestChange, expectError, expectNoError, findIssues } from './helpers.js';
import type { TestChange } from './helpers.js';

const cleanups: TestChange[] = [];

afterEach(async () => {
  while (cleanups.length) {
    const c = cleanups.pop();
    if (c) await c.cleanup();
  }
});

function makeMeta(): AikoChangeMetadata {
  return {
    schema: 'pm-driven',
    'change-type': 's',
    scale: 'small',
  } as AikoChangeMetadata;
}

const COMPLIANT_BOUNDARY = `\nnetwork: enterprise-internal-only\n`;

describe('aiConstraintsValidator', () => {
  it('exposes stable id and chinese description', () => {
    expect(aiConstraintsValidator.id).toBe('ai-constraints');
    expect(aiConstraintsValidator.description).toMatch(/AI/);
  });

  describe('AI 项目探测(enabled 钩子)', () => {
    it('disabled when no AI markers anywhere', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('requirements.md', '# 普通需求\n');

      const ctx = {
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      };
      // enabled() 返回 false → registry 会跳过
      expect(aiConstraintsValidator.enabled?.(ctx)).toBe(false);
    });

    it('enabled when ai-spec.md exists', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile('ai-spec.md', '# ai-spec\n');

      expect(
        aiConstraintsValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta(),
        })
      ).toBe(true);
    });

    it('enabled when ai-boundary.enabled: true present', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        '```yaml\nai-boundary:\n  enabled: true\n  fallback: 手动\n```\n'
      );

      expect(
        aiConstraintsValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta(),
        })
      ).toBe(true);
    });

    it('enabled when AI-class IDs (MODEL-/GUARD-) appear', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('requirements.md', '关联 MODEL-001 / GUARD-002\n');

      expect(
        aiConstraintsValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta(),
        })
      ).toBe(true);
    });
  });

  describe('约束 1: REQ-FN-* 必含 fallback', () => {
    it('reports ERROR when REQ-FN ai-boundary missing fallback', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        `## REQ-FN-NLP-001\n\n\`\`\`yaml\nid: REQ-FN-NLP-001\nai-boundary:\n  enabled: true\n  allowed:\n    - 意图识别\n\`\`\`\n`
      );
      await tc.writeFile('acceptance.md', '## ACC-NLP-FALLBACK\n');
      await tc.writeFile('ai-spec.md', `## MODEL-001\n${COMPLIANT_BOUNDARY}`);

      const issues = aiConstraintsValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectError(issues, 'REQ-FN-NLP-001');
      const fallbackErrs = findIssues(issues, '缺 ai-boundary.fallback');
      expect(fallbackErrs.length).toBeGreaterThan(0);
    });

    it('passes when REQ-FN-* has non-empty fallback string', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        `## REQ-FN-NLP-001\n\n\`\`\`yaml\nid: REQ-FN-NLP-001\nai-boundary:\n  enabled: true\n  fallback: 手动表单\n\`\`\`\n`
      );
      await tc.writeFile('acceptance.md', '## ACC-NLP-FALLBACK\n');
      await tc.writeFile('ai-spec.md', `## MODEL-001\n${COMPLIANT_BOUNDARY}`);

      const issues = aiConstraintsValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      // 不该有 fallback 错误
      const fallbackErrs = findIssues(issues, '缺 ai-boundary.fallback');
      expect(fallbackErrs.length).toBe(0);
    });

    it('does NOT enforce fallback for REQ-ALG-* (algorithm reqs)', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        `## REQ-ALG-NLP-001\n\n\`\`\`yaml\nid: REQ-ALG-NLP-001\nai-boundary:\n  enabled: true\n  detailed-spec: [MODEL-001]\n\`\`\`\n`
      );
      await tc.writeFile('acceptance.md', '## ACC-NLP-FALLBACK\n');
      await tc.writeFile('ai-spec.md', `## MODEL-001\n${COMPLIANT_BOUNDARY}`);

      const issues = aiConstraintsValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const fallbackErrs = findIssues(issues, '缺 ai-boundary.fallback');
      expect(fallbackErrs.length).toBe(0);
    });

    it('does NOT enforce fallback for REQ-SEC-* (security reqs)', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        `## REQ-SEC-NLP-001\n\n\`\`\`yaml\nid: REQ-SEC-NLP-001\nai-boundary:\n  enabled: true\n\`\`\`\n`
      );
      await tc.writeFile('acceptance.md', '## ACC-NLP-FALLBACK\n');
      await tc.writeFile('ai-spec.md', `## MODEL-001\n${COMPLIANT_BOUNDARY}`);

      const issues = aiConstraintsValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const fallbackErrs = findIssues(issues, '缺 ai-boundary.fallback');
      expect(fallbackErrs.length).toBe(0);
    });
  });

  describe('约束 2: acceptance.md 必含 ACC-*-FALLBACK', () => {
    it('reports ERROR when acceptance has no FALLBACK ACC', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        '```yaml\nai-boundary:\n  enabled: true\n  fallback: 手动\n```\n'
      );
      await tc.writeFile('acceptance.md', '## ACC-NLP-LATENCY\n## ACC-NLP-ACCURACY\n');
      await tc.writeFile('ai-spec.md', `## MODEL-001\n${COMPLIANT_BOUNDARY}`);

      const issues = aiConstraintsValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectError(issues, '未定义 ACC-*-FALLBACK');
    });

    it('passes with ACC-*-FALLBACK', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        '```yaml\nai-boundary:\n  enabled: true\n  fallback: 手动\n```\n'
      );
      await tc.writeFile('acceptance.md', '## ACC-NLP-FALLBACK\n');
      await tc.writeFile('ai-spec.md', `## MODEL-001\n${COMPLIANT_BOUNDARY}`);

      const issues = aiConstraintsValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const accErrs = findIssues(issues, '未定义 ACC-*-FALLBACK');
      expect(accErrs.length).toBe(0);
    });

    it('also accepts ACC-*-DEGRADATION as fallback equivalent', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        '```yaml\nai-boundary:\n  enabled: true\n  fallback: 手动\n```\n'
      );
      await tc.writeFile('acceptance.md', '## ACC-NLP-DEGRADATION\n');
      await tc.writeFile('ai-spec.md', `## MODEL-001\n${COMPLIANT_BOUNDARY}`);

      const issues = aiConstraintsValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const accErrs = findIssues(issues, '未定义 ACC-*-FALLBACK');
      expect(accErrs.length).toBe(0);
    });
  });

  describe('约束 3: 公网 LLM 关键词', () => {
    it('catches openai.com keyword', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        '```yaml\nai-boundary:\n  enabled: true\n  fallback: 手动\n```\n'
      );
      await tc.writeFile('acceptance.md', '## ACC-NLP-FALLBACK\n');
      await tc.writeFile('ai-spec.md', `## MODEL-001\n${COMPLIANT_BOUNDARY}\n模型供应商: openai.com\n`);

      const issues = aiConstraintsValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectError(issues, '公网 LLM/SaaS 关键词');
    });

    it.each([
      'anthropic.com',
      'claude.ai',
      'api.openai.com',
      'gemini.google.com',
    ])('catches %s', async (kw) => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        '```yaml\nai-boundary:\n  enabled: true\n  fallback: 手动\n```\n'
      );
      await tc.writeFile('acceptance.md', '## ACC-NLP-FALLBACK\n');
      await tc.writeFile('ai-spec.md', `## MODEL-001\n${COMPLIANT_BOUNDARY}\n模型: ${kw}\n`);

      const issues = aiConstraintsValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const llmErrs = findIssues(issues, '公网 LLM/SaaS 关键词');
      expect(llmErrs.length).toBeGreaterThan(0);
    });

    it.each([
      '严禁调用 openai.com',
      '不调用 anthropic.com',
      'forbidden: openai.com',
      '禁止 claude.ai',
      '不允许 gemini.google.com',
    ])('exempts negative-context line: %s', async (line) => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        '```yaml\nai-boundary:\n  enabled: true\n  fallback: 手动\n```\n'
      );
      await tc.writeFile('acceptance.md', '## ACC-NLP-FALLBACK\n');
      await tc.writeFile('ai-spec.md', `## MODEL-001\n${COMPLIANT_BOUNDARY}\n${line}\n`);

      const issues = aiConstraintsValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const llmErrs = findIssues(issues, '公网 LLM/SaaS 关键词');
      expect(llmErrs.length).toBe(0);
    });
  });

  describe('约束 4: deployment-boundary 多种合规表达', () => {
    it.each([
      'network: enterprise-internal-only',
      'external_llm_call_count: 0',
      '不出企业内网',
      '不调用公网 LLM',
      '不调用公网 API',
    ])('accepts compliant marker: "%s"', async (marker) => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        `\`\`\`yaml\nai-boundary:\n  enabled: true\n  fallback: 手动\n\`\`\`\n# 备注\n${marker}\n`
      );
      await tc.writeFile('acceptance.md', '## ACC-NLP-FALLBACK\n');

      const issues = aiConstraintsValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const boundaryErrs = findIssues(issues, '缺 deployment-boundary');
      expect(boundaryErrs.length).toBe(0);
    });

    it('reports ERROR when no compliance marker anywhere', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        `\`\`\`yaml\nai-boundary:\n  enabled: true\n  fallback: 手动\n\`\`\`\n`
      );
      await tc.writeFile('acceptance.md', '## ACC-NLP-FALLBACK\n');

      const issues = aiConstraintsValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectError(issues, '缺 deployment-boundary');
    });
  });

  describe('约束 5: DATA-*.isolation: strict', () => {
    it('passes when ai-spec has DATA-* + isolation: strict', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        `\`\`\`yaml\nai-boundary:\n  enabled: true\n  fallback: 手动\n\`\`\`\n`
      );
      await tc.writeFile('acceptance.md', '## ACC-NLP-FALLBACK\n');
      await tc.writeFile(
        'ai-spec.md',
        `## DATA-001\n${COMPLIANT_BOUNDARY}\nisolation: strict\n`
      );

      const issues = aiConstraintsValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const isoErrs = findIssues(issues, '缺 DATA-*.isolation');
      expect(isoErrs.length).toBe(0);
    });

    it('reports ERROR when DATA-* present but no isolation: strict', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        `\`\`\`yaml\nai-boundary:\n  enabled: true\n  fallback: 手动\n\`\`\`\n`
      );
      await tc.writeFile('acceptance.md', '## ACC-NLP-FALLBACK\n');
      await tc.writeFile(
        'ai-spec.md',
        `## DATA-001\n${COMPLIANT_BOUNDARY}\nisolation: partial\n`
      );

      const issues = aiConstraintsValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectError(issues, '缺 DATA-*.isolation');
    });

    it('does not check isolation when no DATA-* present', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        `\`\`\`yaml\nai-boundary:\n  enabled: true\n  fallback: 手动\n\`\`\`\n`
      );
      await tc.writeFile('acceptance.md', '## ACC-NLP-FALLBACK\n');
      await tc.writeFile(
        'ai-spec.md',
        `## MODEL-001\n${COMPLIANT_BOUNDARY}` // 无 DATA-*
      );

      const issues = aiConstraintsValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const isoErrs = findIssues(issues, '缺 DATA-*.isolation');
      expect(isoErrs.length).toBe(0);
    });
  });

  describe('happy path: 完整合规', () => {
    it('passes for fully compliant AI change', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        `## REQ-FN-NLP-001\n\n\`\`\`yaml\nid: REQ-FN-NLP-001\nai-boundary:\n  enabled: true\n  allowed: [意图识别]\n  forbidden: [自动审批]\n  fallback: 手动表单\n\`\`\`\n`
      );
      await tc.writeFile(
        'acceptance.md',
        `## ACC-NLP-LATENCY\n## ACC-NLP-FALLBACK\n`
      );
      await tc.writeFile(
        'ai-spec.md',
        `## DATA-001\n\`\`\`yaml\ndeployment-boundary:\n  network: enterprise-internal-only\nisolation: strict\n\`\`\`\n`
      );

      const issues = aiConstraintsValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectNoError(issues);
    });
  });
});
