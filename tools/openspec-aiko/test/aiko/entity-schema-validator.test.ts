import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadEntityArtifactSchemaFile } from '../../src/aiko/entity-schema/load.js';
import { suggestNextEntityId, suggestNextEntityIdForEntity } from '../../src/aiko/entity-schema/id-generator.js';
import { validateEntityYamlBlock } from '../../src/aiko/entity-schema/validate-block.js';
import { entitySchemaValidator } from '../../src/aiko/validators/entity-schema.js';
import { createTestChange } from './helpers.js';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');

describe('entity schema', () => {
  it('loads acceptance entity schema from repo', () => {
    const schema = loadEntityArtifactSchemaFile(
      path.join(REPO_ROOT, 'openspec/schemas/pd-driven'),
      'entities/acceptance.yaml'
    );
    expect(schema.artifact).toBe('acceptance');
    expect(schema.entityTypes.ACC).toBeDefined();
    expect(schema.fields.expr.type).toBe('predicate');
  });

  it('validates ACC enum and predicate fields', () => {
    const schema = loadEntityArtifactSchemaFile(
      path.join(REPO_ROOT, 'openspec/schemas/pd-driven'),
      'entities/acceptance.yaml'
    );
    const ok = validateEntityYamlBlock(schema, 'ACC-NLP-LATENCY', {
      id: 'ACC-NLP-LATENCY',
      status: 'draft',
      type: 'performance',
      requirements: ['REQ-FN-NLP-001'],
      expr: 'parse_latency_p95_ms <= 5000',
      metric: 'parse_latency_p95_ms',
      target: '5000',
      unit: 'ms',
      measurement: 'benchmark',
      dataset: 'nlp-1000-labeled',
      baseline: 'current-manual-form',
    });
    expect(ok).toEqual([]);

    const bad = validateEntityYamlBlock(schema, 'ACC-NLP-LATENCY', {
      id: 'ACC-NLP-LATENCY',
      status: 'invalid-status',
      type: 'performance',
      expr: { bad: true },
    });
    expect(bad.some(i => i.field === 'status')).toBe(true);
    expect(bad.some(i => i.field === 'expr')).toBe(true);
  });

  it('validates plantuml prototype and table fields in product-design', () => {
    const schema = loadEntityArtifactSchemaFile(
      path.join(REPO_ROOT, 'openspec/schemas/pd-driven'),
      'entities/product-design.yaml'
    );
    const ok = validateEntityYamlBlock(schema, 'DESIGN-001', {
      id: 'DESIGN-001',
      status: 'draft',
      type: 'prototype',
      description: '采购单创建页',
      prototype: 'examples/purchase-order-demo/prototype/purchase-order.html',
      changes: [{ action: 'add', field: 'supplier', detail: '新增供应商字段' }],
    }, { projectRoot: REPO_ROOT });
    expect(ok).toEqual([]);

    const badProto = validateEntityYamlBlock(schema, 'DESIGN-001', {
      id: 'DESIGN-001',
      status: 'draft',
      type: 'prototype',
      prototype: { height: '400' },
    });
    expect(badProto.some(i => i.field === 'prototype')).toBe(true);

    const missingFile = validateEntityYamlBlock(schema, 'DESIGN-001', {
      id: 'DESIGN-001',
      status: 'draft',
      type: 'prototype',
      prototype: 'examples/purchase-order-demo/prototype/not-found.html',
    }, { projectRoot: REPO_ROOT });
    expect(missingFile.some(i => i.field === 'prototype' && i.message.includes('无法访问'))).toBe(true);

    const relativeOk = validateEntityYamlBlock(schema, 'DESIGN-001', {
      id: 'DESIGN-001',
      status: 'draft',
      type: 'prototype',
      prototype: './purchase-order.html',
    }, {
      projectRoot: REPO_ROOT,
      sourceFileDir: path.join(REPO_ROOT, 'examples/purchase-order-demo/prototype'),
    });
    expect(relativeOk).toEqual([]);
  });

  it('validates swimlane-diagram on SCEN in stories', () => {
    const schema = loadEntityArtifactSchemaFile(
      path.join(REPO_ROOT, 'openspec/schemas/pd-driven'),
      'entities/stories.yaml'
    );
    const ok = validateEntityYamlBlock(schema, 'SCEN-001', {
      id: 'SCEN-001',
      status: 'draft',
      type: 'happy-path',
      trigger: '用户提交采购单',
      'main-flow': ['填写表单', '提交审批'],
      'expected-outcome': '进入审批队列',
      'swimlane-diagram': '@startuml\n|采购员|\nstart\n:提交;\n@enduml',
    });
    expect(ok).toEqual([]);

    const bad = validateEntityYamlBlock(schema, 'SCEN-001', {
      id: 'SCEN-001',
      status: 'draft',
      type: 'happy-path',
      'swimlane-diagram': 'not plantuml',
    });
    expect(bad.some(i => i.field === 'swimlane-diagram')).toBe(true);
  });

  it('validates arch / dev / test lane entity blocks', () => {
    const arch = loadEntityArtifactSchemaFile(
      path.join(REPO_ROOT, 'openspec/schemas/arch-driven'),
      'entities/architecture.yaml'
    );
    expect(
      validateEntityYamlBlock(arch, 'ARCH-001', {
        id: 'ARCH-001',
        status: 'draft',
        category: 'layering',
        description: '系统分层',
        'layering-diagram': 'flowchart TB\n  A --> B',
        'upstream-refs': ['REQ-FN-NLP-001'],
      })
    ).toEqual([]);

    const prop = loadEntityArtifactSchemaFile(
      path.join(REPO_ROOT, 'openspec/schemas/spec-driven'),
      'entities/proposal.yaml'
    );
    expect(
      validateEntityYamlBlock(prop, 'PROP-001', {
        id: 'PROP-001',
        status: 'draft',
        why: '修复 NLP 延迟',
        'what-changes': '优化路由',
        'upstream-refs': ['REQ-FN-NLP-001'],
      })
    ).toEqual([]);

    const design = loadEntityArtifactSchemaFile(
      path.join(REPO_ROOT, 'openspec/schemas/spec-driven'),
      'entities/design.yaml'
    );
    expect(
      validateEntityYamlBlock(design, 'DEV-DESIGN-001', {
        id: 'DEV-DESIGN-001',
        status: 'draft',
        capability: 'nlp-intake',
        description: 'capability 内设计',
        'data-flow-diagram': 'flowchart LR\n  A --> B',
      })
    ).toEqual([]);

    const evid = loadEntityArtifactSchemaFile(
      path.join(REPO_ROOT, 'openspec/schemas/test-driven'),
      'entities/test-evidence.yaml'
    );
    expect(
      validateEntityYamlBlock(evid, 'ACC-NLP-LATENCY', {
        id: 'ACC-NLP-LATENCY',
        status: 'pass',
        target: 'parse_latency_p95_ms <= 5000',
        measured: '3820',
        unit: 'ms',
        'related-tcs': ['TC-NLP-001'],
      })
    ).toEqual([]);
  });

  it('all lane entity schema files parse', () => {
    const lanes = ['pd-driven', 'arch-driven', 'test-driven', 'spec-driven'];
    for (const lane of lanes) {
      const entitiesDir = path.join(REPO_ROOT, 'openspec/schemas', lane, 'entities');
      if (!fs.existsSync(entitiesDir)) continue;
      const dir = path.join(REPO_ROOT, 'openspec/schemas', lane);
      for (const file of fs.readdirSync(entitiesDir)) {
        if (!file.endsWith('.yaml') || file.startsWith('_')) continue;
        expect(() => loadEntityArtifactSchemaFile(dir, `entities/${file}`)).not.toThrow();
      }
    }
  });

  it('REQ-ALG extends REQ-FN inherits detailLayout for core tier check', () => {
    const schema = loadEntityArtifactSchemaFile(
      path.join(REPO_ROOT, 'openspec/schemas/pd-driven'),
      'entities/requirements.yaml'
    );
    const issues = validateEntityYamlBlock(schema, 'REQ-ALG-NLP-001', {
      id: 'REQ-ALG-NLP-001',
      status: 'draft',
      category: 'algorithm',
      priority: 'P0',
      owner: '算法.张三',
      description: '意图识别准确率',
      'business-rules': ['准确率 >= 90%'],
      acceptance: ['ACC-NLP-INTENT'],
    }, { enforceCoreTier: true });
    expect(issues.filter(i => i.field === 'description')).toEqual([]);
  });

  it('suggestNextEntityId increments seq from template', () => {
    const schema = loadEntityArtifactSchemaFile(
      path.join(REPO_ROOT, 'openspec/schemas/pd-driven'),
      'entities/requirements.yaml'
    );
    const next = suggestNextEntityId(schema, 'REQ-FN', {
      vars: { module: 'NLP' },
      existingIds: ['REQ-FN-NLP-001', 'REQ-FN-NLP-002', 'REQ-FN-SEAT-001'],
    });
    expect(next).toBe('REQ-FN-NLP-003');
  });

  it('suggestNextEntityIdForEntity resolves type from sample id', () => {
    const schema = loadEntityArtifactSchemaFile(
      path.join(REPO_ROOT, 'openspec/schemas/pd-driven'),
      'entities/acceptance.yaml'
    );
    const next = suggestNextEntityIdForEntity(schema, 'ACC-NLP-LATENCY', {
      vars: { domain: 'NLP', subject: 'FALLBACK' },
      existingIds: ['ACC-NLP-LATENCY'],
    });
    expect(next).toBe('ACC-NLP-FALLBACK');
  });

  it('validator scans specs/**/*.mdx for entity blocks', async () => {
    const tc = await createTestChange({
      schema: 'spec-driven',
      changeType: 'm',
      extraMeta: 'scale: medium',
    });
    await tc.writeFile(
      'specs/nlp/spec.mdx',
      `---
schema: spec-driven
artifact: specs
---
## SPEC-REQ-001：解析指令

\`\`\`yaml
id: SPEC-REQ-001
status: draft
delta-op: ADDED
statement: The system SHALL parse user intent within 5s.
trace-requirement:
  - REQ-FN-NLP-001
trace-acceptance:
  - ACC-NLP-LATENCY
scenarios:
  - name: happy path
    type: happy
    spec-scen-ref: SPEC-SCEN-001
unknown-field: bad
\`\`\`
`
    );
    try {
      const issues = entitySchemaValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: {
          schema: 'spec-driven',
          'change-type': 'm',
          scale: 'medium',
          status: 'draft',
          'status-source': 'local',
        },
      });
      expect(issues.some(i => i.path.includes('specs/nlp/spec.mdx'))).toBe(true);
      expect(issues.some(i => i.message.includes('unknown-field'))).toBe(true);
    } finally {
      await tc.cleanup();
    }
  });

  it('validator flags dangling prototype path in product-design.mdx', async () => {
    const tc = await createTestChange({
      schema: 'pd-driven',
      changeType: 'l',
      extraMeta: 'scale: large',
    });
    await tc.writeFile(
      'product-design.mdx',
      `---
schema: pd-driven
artifact: product-design
---
## DESIGN-001：结账页

\`\`\`yaml
id: DESIGN-001
status: draft
type: prototype
description: 结账
prototype: examples/missing-demo/prototype/checkout.html
\`\`\`
`
    );
    try {
      const issues = entitySchemaValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: {
          schema: 'pd-driven',
          'change-type': 'l',
          scale: 'large',
          status: 'draft',
          'status-source': 'local',
        },
      });
      expect(issues.some(i => i.message.includes('无法访问'))).toBe(true);
    } finally {
      await tc.cleanup();
    }
  });

  it('validator flags unknown field in acceptance.mdx entity', async () => {
    const tc = await createTestChange({
      schema: 'pd-driven',
      changeType: 'm',
      extraMeta: 'scale: medium',
    });
    await tc.writeFile(
      'acceptance.mdx',
      `---
schema: pd-driven
artifact: acceptance
---
## ACC-TEST-001：测试

\`\`\`yaml
id: ACC-TEST-001
status: draft
type: performance
unknown-field: oops
expr: x <= 1
metric: x
target: "1"
measurement: benchmark
dataset: d
baseline: b
requirements:
  - REQ-FN-NLP-001
\`\`\`
`
    );
    try {
      const issues = entitySchemaValidator.run({
        changeDir: tc.changeDir,
        projectRoot: tc.projectRoot,
        metadata: {
          schema: 'pd-driven',
          'change-type': 'm',
          scale: 'medium',
          status: 'draft',
          'status-source': 'local',
        },
      });
      expect(issues.some(i => i.message.includes('unknown-field'))).toBe(true);
    } finally {
      await tc.cleanup();
    }
  });
});
