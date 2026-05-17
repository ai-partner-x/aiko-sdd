/**
 * language Validator 单元测试。
 *
 * 覆盖 3 条规则:
 *   1. UTF-8 NFC 归一化(ERROR)
 *   2. 中文比例 ≥ 30%(INFO 软提示)
 *   3. 中英文 / 数字间空格(INFO)
 *
 * + 行级豁免 + 文件级豁免(specs/ / glossary.md / 体积过小 / 95% fence)
 */
import { describe, it, expect, afterEach } from 'vitest';

import { languageValidator } from '../../src/aiko/validators/language.js';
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
    schema: 'pm-driven',
    'change-type': 's',
    scale: 'small',
    ...overrides,
  } as AikoChangeMetadata;
}

/**
 * 生成确定非 NFC 的字符串。
 *
 * 用 "café" 的 NFD 形式("e" + U+0301 组合急性符)。它是 4 字符 NFD 形式,
 * NFC 后会变成 3 字符。任何含组合记号的字符都触发 NFC 检测。
 */
function makeNonNfcText(): string {
  // "é" NFC 是 1 个 codepoint U+00E9
  // "é" NFD 是 2 个 codepoint: U+0065 (e) + U+0301 (组合急性符)
  return 'cafe\u0301'; // = "café" 的 NFD 形式;normalize('NFC') 后变成 "café"(3 个 codepoint)
}

