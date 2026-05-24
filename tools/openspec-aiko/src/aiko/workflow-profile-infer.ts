/**
 * Infer workflowProfile / default gitPath from change metadata (openspec/config.yaml SSOT).
 */

import type { AikoChangeTypeValue } from './change-metadata.aiko.js';
import { readWorkflowConfigSync } from './workflow-config.js';

export type WorkflowProfileName =
  | 'new-feature-s'
  | 'defect-xs'
  | 'docs-chore'
  | 'refactor-tech'
  | 'strategy-l';

/**
 * Map change-type (+ optional schema hint) → config workflowProfiles key.
 *
 * m 档无独立 profile，与 l 档共用 strategy-l（四包全开）。
 */
export function inferWorkflowProfile(
  schemaName: string,
  changeType: AikoChangeTypeValue
): WorkflowProfileName | undefined {
  if (schemaName === 'pd-driven' || schemaName === 'test-driven') {
    switch (changeType) {
      case 'xs':
        return undefined;
      case 's':
        return 'new-feature-s';
      case 'tech':
        return undefined;
      case 'm':
      case 'l':
        return 'strategy-l';
      default:
        return 'new-feature-s';
    }
  }

  if (schemaName === 'arch-driven') {
    return changeType === 'tech' ? 'refactor-tech' : 'strategy-l';
  }

  if (schemaName === 'spec-driven' || schemaName.startsWith('spec-driven-')) {
    switch (changeType) {
      case 'xs':
        return 'defect-xs';
      case 's':
        return 'new-feature-s';
      case 'tech':
        return 'refactor-tech';
      case 'm':
      case 'l':
        return 'strategy-l';
      default:
        return 'new-feature-s';
    }
  }

  return undefined;
}

/** Default gitPath from config when workflow profiles are enabled. */
export function readDefaultGitPath(projectRoot: string): string | undefined {
  const cfg = readWorkflowConfigSync(projectRoot);
  if (!cfg.enabled) return undefined;
  return cfg.defaultGitPath ?? undefined;
}

/** Whether to auto-inject workflowProfile on new changes. */
export function isWorkflowAutoProfileEnabled(projectRoot: string): boolean {
  return readWorkflowConfigSync(projectRoot).enabled;
}

/**
 * Build workflow fields for new / updated change metadata.
 */
export function buildWorkflowMetadataFields(
  projectRoot: string,
  schemaName: string,
  changeType: AikoChangeTypeValue
): { workflowProfile?: WorkflowProfileName; gitPath?: string } {
  if (!isWorkflowAutoProfileEnabled(projectRoot)) {
    return {};
  }
  const workflowProfile = inferWorkflowProfile(schemaName, changeType);
  const gitPath = readDefaultGitPath(projectRoot);
  return {
    ...(workflowProfile ? { workflowProfile } : {}),
    ...(gitPath ? { gitPath } : {}),
  };
}
