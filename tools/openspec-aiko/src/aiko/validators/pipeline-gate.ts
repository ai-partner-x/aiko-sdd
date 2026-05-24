/**
 * Pipeline-Gate Validator: 流程状态与 tasks 勾选一致性（防 AI 绕过）。
 *
 * 仅当 dev 包 .openspec.yaml 含 aiko.pipeline 时启用。
 */

import * as path from 'node:path';

import type { ValidationIssue } from '../../core/validation/types.js';
import { isDevSchema } from '../index.js';
import { AIKO_MESSAGES } from '../messages.js';
import {
  minNodeForSection,
  minNodeWhenSectionComplete,
  nodeIndex,
  parseTaskSections,
  readPipelineConfig,
  readTasksContent,
  sectionComplete,
  sectionHasCheckboxes,
  type PipelineNode,
  hasE2eRunGateSuccess,
} from '../pipeline-state.js';
import { activeTaskSectionsForChange, isTaskSectionActive } from '../workflow-sections.js';
import type { AikoValidator, ValidatorContext } from '../validator-types.js';

function compareNode(current: PipelineNode, minimum: PipelineNode): boolean {
  return nodeIndex(current) >= nodeIndex(minimum);
}

export const pipelineGateValidator: AikoValidator = {
  id: 'pipeline-gate',
  description:
    '校验 dev 包 aiko.pipeline 流程状态与 tasks §1–§5 勾选一致，防止跳过 validate/TDD/E2E 直接勾 task。',
  enabled(ctx: ValidatorContext): boolean {
    if (!isDevSchema(ctx.metadata.schema)) return false;
    return readPipelineConfig(ctx.changeDir) !== null;
  },
  run({ changeDir, projectRoot, metadata }: ValidatorContext): ValidationIssue[] {
    const pipeline = readPipelineConfig(changeDir);
    if (!pipeline) return [];

    const tasksContent = readTasksContent(changeDir);
    if (!tasksContent) {
      return [
        {
          level: 'ERROR',
          path: '.openspec.yaml',
          message: AIKO_MESSAGES.PIPELINE_TASKS_MISSING,
        },
      ];
    }

    const projRoot =
      projectRoot ?? path.resolve(changeDir, '..', '..', '..');
    const activeSections = activeTaskSectionsForChange(
      projRoot,
      metadata.workflowProfile
    );
    const e2eInScope = isTaskSectionActive(4, activeSections);

    const sections = parseTaskSections(tasksContent);
    const issues: ValidationIssue[] = [];
    const current = pipeline.node;

    for (const section of [1, 2, 3, 4, 5]) {
      if (!isTaskSectionActive(section, activeSections)) continue;

      const stats = sections.get(section);
      if (!stats || !sectionHasCheckboxes(stats)) continue;

      const minActive = minNodeForSection(section);
      if (minActive && stats.done > 0 && !compareNode(current, minActive)) {
        issues.push({
          level: 'ERROR',
          path: 'tasks.mdx',
          message: AIKO_MESSAGES.PIPELINE_SECTION_AHEAD(current, section, minActive),
        });
      }

      const minWhenDone = minNodeWhenSectionComplete(section, activeSections);
      if (minWhenDone && sectionComplete(stats) && !compareNode(current, minWhenDone)) {
        issues.push({
          level: 'ERROR',
          path: '.openspec.yaml',
          message: AIKO_MESSAGES.PIPELINE_SECTION_COMPLETE_BEHIND(
            current,
            section,
            minWhenDone
          ),
        });
      }
    }

    if (
      e2eInScope &&
      sectionComplete(sections.get(4)) &&
      !hasE2eRunGateSuccess(pipeline.history)
    ) {
      issues.push({
        level: 'ERROR',
        path: '.openspec.yaml',
        message: AIKO_MESSAGES.PIPELINE_E2E_GATE_MISSING,
      });
    }

    if (current === 'ready' && pipeline.history.at(-1)?.node !== 'ready') {
      issues.push({
        level: 'ERROR',
        path: '.openspec.yaml',
        message: AIKO_MESSAGES.PIPELINE_READY_WITHOUT_HISTORY,
      });
    }

    const last = pipeline.history.at(-1);
    if (last && last.node !== current) {
      issues.push({
        level: 'WARNING',
        path: '.openspec.yaml',
        message: AIKO_MESSAGES.PIPELINE_NODE_HISTORY_MISMATCH(current, last.node),
      });
    }

    return issues;
  },
};
