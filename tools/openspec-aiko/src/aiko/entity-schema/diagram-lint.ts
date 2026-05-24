/**
 * PlantUML / Mermaid 源码 lint（静态规则 + 可选 CLI 渲染校验）。
 */

import { execFile } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export type DiagramKind = 'plantuml' | 'mermaid';

export interface DiagramLintIssue {
  message: string;
  /** 1-based line in diagram source */
  line?: number;
  /** auto-fix hint */
  hint?: string;
}

const MERMAID_HEADER_RE =
  /^(?:%%\{[\s\S]*?\}%%\s*)?(?:graph\s+(?:TB|BT|RL|LR|TD)|flowchart\s+(?:TB|BT|RL|LR|TD)|sequenceDiagram|classDiagram|stateDiagram-v2|stateDiagram|erDiagram|journey|gantt|pie(?:\s+\w+)?|gitGraph|C4Context|C4Container|C4Component|C4Dynamic|C4Deployment|mindmap|timeline|quadrantChart|sankey-beta|xychart-beta|block-beta|architecture-beta)/i;

function lineNumber(source: string, index: number): number {
  return source.slice(0, index).split('\n').length;
}

function firstNonEmptyLine(source: string): { text: string; line: number } | null {
  const lines = source.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (trimmed && !trimmed.startsWith("'")) {
      return { text: trimmed, line: i + 1 };
    }
  }
  return null;
}

export function lintPlantumlSource(source: string): DiagramLintIssue[] {
  const issues: DiagramLintIssue[] = [];
  const trimmed = source.trim();
  if (!trimmed) {
    return [{ message: 'PlantUML 源码为空。' }];
  }

  if (/```/.test(trimmed)) {
    issues.push({
      message: 'PlantUML 字段内不要包 markdown 代码围栏 ```。',
      hint: '只写 @startuml…@enduml 正文，不要外层 ```。',
    });
  }

  const startUml = trimmed.match(/@startuml\b/i);
  const startPlain = trimmed.match(/@start\b(?!uml)/i);
  if (!startUml && !startPlain) {
    issues.push({
      message: 'PlantUML 必须以 @startuml 或 @start 开头。',
      hint: '示例: @startuml\\n|角色|\\nstart\\n:步骤;\\n@enduml',
      line: 1,
    });
    return issues;
  }

  const hasEndUml = /@enduml\b/i.test(trimmed);
  const hasEndPlain = /@end\b(?!uml)/i.test(trimmed);
  if (startUml && !hasEndUml) {
    issues.push({
      message: 'PlantUML 缺少 @enduml 结束标记。',
      hint: '在末尾补上 @enduml。',
    });
  }
  if (startPlain && !startUml && !hasEndPlain) {
    issues.push({
      message: 'PlantUML 缺少 @end 结束标记。',
      hint: '在末尾补上 @end。',
    });
  }

  const startName = trimmed.match(/@startuml\s+(\S+)/i)?.[1];
  const endName = trimmed.match(/@enduml\s+(\S+)/i)?.[1];
  if (startName && endName && startName !== endName) {
    issues.push({
      message: `@startuml ${startName} 与 @enduml ${endName} 名称不一致。`,
      hint: `统一为 @enduml ${startName} 或去掉名称只用 @enduml。`,
    });
  }

  if (/\|[^|\n]+\|[^|\n;:\s]/.test(trimmed)) {
    issues.push({
      message: '泳道语法可疑：|角色| 后应换行写 start/活动，不要同一行拼接。',
      hint: '正确: |采购员|\\nstart\\n:提交表单;',
    });
  }

  if (/@startuml[\s\S]*@startuml/i.test(trimmed.replace(/^[\s\S]*?@startuml/i, ''))) {
    issues.push({ message: 'PlantUML 内出现多个 @startuml，通常只需一个图块。' });
  }

  if (/^(graph|flowchart|sequenceDiagram)\b/m.test(trimmed)) {
    issues.push({
      message: 'PlantUML 字段中混入了 Mermaid 语法（flowchart/sequenceDiagram 等）。',
      hint: 'Mermaid 应写在 type: mermaid 字段或 ```mermaid 块中。',
      line: firstNonEmptyLine(trimmed)?.line,
    });
  }

  return issues;
}

