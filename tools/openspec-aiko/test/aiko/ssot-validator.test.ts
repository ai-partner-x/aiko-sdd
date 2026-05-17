/**
 * ssot Validator 单元测试。
 *
 * 覆盖 6 条 SSoT 禁字段规则:
 *   1. vision/stories/requirements/acceptance 不应出现完整 EARS
 *   2. 同上 4 文件不应出现 #### Scenario:
 *   3. (同 1 用 acceptance.md 触发)
 *   4. stories.md 不应有"系统 SHALL/MUST"系统视角
 *   5. ai-spec.md 不应锁定模型品牌
 *   6. glossary.md 不应有 mermaid 块
 *
 * + 行级豁免: 围栏代码块 / markdown 引用 / HTML 注释 / 否定词同行
 */
import { describe, it, expect, afterEach } from 'vitest';

import { ssotValidator } from '../../src/aiko/validators/ssot.js';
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

function makeMeta(overrides: Partial<AikoChangeMetadata> = {}): AikoChangeMetadata {
  return {
    schema: 'pm-driven',
    'change-type': 's',
    scale: 'small',
    ...overrides,
  } as AikoChangeMetadata;
}

describe('ssotValidator', () => {
  it('exposes stable id and chinese description', () => {
    expect(ssotValidator.id).toBe('ssot');
    expect(ssotValidator.description).toMatch(/SSoT/);
  });

  describe('enabled() 钩子', () => {
    it('enabled for pm-driven', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      expect(
        ssotValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta({ schema: 'pm-driven' }),
        })
      ).toBe(true);
    });

    it('enabled for spec-driven-*', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      expect(
        ssotValidator.enabled?.({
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
        ssotValidator.enabled?.({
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
        ssotValidator.enabled?.({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta({ schema: 'test-driven' }),
        })
      ).toBe(false);
    });
  });

  describe('规则 1: 完整 EARS 不应在 vision/stories/requirements/acceptance', () => {
    it.each(['vision.md', 'stories.md', 'requirements.md', 'acceptance.md'])(
      'reports ERROR when %s contains SHALL',
      async (fileName) => {
        const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
        cleanups.push(tc);
        await tc.writeFile(fileName, '系统 SHALL 在 5 秒内返回结果。\n');

        const issues = ssotValidator.run({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta(),
        });
        expectError(issues, '出现完整 EARS 句式');
      }
    );

    it.each(['vision.md', 'stories.md', 'requirements.md', 'acceptance.md'])(
      'reports ERROR when %s contains MUST',
      async (fileName) => {
        const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
        cleanups.push(tc);
        await tc.writeFile(fileName, '会话 MUST 30 分钟后过期。\n');

        const issues = ssotValidator.run({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta(),
        });
        expectError(issues, '出现完整 EARS 句式');
      }
    );

    it('does NOT report when EARS appears in specs/.../*.md', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('specs/foo/spec.md', '系统 SHALL 在 5 秒内返回结果。\n');

      const issues = ssotValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ schema: 'spec-driven-s' }),
      });
      const errs = findIssues(issues, '出现完整 EARS 句式');
      expect(errs.length).toBe(0);
    });

    it('passes for plain target summary without EARS', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        '用户用自然语言提交申请,系统在 5 秒内返回结构化意图。验收门禁 ACC-NLP-LATENCY。\n'
      );

      const issues = ssotValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectNoError(issues);
    });
  });

  describe('规则 2: #### Scenario: 不应在 vision/stories/requirements/acceptance', () => {
    it.each(['vision.md', 'stories.md', 'requirements.md', 'acceptance.md'])(
      'reports ERROR when %s contains "#### Scenario:" header',
      async (fileName) => {
        const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
        cleanups.push(tc);
        await tc.writeFile(
          fileName,
          '## 一些段落\n\n#### Scenario: 用户登录\n- GIVEN ...\n- WHEN ...\n- THEN ...\n'
        );

        const issues = ssotValidator.run({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta(),
        });
        expectError(issues, '#### Scenario:');
      }
    );

    it('does NOT trigger on "## Scenario:" (level 2)', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('stories.md', '## Scenario: 高频场景\n\n描述...\n');

      const issues = ssotValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const errs = findIssues(issues, '#### Scenario:');
      expect(errs.length).toBe(0);
    });

    it('does NOT trigger when scenario header inside specs/ folder', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'specs/foo/spec.md',
        '#### Scenario: happy path\n- WHEN ... THEN ...\n'
      );

      const issues = ssotValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ schema: 'spec-driven-s' }),
      });
      const errs = findIssues(issues, '#### Scenario:');
      expect(errs.length).toBe(0);
    });
  });

  describe('规则 4: stories.md 系统视角', () => {
    it.each([
      '系统 SHALL 验证用户身份。',
      '后端 SHALL 返回 200。',
      '平台 MUST 拦截非法请求。',
      '本系统 SHALL 处理多轮对话。',
    ])('reports ERROR for system-voice line: "%s"', async (line) => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('stories.md', line + '\n');

      const issues = ssotValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      // 系统视角 + EARS 都触发,只验证有系统视角错
      const sysErrs = findIssues(issues, '系统 SHALL/MUST');
      expect(sysErrs.length).toBeGreaterThan(0);
    });

    it.each([
      '作为员工,我想用自然语言提交申请,以便提高效率。',
      '作为管理员,我想看统计报表,以便决策。',
    ])('passes for user-voice story: "%s"', async (line) => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('stories.md', line + '\n');

      const issues = ssotValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectNoError(issues);
    });
  });

  describe('规则 5: ai-spec.md 模型品牌', () => {
    it.each(['Qwen', 'GPT-4', 'Claude-3', 'Dify', 'vLLM', 'FunASR', 'Milvus'])(
      'reports ERROR for brand: %s',
      async (brand) => {
        const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
        cleanups.push(tc);
        await tc.writeFile('ai-spec.md', `选用 ${brand} 作为推理引擎。\n`);

        const issues = ssotValidator.run({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta(),
        });
        expectError(issues, `"${brand}"`);
      }
    );

    it('does NOT report brand mentioned in ADR / architecture', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      // 写在非 ai-spec.md 的文件里,Validator 不抓
      await tc.writeFile('requirements.md', '推荐选 Qwen 作为意图识别引擎。\n');

      const issues = ssotValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const errs = findIssues(issues, 'Qwen');
      expect(errs.length).toBe(0);
    });

    it('passes for ai-spec without brand names (generic descriptions)', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile(
        'ai-spec.md',
        '## MODEL-001\n\n任务: 中文意图分类。指标: accuracy >= 0.90。具体品牌选型见 adr.md。\n'
      );

      const issues = ssotValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectNoError(issues);
    });

    it('only reports once per line even with multiple brands', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile('ai-spec.md', '对比 Qwen vs Claude-3 vs GPT-4 的成本。\n');

      const issues = ssotValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      // 同一行只报一次
      const brandErrs = issues.filter((i) => i.message.includes('具体模型品牌'));
      expect(brandErrs.length).toBe(1);
    });
  });

  describe('规则 6: glossary.md mermaid', () => {
    it('reports ERROR when glossary contains ```mermaid block', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile(
        'glossary.md',
        '## GLOSS-001 流程\n\n```mermaid\nflowchart TD\n  A --> B\n```\n'
      );

      const issues = ssotValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectError(issues, '出现 mermaid 图块');
    });

    it('passes for plain glossary without mermaid', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile(
        'glossary.md',
        '## GLOSS-001 工位\n\n中文: 工位\n英文: workstation\n别名: 座位、卡位\n'
      );

      const issues = ssotValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectNoError(issues);
    });

    it('does NOT trigger mermaid rule on architecture.md', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      // architecture 在 arch-driven schema,这里只做规则隔离测试
      await tc.writeFile('requirements.md', '```mermaid\nflowchart\n```\n');

      const issues = ssotValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const memErrs = findIssues(issues, '出现 mermaid 图块');
      expect(memErrs.length).toBe(0);
    });
  });

  describe('行级豁免', () => {
    it('exempts EARS inside ``` code fence', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        '## REQ-FN-001\n\n示例:\n\n```\n系统 SHALL 验证。\n```\n'
      );

      const issues = ssotValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const earsErrs = findIssues(issues, '出现完整 EARS');
      expect(earsErrs.length).toBe(0);
    });

    it('exempts EARS inside ```yaml block (frontmatter / yaml example)', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        '## REQ\n\n```yaml\nnote: 系统 SHALL 验证(本字段是元数据)\n```\n'
      );

      const issues = ssotValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const earsErrs = findIssues(issues, '出现完整 EARS');
      expect(earsErrs.length).toBe(0);
    });

    it('exempts EARS in markdown blockquote (反例引用)', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        '## REQ\n\n> 系统 SHALL 在 5 秒内返回(spec.md 原文)\n\n本文不重写。\n'
      );

      const issues = ssotValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const earsErrs = findIssues(issues, '出现完整 EARS');
      expect(earsErrs.length).toBe(0);
    });

    it.each(['反例', '错误', '禁止', '不应', 'forbidden', '严禁'])(
      'exempts line containing negative hint: "%s"',
      async (hint) => {
        const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
        cleanups.push(tc);
        await tc.writeFile(
          'requirements.md',
          `${hint}: 不要在本文件写 "系统 SHALL 验证"。\n`
        );

        const issues = ssotValidator.run({
          changeDir: tc.changeDir,
          projectRoot: tc.projectRoot,
          metadata: makeMeta(),
        });
        const earsErrs = findIssues(issues, '出现完整 EARS');
        expect(earsErrs.length).toBe(0);
      }
    );

    it('exempts brand inside HTML comment', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile(
        'ai-spec.md',
        '## MODEL-001\n\n<!-- TODO: 评估 Qwen 后再决定 -->\n通用任务定义。\n'
      );

      const issues = ssotValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const brandErrs = findIssues(issues, 'Qwen');
      expect(brandErrs.length).toBe(0);
    });
  });

  describe('happy path', () => {
    it('full clean change passes all SSoT rules', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile(
        'vision.md',
        '## VISION-001\n\n业务背景:工位申请效率低,目标提升 5x。\n'
      );
      await tc.writeFile(
        'stories.md',
        '## STORY-001\n\n作为员工,我想用自然语言提交,以便快速提交。\n'
      );
      await tc.writeFile(
        'requirements.md',
        '## REQ-FN-001\n\n用户用自然语言提交,系统返回结构化意图。验收 ACC-NLP-LATENCY。\n'
      );
      await tc.writeFile(
        'acceptance.md',
        '## ACC-NLP-LATENCY\n\npredicate: parse_latency_p95_ms <= 5000\n'
      );
      await tc.writeFile(
        'ai-spec.md',
        '## MODEL-001\n\n中文意图分类。具体品牌见 adr.md。\n'
      );
      await tc.writeFile(
        'glossary.md',
        '## GLOSS-001 工位\n\n英文: workstation。\n'
      );

      const issues = ssotValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectNoError(issues);
    });
  });
});
