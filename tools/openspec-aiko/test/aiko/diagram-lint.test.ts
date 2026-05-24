import { describe, expect, it } from 'vitest';

import {
  lintMermaidSource,
  lintPlantumlSource,
} from '../../src/aiko/entity-schema/diagram-lint.js';
import { lintDiagramFieldsInFile } from '../../src/aiko/entity-schema/lint-file-diagrams.js';
import { validateEntityYamlBlock } from '../../src/aiko/entity-schema/validate-block.js';
import { loadEntityArtifactSchemaFile } from '../../src/aiko/entity-schema/load.js';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

describe('diagram lint', () => {
  it('flags PlantUML missing @enduml', () => {
    const issues = lintPlantumlSource('@startuml\nstart\n:步骤;\n');
    expect(issues.some(i => i.message.includes('@enduml'))).toBe(true);
  });

  it('flags Mermaid invalid header', () => {
    const issues = lintMermaidSource('not-a-diagram\nA --> B');
    expect(issues.some(i => i.message.includes('首行'))).toBe(true);
  });

  it('flags language mix in yaml entity block', () => {
    const repoRoot = path.resolve(import.meta.dirname, '../../../..');
    const schema = loadEntityArtifactSchemaFile(
      path.join(repoRoot, 'openspec/schemas/pd-driven'),
      'entities/stories.yaml'
    );
    const issues = validateEntityYamlBlock(schema, 'SCEN-001', {
      id: 'SCEN-001',
      status: 'draft',
      type: 'happy-path',
      'swimlane-diagram': 'flowchart TB\nA --> B',
    });
    expect(issues.some(i => i.field === 'swimlane-diagram')).toBe(true);
  });

  it('lints fenced mermaid in temp mdx file', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aiko-diag-'));
    const file = path.join(tmp, 'architecture.mdx');
    fs.writeFileSync(
      file,
      `---
schema: arch-driven
artifact: architecture
---
## ARCH-001：分层

\`\`\`yaml
id: ARCH-001
status: draft
category: layering
description: test
layering-diagram: flowchart TB\\n  A --> B
\`\`\`

\`\`\`mermaid
not-valid-header
\`\`\`
`,
      'utf-8'
    );
    try {
      const repoRoot = path.resolve(import.meta.dirname, '../../../..');
      const result = lintDiagramFieldsInFile(file, repoRoot);
      expect(result.issues.length).toBeGreaterThan(0);
      expect(result.issues.some(i => i.fieldKey.includes('mermaid'))).toBe(true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
