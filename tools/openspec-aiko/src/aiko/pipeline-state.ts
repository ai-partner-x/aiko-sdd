/**
 * Dev 包执行流水线状态（流程状态 SSoT）。
 *
 * 与 tasks.md 勾选（任务状态）分离：AI 不得手改 node/history，仅 gate 脚本推进。
 */

import * as fs from 'node:fs';

import { parse as parseYaml } from 'yaml';

import { resolveNamedArtifactFile } from './artifact-sources.js';

export const PIPELINE_NODE_ORDER = [
  'dor',
  'impl',
  'tdd',
  'e2e_gen',
  'e2e_run',
  'evidence',
  'ready',
] as const;

export type PipelineNode = (typeof PIPELINE_NODE_ORDER)[number];

export interface PipelineHistoryEntry {
  node: PipelineNode;
  at: string;
  by: string;
  gate?: string;
  exit?: number;
}

export interface PipelineConfig {
  node: PipelineNode;
  history: PipelineHistoryEntry[];
  demo?: string;
  'e2e-gate'?: string;
}

export interface TaskSectionStats {
  open: number;
  done: number;
}

const NODE_INDEX = new Map<string, number>(
  PIPELINE_NODE_ORDER.map((n, i) => [n, i])
);

export function isPipelineNode(value: string): value is PipelineNode {
  return NODE_INDEX.has(value);
}

export function nodeIndex(node: PipelineNode): number {
  return NODE_INDEX.get(node) ?? -1;
}

export function minNodeForSection(section: number): PipelineNode | null {
  switch (section) {
    case 1:
      return 'impl';
    case 2:
      return 'tdd';
    case 3:
      return 'e2e_gen';
    case 4:
      return 'e2e_run';
    case 5:
      return 'evidence';
    default:
      return null;
  }
}

export function minNodeWhenSectionComplete(section: number): PipelineNode | null {
  switch (section) {
    case 1:
      return 'tdd';
    case 2:
      return 'e2e_gen';
    case 3:
      return 'e2e_run';
    case 4:
      return 'evidence';
    case 5:
      return 'ready';
    default:
      return null;
  }
}

export function parseTaskSections(content: string): Map<number, TaskSectionStats> {
  const sections = new Map<number, TaskSectionStats>();
  let current: number | null = null;

  for (const line of content.split('\n')) {
    const heading = line.match(/^##\s+(\d+)\./);
    if (heading) {
      current = Number.parseInt(heading[1]!, 10);
      if (!sections.has(current)) {
        sections.set(current, { open: 0, done: 0 });
      }
      continue;
    }
    if (current === null) continue;
    const stats = sections.get(current)!;
    if (/^\s*[-*+]\s+\[ \]/.test(line)) stats.open += 1;
    if (/^\s*[-*+]\s+\[x\]/i.test(line)) stats.done += 1;
  }

  return sections;
}

export function sectionHasCheckboxes(stats: TaskSectionStats | undefined): boolean {
  if (!stats) return false;
  return stats.open + stats.done > 0;
}

export function sectionComplete(stats: TaskSectionStats | undefined): boolean {
  if (!stats) return true;
  if (stats.open > 0) return false;
  if (!sectionHasCheckboxes(stats)) return true;
  return stats.done > 0;
}

export function readRawOpenspecYaml(changeDir: string): Record<string, unknown> {
  const file = `${changeDir}/.openspec.yaml`;
  const raw = fs.readFileSync(file, 'utf-8');
  const parsed = parseYaml(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {};
  }
  return parsed as Record<string, unknown>;
}

export function readPipelineConfig(changeDir: string): PipelineConfig | null {
  const meta = readRawOpenspecYaml(changeDir);
  const aiko = meta.aiko;
  if (!aiko || typeof aiko !== 'object' || Array.isArray(aiko)) return null;
  const pipeline = (aiko as Record<string, unknown>).pipeline;
  if (!pipeline || typeof pipeline !== 'object' || Array.isArray(pipeline)) return null;

  const p = pipeline as Record<string, unknown>;
  const node = typeof p.node === 'string' && isPipelineNode(p.node) ? p.node : 'dor';
  const historyRaw = Array.isArray(p.history) ? p.history : [];
  const history: PipelineHistoryEntry[] = [];

  for (const item of historyRaw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const h = item as Record<string, unknown>;
    if (typeof h.node !== 'string' || !isPipelineNode(h.node)) continue;
    if (typeof h.at !== 'string' || typeof h.by !== 'string') continue;
    history.push({
      node: h.node,
      at: h.at,
      by: h.by,
      gate: typeof h.gate === 'string' ? h.gate : undefined,
      exit: typeof h.exit === 'number' ? h.exit : undefined,
    });
  }

  return {
    node,
    history,
    demo: typeof p.demo === 'string' ? p.demo : undefined,
    'e2e-gate': typeof p['e2e-gate'] === 'string' ? p['e2e-gate'] : undefined,
  };
}

export function readTasksContent(changeDir: string): string | null {
  const tasks = resolveNamedArtifactFile(changeDir, 'tasks');
  if (!tasks) return null;
  try {
    return fs.readFileSync(tasks.absPath, 'utf-8');
  } catch {
    return null;
  }
}

export function hasE2eRunGateSuccess(history: PipelineHistoryEntry[]): boolean {
  return history.some(
    (h) => h.node === 'e2e_run' && h.exit === 0 && typeof h.gate === 'string' && h.gate.length > 0
  );
}

export function assertAdvanceAllowed(
  from: PipelineNode,
  to: PipelineNode
): string | null {
  const fromIdx = nodeIndex(from);
  const toIdx = nodeIndex(to);
  if (toIdx < 0 || fromIdx < 0) return `非法 pipeline 节点`;
  if (toIdx === fromIdx) return null;
  if (toIdx !== fromIdx + 1) {
    return `不允许从 "${from}" 跳到 "${to}"，只能顺序前进一个节点`;
  }
  return null;
}

export function prerequisitesForAdvance(
  to: PipelineNode,
  sections: Map<number, TaskSectionStats>,
  history: PipelineHistoryEntry[]
): string | null {
  switch (to) {
    case 'impl':
      return null;
    case 'tdd':
      return sectionComplete(sections.get(1))
        ? null
        : '§1 实现任务尚未全部勾选完成，不能进入 tdd';
    case 'e2e_gen':
      return sectionComplete(sections.get(2))
        ? null
        : '§2 能力验证（TDD）尚未全部完成，不能进入 e2e_gen';
    case 'e2e_run':
      return sectionComplete(sections.get(3))
        ? null
        : '§3 验收测试脚本尚未全部完成，不能进入 e2e_run';
    case 'evidence':
      if (!sectionComplete(sections.get(4))) {
        return '§4 执行验收 E2E 尚未全部完成，不能进入 evidence';
      }
      if (!hasE2eRunGateSuccess(history)) {
        return '缺少 e2e_run 成功 gate 记录，不能进入 evidence';
      }
      return null;
    case 'ready':
      return sectionComplete(sections.get(5))
        ? null
        : '§5 回填证据尚未全部完成，不能进入 ready';
    default:
      return null;
  }
}

export function gateRequiredForAdvance(to: PipelineNode): 'validate' | 'e2e' | null {
  switch (to) {
    case 'impl':
      return 'validate';
    case 'e2e_run':
      return 'e2e';
    default:
      return null;
  }
}
