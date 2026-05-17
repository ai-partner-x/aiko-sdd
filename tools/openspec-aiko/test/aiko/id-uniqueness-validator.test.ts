/**
 * id-uniqueness Validator 单元测试。
 *
 * 覆盖:
 *   - YAML 顶层 id: 字段重复
 *   - Markdown 标题 ID 重复
 *   - YAML + 标题混合(同 ID 出现在两种形式中)
 *   - 跨文件重复
 *   - specs/ 目录下不计入(允许 spec 中重复出现 PM 层 ID)
 *   - 边界:无 ID / 单次定义 / 非匹配 ID 形式
 *   - 代码块内的标题不算定义
 */
import { describe, it, expect, afterEach } from 'vitest';

import { idUniquenessValidator } from '../../src/aiko/validators/id-uniqueness.js';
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
    schema: 'pm-driven',
    'change-type': 'm',
    scale: 'medium',
    ...overrides,
  } as AikoChangeMetadata;
}

describe('idUniquenessValidator', () => {
  it('exposes stable id and chinese description', () => {
    expect(idUniquenessValidator.id).toBe('id-uniqueness');
    expect(idUniquenessValidator.description).toMatch(/唯一|SSoT/);
  });

  describe('单文件内重复', () => {
    it('reports ERROR when same id appears twice in yaml blocks', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        `\`\`\`yaml
id: REQ-FN-NLP-001
priority: P0
\`\`\`

\`\`\`yaml
id: REQ-FN-NLP-001
priority: P1
\`\`\`
`
      );

      const issues = idUniquenessValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectError(issues, 'REQ-FN-NLP-001');
      const errs = findIssues(issues, '被定义多次');
      expect(errs.length).toBe(1);
    });

    it('reports ERROR when same yaml id field appears twice in different yaml blocks', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        `## REQ-FN-NLP-001: 解析

\`\`\`yaml
id: REQ-FN-NLP-001
\`\`\`

## REQ-FN-NLP-001: 解析(再次定义)

\`\`\`yaml
id: REQ-FN-NLP-001
\`\`\`
`
      );

      const issues = idUniquenessValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expectError(issues, 'REQ-FN-NLP-001');
    });

    it('does NOT flag heading + same yaml id (self-describing pattern)', async () => {
      // 项目内约定:"### ID:标题" + 紧跟 yaml block 含同 ID 是常见自描述写法,
      // 不应被视为重复定义。仅 yaml block 内的 id: 字段是权威定义。
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        `## REQ-FN-NLP-001: 解析

\`\`\`yaml
id: REQ-FN-NLP-001
priority: P0
\`\`\`
`
      );

      const issues = idUniquenessValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      // 仅 1 次定义(yaml),标题不计 → 不报错
      expect(issues.length).toBe(0);
    });

    it('passes when id appears only once', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        `\`\`\`yaml
id: REQ-FN-NLP-001
\`\`\`
`
      );

      const issues = idUniquenessValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expect(issues.length).toBe(0);
    });
  });

  describe('跨文件重复', () => {
    it('reports ERROR with both file:line locations', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        `\`\`\`yaml
id: ACC-NLP-LATENCY
\`\`\`
`
      );
      await tc.writeFile(
        'acceptance.md',
        `\`\`\`yaml
id: ACC-NLP-LATENCY
\`\`\`
`
      );

      const issues = idUniquenessValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      const errs = findIssues(issues, 'ACC-NLP-LATENCY');
      expect(errs.length).toBe(1);
      expect(errs[0].message).toMatch(/requirements\.md/);
      expect(errs[0].message).toMatch(/acceptance\.md/);
    });
  });

  describe('specs/ 豁免', () => {
    it('does not flag duplicate id when one is in specs/', async () => {
      const tc = await createTestChange({ schema: 'spec-driven-m', changeType: 'm' });
      cleanups.push(tc);
      // 注:跨 change 的 PM 层 ID 在 specs 中"再次出现"是预期(spec 实现该 PM 需求);
      // 同 change 内 specs/ 与其他 .md 中重复也豁免(允许 spec 引上游 PM ID)
      await tc.writeFile(
        'requirements.md',
        `\`\`\`yaml
id: REQ-FN-NLP-001
\`\`\`
`
      );
      await tc.writeFile(
        'specs/cap/spec.md',
        `### Requirement: REQ-FN-NLP-001 解析

#### Scenario: x

- given x
- when y
- then z
`
      );

      const issues = idUniquenessValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta({ schema: 'spec-driven-m', 'change-type': 'm' }),
      });
      // specs 内出现不算定义,不报错
      expect(issues.length).toBe(0);
    });
  });

  describe('边界', () => {
    it('passes when no md files', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);

      const issues = idUniquenessValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      expect(issues.length).toBe(0);
    });

    it('does not treat code-fenced ## REQ-* as definition', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        `\`\`\`yaml
id: REQ-FN-NLP-001
\`\`\`

\`\`\`
## REQ-FN-NLP-001 这只是文档示例
\`\`\`
`
      );

      const issues = idUniquenessValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      // 代码块内不算定义
      expect(issues.length).toBe(0);
    });

    it('does not match non-prefix IDs (e.g. CUSTOM-001)', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      await tc.writeFile(
        'requirements.md',
        `\`\`\`yaml
id: CUSTOM-001
\`\`\`

\`\`\`yaml
id: CUSTOM-001
\`\`\`
`
      );

      const issues = idUniquenessValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      // CUSTOM 不在已知前缀,跳过
      expect(issues.length).toBe(0);
    });

    it('does not match deeply-nested yaml id (only top-level / 1-level indented)', async () => {
      const tc = await createTestChange({ schema: 'pm-driven', changeType: 'm' });
      cleanups.push(tc);
      // 嵌套 4+ 空格的子条目 id 不算定义(避免 acceptance 数组下子项被误判)
      await tc.writeFile(
        'requirements.md',
        `\`\`\`yaml
id: REQ-FN-NLP-001
acceptance:
  - id: ACC-NLP-LATENCY
        another:
          id: ACC-NLP-LATENCY
\`\`\`
`
      );

      const issues = idUniquenessValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: makeMeta(),
      });
      // 只匹配 0/1/2 列缩进的 id;嵌套深度 > 2 不算定义
      // 这里 ACC-NLP-LATENCY 出现 1 次(2 列缩进),REQ-FN-NLP-001 1 次,各 1 次 → 不报错
      expect(issues.length).toBe(0);
    });
  });
});
