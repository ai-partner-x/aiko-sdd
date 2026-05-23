/**
 * pipeline-gate Validator 单元测试。
 */
import { describe, it, expect, afterEach } from 'vitest';

import { pipelineGateValidator } from '../../src/aiko/validators/pipeline-gate.js';
import type { AikoChangeMetadata } from '../../src/aiko/change-metadata.aiko.js';
import { createTestChange, expectError, expectNoError } from './helpers.js';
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
    schema: 'spec-driven',
    'change-type': 's',
    scale: 'small',
    ...overrides,
  } as AikoChangeMetadata;
}

const TASKS_TEMPLATE = `# Tasks

## 1. 实现
- [ ] 1.1 foo
- [ ] 1.2 bar

## 2. 能力验证（TDD）
- [ ] 2.1 test-a

## 3. 产品验收测试脚本
- [ ] 3.1 api

## 4. 执行验收 E2E
- [ ] 4.1 run

## 5. 回填证据
- [ ] 5.1 evidence
`;

async function writePipeline(tc: TestChange, node: string, history: unknown[] = []) {
  const historyYaml =
    history.length === 0
      ? '      []'
      : history
          .map((h) => {
            const entry = h as Record<string, unknown>;
            return `      - node: ${entry.node}
        at: "${entry.at}"
        by: "${entry.by}"${entry.gate ? `\n        gate: "${entry.gate}"` : ''}${entry.exit !== undefined ? `\n        exit: ${entry.exit}` : ''}`;
          })
          .join('\n');

  await tc.writeFile(
    '.openspec.yaml',
    `schema: spec-driven
change-type: s
scale: small
aiko:
  pipeline:
    node: ${node}
    history:
${historyYaml}
`
  );
}

describe('pipelineGateValidator', () => {
  it('exposes stable id', () => {
    expect(pipelineGateValidator.id).toBe('pipeline-gate');
  });

  it('disabled when pipeline config missing', async () => {
    const tc = await createTestChange({ schema: 'spec-driven', changeType: 's' });
    cleanups.push(tc);
    expect(
      pipelineGateValidator.enabled?.({
        changeDir: tc.changeDir,
        metadata: makeMeta(),
      })
    ).toBe(false);
  });

  it('enabled when aiko.pipeline present on dev schema', async () => {
    const tc = await createTestChange({ schema: 'spec-driven', changeType: 's' });
    cleanups.push(tc);
    await writePipeline(tc, 'dor');
    expect(
      pipelineGateValidator.enabled?.({
        changeDir: tc.changeDir,
        metadata: makeMeta(),
      })
    ).toBe(true);
  });

  it('errors when §3 checked but node still impl', async () => {
    const tc = await createTestChange({ schema: 'spec-driven', changeType: 's' });
    cleanups.push(tc);
    await writePipeline(tc, 'impl');
    await tc.writeFile(
      'tasks.mdx',
      TASKS_TEMPLATE.replace('- [ ] 3.1 api', '- [x] 3.1 api')
    );

    const issues = pipelineGateValidator.run({
      changeDir: tc.changeDir,
      metadata: makeMeta(),
    });
    expectError(issues, '§3');
  });

  it('errors when §4 complete without e2e_run gate history', async () => {
    const tc = await createTestChange({ schema: 'spec-driven', changeType: 's' });
    cleanups.push(tc);
    await writePipeline(tc, 'e2e_run');
    let content = TASKS_TEMPLATE;
    content = content.replace('- [ ] 1.1 foo', '- [x] 1.1 foo');
    content = content.replace('- [ ] 1.2 bar', '- [x] 1.2 bar');
    content = content.replace('- [ ] 2.1 test-a', '- [x] 2.1 test-a');
    content = content.replace('- [ ] 3.1 api', '- [x] 3.1 api');
    content = content.replace('- [ ] 4.1 run', '- [x] 4.1 run');
    await tc.writeFile('tasks.mdx', content);

    const issues = pipelineGateValidator.run({
      changeDir: tc.changeDir,
      metadata: makeMeta(),
    });
    expectError(issues, 'e2e_run 成功 gate');
  });

  it('passes when node and sections aligned with e2e gate', async () => {
    const tc = await createTestChange({ schema: 'spec-driven', changeType: 's' });
    cleanups.push(tc);
    await writePipeline(tc, 'e2e_run', [
      {
        node: 'e2e_run',
        at: '2026-05-23T10:00:00+08:00',
        by: 'scripts/pipeline/advance-node.sh',
        gate: 'scripts/ci/demo-e2e.sh',
        exit: 0,
      },
    ]);
    let content = TASKS_TEMPLATE;
    for (const id of ['1.1 foo', '1.2 bar', '2.1 test-a', '3.1 api']) {
      content = content.replace(`- [ ] ${id}`, `- [x] ${id}`);
    }
    await tc.writeFile('tasks.mdx', content);

    const issues = pipelineGateValidator.run({
      changeDir: tc.changeDir,
      metadata: makeMeta(),
    });
    expectNoError(issues);
  });
});
