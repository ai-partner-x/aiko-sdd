/**
 * Map workflow profile section keys → tasks.md section numbers.
 * Keys from openspec/workflow-vocabulary.yaml#sections.
 */

import type { WorkflowProfileConfig } from './workflow-config.js';
import { readWorkflowConfigSync } from './workflow-config.js';

export const SECTION_KEY_TO_TASK_SECTION: Readonly<Record<string, number>> = {
  impl: 1,
  tdd: 2,
  'e2e-gen': 3,
  'e2e-run': 4,
  evidence: 5,
};

const DEFAULT_TASK_SECTIONS = [1, 2, 3, 4, 5] as const;

/**
 * Task section numbers (1–5) active for a workflow profile.
 * Missing profile or empty sections → full pipeline (1–5).
 */
export function activeTaskSectionsForProfile(
  profile: WorkflowProfileConfig | undefined
): readonly number[] {
  const keys = profile?.sections;
  if (!Array.isArray(keys) || keys.length === 0) {
    return DEFAULT_TASK_SECTIONS;
  }
  const nums = keys
    .map((k) => SECTION_KEY_TO_TASK_SECTION[k])
    .filter((n): n is number => typeof n === 'number');
  return nums.length > 0 ? nums : DEFAULT_TASK_SECTIONS;
}

/**
 * Resolve active task sections from change metadata workflowProfile + project config.
 */
export function activeTaskSectionsForChange(
  projectRoot: string,
  workflowProfileName: string | undefined
): readonly number[] {
  if (!workflowProfileName) return DEFAULT_TASK_SECTIONS;
  const cfg = readWorkflowConfigSync(projectRoot);
  const profile = cfg.workflowProfiles[workflowProfileName];
  return activeTaskSectionsForProfile(profile);
}

/**
 * Pipeline node path for profile (xs skips e2e nodes).
 */
export function pipelineNodesForProfile(
  profile: WorkflowProfileConfig | undefined
): readonly string[] {
  const sectionKeys = profile?.sections;
  if (!Array.isArray(sectionKeys) || sectionKeys.length === 0) {
    return ['dor', 'impl', 'tdd', 'e2e_gen', 'e2e_run', 'evidence', 'ready'];
  }
  const hasE2e =
    sectionKeys.includes('e2e-gen') || sectionKeys.includes('e2e-run');
  const hasEvidence = sectionKeys.includes('evidence');
  const nodes: string[] = ['dor', 'impl', 'tdd'];
  if (hasE2e) nodes.push('e2e_gen', 'e2e_run');
  if (hasEvidence) nodes.push('evidence');
  nodes.push('ready');
  return nodes;
}

export function isTaskSectionActive(
  section: number,
  activeSections: readonly number[]
): boolean {
  return activeSections.includes(section);
}
