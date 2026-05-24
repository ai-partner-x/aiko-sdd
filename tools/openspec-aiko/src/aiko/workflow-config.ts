/**
 * Workflow profile / gitPath SSOT reader (openspec/config.yaml#aiko).
 *
 * Config shape validated by scripts/lib/workflow-atom-registry.mjs at CI time.
 * Runtime validators use this module for change-level workflowProfile / gitPath checks.
 */

import { promises as fs } from 'node:fs';
import * as fsSync from 'node:fs';
import * as path from 'node:path';
import { parse as parseYaml } from 'yaml';

export interface WorkflowProfileConfig {
  tier?: string;
  packages?: string[];
  bundle?: string;
  sections?: string[];
  tests?: string[];
  gates?: string[];
  'ready-at'?: string;
  archive?: string;
  pipeline?: string;
}

export interface GitPathConfig {
  stages?: string[];
  merges?: Record<string, string[]>;
}

export interface WorkflowConfig {
  /** True when aiko.workflowProfiles is a non-empty object. */
  enabled: boolean;
  defaultGitPath: string | null;
  workflowProfiles: Record<string, WorkflowProfileConfig>;
  gitPaths: Record<string, GitPathConfig>;
}

const EMPTY: WorkflowConfig = {
  enabled: false,
  defaultGitPath: null,
  workflowProfiles: {},
  gitPaths: {},
};

function parseWorkflowConfig(raw: unknown): WorkflowConfig {
  if (!raw || typeof raw !== 'object') return EMPTY;

  const aiko = (raw as { aiko?: unknown }).aiko;
  if (!aiko || typeof aiko !== 'object') return EMPTY;

  const block = aiko as {
    workflowProfiles?: unknown;
    gitPaths?: unknown;
    project?: { defaultGitPath?: unknown };
  };

  const workflowProfiles =
    block.workflowProfiles && typeof block.workflowProfiles === 'object'
      ? (block.workflowProfiles as Record<string, WorkflowProfileConfig>)
      : {};

  const gitPaths =
    block.gitPaths && typeof block.gitPaths === 'object'
      ? (block.gitPaths as Record<string, GitPathConfig>)
      : {};

  const defaultGitPath =
    typeof block.project?.defaultGitPath === 'string' && block.project.defaultGitPath.length > 0
      ? block.project.defaultGitPath
      : null;

  return {
    enabled: Object.keys(workflowProfiles).length > 0,
    defaultGitPath,
    workflowProfiles,
    gitPaths,
  };
}

function resolveConfigPath(projectRoot: string): string | null {
  const yamlPath = path.join(projectRoot, 'openspec', 'config.yaml');
  if (fsSync.existsSync(yamlPath)) return yamlPath;
  const ymlPath = path.join(projectRoot, 'openspec', 'config.yml');
  if (fsSync.existsSync(ymlPath)) return ymlPath;
  return null;
}

/**
 * Sync read workflow config (validators hot path).
 */
export function readWorkflowConfigSync(projectRoot: string): WorkflowConfig {
  const configPath = resolveConfigPath(projectRoot);
  if (!configPath) return EMPTY;

  try {
    const content = fsSync.readFileSync(configPath, 'utf-8');
    const raw = parseYaml(content);
    return parseWorkflowConfig(raw);
  } catch {
    return EMPTY;
  }
}

/**
 * Async read workflow config (CLI / bundle helpers).
 */
export async function readWorkflowConfig(projectRoot: string): Promise<WorkflowConfig> {
  const configPath = resolveConfigPath(projectRoot);
  if (!configPath) return EMPTY;

  try {
    const content = await fs.readFile(configPath, 'utf-8');
    const raw = parseYaml(content);
    return parseWorkflowConfig(raw);
  } catch {
    return EMPTY;
  }
}