describe('languageValidator', () => {
  it('exposes stable id and chinese description', () => {
    expect(languageValidator.id).toBe('language');
    expect(languageValidator.description).toMatch(/中文|语言/);
  });

  describe('enabled() 钩子', () => {
    it('enabled for all schemas (语言规范覆盖全部制品)', async () => {
      for (const schema of ['pm-driven', 'arch-driven', 'test-driven', 'spec-driven-s', 'spec-driven-m']) {
        const tc = await createTestChange({ schema, changeType: 's' });
        cleanups.push(tc);
        expect(
          languageValidator.enabled?.({
            changeDir: tc.changeDir,
            projectRoot: tc.projectRoot,
            metadata: makeMeta({ schema }),
          })
        ).toBe(true);
      }
    });
  });

  describe('规则 1: UTF-8 NFC 归一化', () => {
    it('reports ERROR when file contains non-NFC text', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      // 写入含组合记号的内容,默认非 NFC
      await tc.writeFile('requirements.md', '# 需求\n\n本期目标\n' + makeNonNfcText() + '\n');

      const issues = languageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectError(issues, '未 UTF-8 NFC 归一化');
    });

    it('passes for NFC-normalized content', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        '# 需求\n\n本期目标:工位申请效率提升 5x。\n附录示例。\n'.normalize('NFC')
      );

      const issues = languageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const nfcErrs = findIssues(issues, '未 UTF-8 NFC');
      expect(nfcErrs.length).toBe(0);
    });

    it('reports line number where first non-NFC char appears', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        '# 标题\n\n第一段正常。\n第二段异常: ' + makeNonNfcText() + '\n第三段\n'
      );

      const issues = languageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const errs = findIssues(issues, '未 UTF-8 NFC');
      expect(errs.length).toBe(1);
      expect(errs[0].message).toMatch(/:4 含/); // 第 4 行
    });

    it('skips fenced code blocks for NFC check', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        '# 需求\n\n```\n' + makeNonNfcText() + '\n```\n正常段落。\n'
      );

      const issues = languageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const nfcErrs = findIssues(issues, '未 UTF-8 NFC');
      expect(nfcErrs.length).toBe(0);
    });
  });

  describe('规则 2: 中文比例 ≥ 30%', () => {
    it('passes when ratio >= 30% (typical PM artifact)', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile(
        'vision.md',
        '# 产品愿景\n\n' +
          '本期愿景是把申请流程从六步压到一步。'.repeat(20) +
          '\n\n用户可以用一句话提交需求,系统自动识别意图。'.repeat(20)
      );

      const issues = languageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ 'change-type': 'm' }),
      });
      const ratioInfos = findIssues(issues, '中文字符比例');
      expect(ratioInfos.length).toBe(0);
    });

    it('emits INFO when ratio < 30%', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      // 大量英文 + 少量中文,但又不是纯代码
      await tc.writeFile(
        'requirements.md',
        '# Title\n\n' +
          'This document describes the feature. The system must be reliable. '.repeat(20) +
          '一些中文。\n'
      );

      const issues = languageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const ratioInfos = findIssues(issues, '中文字符比例');
      expect(ratioInfos.length).toBe(1);
      expect(ratioInfos[0].level).toBe('INFO'); // 不是 WARNING / ERROR
    });

    it('skips files smaller than 200 chars (templates/skeletons)', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      // 50 字符,纯英文
      await tc.writeFile('requirements.md', '# Skeleton\n\nTODO: fill in later.\n');

      const issues = languageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const ratioInfos = findIssues(issues, '中文字符比例');
      expect(ratioInfos.length).toBe(0);
    });

    it('skips glossary.md (英文对照表合理场景)', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile(
        'glossary.md',
        '# Glossary\n\n' +
          '## GLOSS-001\n\nworkstation: 工位\n' +
          '## GLOSS-002\n\nbuilding: 楼栋\n'.repeat(20)
      );

      const issues = languageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const ratioInfos = findIssues(issues, '中文字符比例');
      expect(ratioInfos.length).toBe(0);
    });

    it('skips files in specs/ folder (EARS 自然英文比例高)', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-s', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'specs/foo/spec.md',
        '## ADDED Requirements\n\n' +
          '### Requirement: Foo\n\nSystem SHALL handle bar.\n\n#### Scenario: happy\n- WHEN ...\n- THEN ...\n'.repeat(
            20
          )
      );

      const issues = languageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ schema: 'spec-driven-s' }),
      });
      const ratioInfos = findIssues(issues, '中文字符比例');
      expect(ratioInfos.length).toBe(0);
    });

    it('skips files where 95%+ lines are inside ``` fences (纯 mermaid / 纯代码)', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      // 大量 mermaid 内容,围栏外只有标题
      await tc.writeFile(
        'product-design.md',
        '# Diagrams\n\n```mermaid\nflowchart TD\n' +
          '  A[Start] --> B[End]\n'.repeat(50) +
          '```\n'
      );

      const issues = languageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ 'change-type': 'm' }),
      });
      const ratioInfos = findIssues(issues, '中文字符比例');
      expect(ratioInfos.length).toBe(0);
    });

    it('does NOT count yaml metadata lines toward ratio dilution', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      // 大量 yaml 元数据 + 一段中文散文 → 应被认为合规
      await tc.writeFile(
        'requirements.md',
        '---\n' +
          'id: nlp-pm\n' +
          'schema: pm-driven\n' +
          'owner: 产品.李四\n' +
          'created: 2026-05-16\n' +
          '---\n\n' +
          '# 需求总表\n\n' +
          '本期需求覆盖语音和文本两种输入。每条功能需求都有验收标准。'.repeat(10)
      );

      const issues = languageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const ratioInfos = findIssues(issues, '中文字符比例');
      expect(ratioInfos.length).toBe(0);
    });
  });

  describe('规则 3: 中英文 / 数字间空格 (INFO)', () => {
    it.each([
      'P95延迟很重要',
      '解析P95不能超过 5 秒',
      'AI能力对齐 OpenAI',
    ])('emits INFO when no space between CJK and ASCII letter: "%s"', async (line) => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile('requirements.md', `# 标题\n\n${line}\n`.repeat(10));

      const issues = languageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const spaceInfos = findIssues(issues, '中英文/数字间应留半角空格');
      expect(spaceInfos.length).toBeGreaterThan(0);
      expect(spaceInfos[0].level).toBe('INFO');
    });

    it('passes when proper space between CJK and ASCII', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        '# 标题\n\nP95 延迟必须 ≤ 5s,意图准确率 ≥ 0.90。\n'.repeat(10)
      );

      const issues = languageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const spaceInfos = findIssues(issues, '中英文/数字间应留半角空格');
      expect(spaceInfos.length).toBe(0);
    });

    it('caps reports at 5 per file (avoid noise)', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      // 10 个违规行,只该报 5 个
      const lines = Array.from({ length: 10 }, (_, i) => `第${i}行 P95延迟测试`).join('\n');
      await tc.writeFile('requirements.md', '# 标题\n\n' + lines + '\n');

      const issues = languageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const spaceInfos = findIssues(issues, '中英文/数字间应留半角空格');
      expect(spaceInfos.length).toBeLessThanOrEqual(5);
    });

    it('skips yaml field lines (key:)', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      // owner 字段含中英相邻,但属于 yaml 行,应被跳过
      await tc.writeFile(
        'requirements.md',
        '---\nowner: 产品.李四(P95负责人)\n---\n\n# 标题\n'
      );

      const issues = languageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const spaceInfos = findIssues(issues, '中英文/数字间应留半角空格');
      expect(spaceInfos.length).toBe(0);
    });

    it('skips fenced code lines', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        '# 标题\n\n```\nP95延迟代码示例\n注释中的中文Code\n```\n'
      );

      const issues = languageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const spaceInfos = findIssues(issues, '中英文/数字间应留半角空格');
      expect(spaceInfos.length).toBe(0);
    });

    it('skips markdown headers', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      // 标题行的 P95 紧贴中文,应放过(标题常用紧凑写法)
      await tc.writeFile('requirements.md', '## P95延迟约束\n\n正文。\n');

      const issues = languageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const spaceInfos = findIssues(issues, '中英文/数字间应留半角空格');
      expect(spaceInfos.length).toBe(0);
    });

    it('exempts negative-hint lines (反例 / 错误)', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 's' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        '# 标题\n\n反例: P95延迟错误写法。\n'
      );

      const issues = languageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const spaceInfos = findIssues(issues, '中英文/数字间应留半角空格');
      expect(spaceInfos.length).toBe(0);
    });
  });

  describe('happy path', () => {
    it('full clean change passes all language rules', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile(
        'vision.md',
        '# 产品愿景\n\n' +
          '本期目标是把工位申请效率提升 5 倍。'.repeat(15) +
          '\n用户体验上,我们希望从六步操作压到一句话。'.repeat(15)
      );

      const issues = languageValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ 'change-type': 'm' }),
      });
      const counts = countByLevel(issues);
      expect(counts.ERROR).toBe(0);
      expect(counts.WARNING).toBe(0);
    });
  });
});
