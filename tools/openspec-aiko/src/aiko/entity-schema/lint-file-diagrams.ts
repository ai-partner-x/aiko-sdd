/**
 * 扫描单个 .md/.mdx 文件中的 diagram 字段与 fenced 块。
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

import { parse as parseYaml } from 'yaml';

import { loadEntityArtifactSchemaForArtifact } from './load.js';
import type { EntityArtifactSchema } from './types.js';
import { extractEntityYamlBlocks } from './validate-block.js';
import {
  type DiagramKind,
  type DiagramLintIssue,
  lintDiagramSource,
} from './diagram-lint.js';

export interface FileDiagramLintResult {
  filePath: string;
  issues: Array<{
    kind: DiagramKind;
    fieldKey: string;
    line: number;
    entityId?: string;
    message: string;
    hint?: string;
  }>;
}

const FENCED_DIAGRAM_RE = /^```(plantuml|puml|mermaid)\s*$/i;
const PLANTUML_BLOCK_RE = /^<PlantUML>\s*$/i;

function parseFrontmatter(content: string): { schema?: string; artifact?: string } {
  const m = content.match(/^---\n([\s\S]*?)\n---/);
  if (!m) {
    return {};
  }
  try {
    const data = parseYaml(m[1]) as Record<string, unknown>;
    return {
      schema: typeof data.schema === 'string' ? data.schema.replace(/\.ya?ml$/, '') : undefined,
      artifact: typeof data.artifact === 'string' ? data.artifact : undefined,
    };
  } catch {
    return {};
  }
}

function inferArtifactId(filePath: string, artifact?: string): string {
  if (artifact) {
    return artifact;
  }
  const base = path.basename(filePath);
  if (/^spec\.mdx?$/i.test(base)) {
    return 'specs';
  }
  return base.replace(/\.mdx?$/i, '');
}

function pushIssues(
  out: FileDiagramLintResult['issues'],
  kind: DiagramKind,
  fieldKey: string,
  line: number,
  entityId: string | undefined,
  lintIssues: DiagramLintIssue[]
): void {
  for (const li of lintIssues) {
    out.push({
      kind,
      fieldKey,
      line: li.line ?? line,
      entityId,
      message: li.message,
      hint: li.hint,
    });
  }
}

function lintEntityYamlBlocks(
  content: string,
  entitySchema: EntityArtifactSchema | null,
  out: FileDiagramLintResult['issues']
): void {
  for (const block of extractEntityYamlBlocks(content)) {
    for (const [fieldKey, value] of Object.entries(block.data)) {
      const def = entitySchema?.fields[fieldKey];
      const kind: DiagramKind | null =
        def?.type === 'plantuml' ? 'plantuml' : def?.type === 'mermaid' ? 'mermaid' : null;
      if (!kind) {
        continue;
      }
      const source = typeof value === 'string' ? value : '';
      pushIssues(out, kind, fieldKey, block.line, block.entityId, lintDiagramSource(kind, source));
    }
  }
}

function lintFencedAndInlineBlocks(content: string, out: FileDiagramLintResult['issues']): void {
  const lines = content.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const fenced = lines[i].match(FENCED_DIAGRAM_RE);
    if (fenced) {
      const lang = fenced[1].toLowerCase();
      const kind: DiagramKind = lang === 'mermaid' ? 'mermaid' : 'plantuml';
      const body: string[] = [];
      let j = i + 1;
      while (j < lines.length && !/^```\s*$/.test(lines[j].trim())) {
        body.push(lines[j]);
        j++;
      }
      if (j >= lines.length) {
        continue;
      }
      pushIssues(out, kind, `\`\`\`${lang}`, i + 1, undefined, lintDiagramSource(kind, body.join('\n')));
      i = j;
      continue;
    }

    if (PLANTUML_BLOCK_RE.test(lines[i].trim())) {
      const body: string[] = [];
      let j = i + 1;
      while (j < lines.length && !/^<\/PlantUML>\s*$/i.test(lines[j].trim())) {
        body.push(lines[j]);
        j++;
      }
      if (j >= lines.length) {
        continue;
      }
      pushIssues(out, 'plantuml', '<PlantUML>', i + 1, undefined, lintDiagramSource('plantuml', body.join('\n')));
      i = j;
    }
  }
}

export function lintDiagramFieldsInFile(
  filePath: string,
  projectRoot?: string
): FileDiagramLintResult {
  const content = fs.readFileSync(filePath, 'utf-8');
  const issues: FileDiagramLintResult['issues'] = [];
  const fm = parseFrontmatter(content);
  const schemaName = fm.schema ?? 'pd-driven';
  const artifactId = inferArtifactId(filePath, fm.artifact);

  let entitySchema: EntityArtifactSchema | null = null;
  try {
    entitySchema = loadEntityArtifactSchemaForArtifact(schemaName, artifactId, projectRoot);
  } catch {
    entitySchema = null;
  }

  lintEntityYamlBlocks(content, entitySchema, issues);
  lintFencedAndInlineBlocks(content, issues);

  return { filePath, issues };
}

export function formatFileDiagramLintReport(result: FileDiagramLintResult): string {
  if (result.issues.length === 0) {
    return '';
  }
  const rel = path.basename(result.filePath);
  const lines = result.issues.map(i => {
    const entity = i.entityId ? `[${i.entityId}] ` : '';
    const hint = i.hint ? ` → ${i.hint}` : '';
    return `- ${rel}:${i.line} ${entity}${i.kind} "${i.fieldKey}": ${i.message}${hint}`;
  });
  return [`Diagram lint 发现 ${result.issues.length} 处问题，请立即修正:`, ...lines].join('\n');
}