export function lintMermaidSource(source: string): DiagramLintIssue[] {
  const issues: DiagramLintIssue[] = [];
  const trimmed = source.trim();
  if (!trimmed) {
    return [{ message: 'Mermaid 源码为空。' }];
  }

  if (/```/.test(trimmed)) {
    issues.push({
      message: 'Mermaid 字段内不要包 markdown 代码围栏 ```。',
      hint: '只写 flowchart/sequenceDiagram 等正文。',
    });
  }

  if (/@startuml|@start\b/i.test(trimmed)) {
    issues.push({
      message: 'Mermaid 字段中混入了 PlantUML 语法（@startuml）。',
      hint: 'PlantUML 应写在 type: plantuml 字段或 <PlantUML> 块中。',
    });
  }

  const first = firstNonEmptyLine(trimmed);
  if (!first) {
    return [{ message: 'Mermaid 源码为空。' }];
  }

  if (!MERMAID_HEADER_RE.test(first.text)) {
    issues.push({
      message: `Mermaid 首行必须是合法 diagram 类型，当前: "${first.text.slice(0, 60)}"。`,
      hint: '常见: flowchart TB / sequenceDiagram / stateDiagram-v2 / erDiagram',
      line: first.line,
    });
  }

  if (/\t/.test(trimmed)) {
    issues.push({
      message: 'Mermaid 源码含 Tab 字符，建议改为空格缩进。',
      hint: '将 \\t 替换为 2 或 4 个空格。',
    });
  }

  const subgraphCount = (trimmed.match(/\bsubgraph\b/gi) ?? []).length;
  const endCount = (trimmed.match(/\bend\b/gi) ?? []).length;
  if (subgraphCount > 0 && endCount < subgraphCount) {
    issues.push({
      message: `Mermaid subgraph/end 不配对（subgraph ${subgraphCount} 个，end ${endCount} 个）。`,
      hint: '每个 subgraph 块末尾要有对应的 end。',
    });
  }

  if (/^sequenceDiagram/m.test(trimmed) && !/(->>|-->>|participant|actor)/m.test(trimmed)) {
    issues.push({
      message: 'sequenceDiagram 缺少消息线或 participant 定义。',
      hint: '至少写 participant A 与 A->>B: 消息，或带箭头语法。',
      line: first.line,
    });
  }

  const stack: string[] = [];
  const pairs: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '(' || ch === '[' || ch === '{') {
      stack.push(ch);
    } else if (ch === ')' || ch === ']' || ch === '}') {
      const open = stack.pop();
      if (!open || pairs[open] !== ch) {
        issues.push({
          message: `Mermaid 括号/方括号不配对（位置约第 ${lineNumber(trimmed, i)} 行）。`,
          hint: '检查节点标签 []、() 是否成对闭合。',
          line: lineNumber(trimmed, i),
        });
        break;
      }
    }
  }
  if (stack.length > 0) {
    issues.push({
      message: 'Mermaid 存在未闭合的括号/方括号。',
      hint: '补全缺失的 ) ] }。',
    });
  }

  return issues;
}

export function lintDiagramSource(kind: DiagramKind, source: string): DiagramLintIssue[] {
  return kind === 'plantuml' ? lintPlantumlSource(source) : lintMermaidSource(source);
}

async function lintPlantumlWithCli(source: string): Promise<DiagramLintIssue[]> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aiko-puml-lint-'));
  const pumlPath = path.join(tmpDir, 'lint.puml');
  try {
    const normalized = source.trim().match(/@start/i) ? source.trim() : `@startuml\n${source.trim()}\n@enduml`;
    fs.writeFileSync(pumlPath, `${normalized}\n`, 'utf-8');
    const jar = process.env.AIKO_PLANTUML_JAR;
    if (jar && fs.existsSync(jar)) {
      await execFileAsync('java', ['-jar', jar, '-checkonly', pumlPath], { timeout: 30_000 });
    } else {
      await execFileAsync('plantuml', ['-checkonly', pumlPath], { timeout: 30_000 });
    }
    return [];
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return [{
      message: `PlantUML CLI 校验失败: ${msg.split('\n')[0]}`,
      hint: '修正语法后重跑 openspec validate 或 diagram lint hook。',
    }];
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

export async function lintDiagramSourceAsync(
  kind: DiagramKind,
  source: string,
  opts: { renderCheck?: boolean } = {}
): Promise<DiagramLintIssue[]> {
  const staticIssues = lintDiagramSource(kind, source);
  if (staticIssues.length > 0 || !opts.renderCheck || kind !== 'plantuml') {
    return staticIssues;
  }
  if (process.env.AIKO_DIAGRAM_LINT_RENDER === '0') {
    return staticIssues;
  }
  try {
    const cliIssues = await lintPlantumlWithCli(source);
    return [...staticIssues, ...cliIssues];
  } catch {
    return staticIssues;
  }
}

export function formatDiagramLintMessage(
  kind: DiagramKind,
  fieldKey: string,
  issues: DiagramLintIssue[]
): string {
  const label = kind === 'plantuml' ? 'PlantUML' : 'Mermaid';
  const parts = issues.map(i => {
    const loc = i.line ? `（约第 ${i.line} 行）` : '';
    const hint = i.hint ? ` → ${i.hint}` : '';
    return `${label} 字段 "${fieldKey}"${loc}: ${i.message}${hint}`;
  });
  return parts.join('\n');
}
