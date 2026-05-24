/**
 * workflow-profile Validator: change workflowProfile / gitPath must match config SSOT.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { parse as parseYaml } from 'yaml';

import type { ValidationIssue } from '../../core/validation/types.js';
import { inferRole } from '../group-archive.js';
import { AIKO_MESSAGES } from '../messages.js';
import { readWorkflowConfigSync } from '../workflow-config.js';
import type { AikoValidator, ValidatorContext } from '../validator-types.js';

function readWorkflowProfileLoose(changeDir: string): {
  workflowProfile?: string;
  gitPath?: string;
  group?: string;
} {
  const metaPath = path.join(changeDir, '.openspec.yaml');
  if (!fs.existsSync(metaPath)) return {};
  try {
    const raw = parseYaml(fs.readFileSync(metaPath, 'utf-8')) as Record<string, unknown> | null;
    if (!raw || typeof raw !== 'object') return {};
    return {
      workflowProfile:
        typeof raw.workflowProfile === 'string' ? raw.workflowProfile : undefined,
      gitPath: typeof raw.gitPath === 'string' ? raw.gitPath : undefined,
      group: typeof raw.group === 'string' ? raw.group : undefined,
    };
  } catch {
    return {};
  }
}

export const workflowProfileValidator: AikoValidator = {
  id: 'workflow-profile',
  description:
    '校验 .openspec.yaml 的 workflowProfile / gitPath 引用 openspec/config.yaml 中的 workflow SSOT',

  enabled(ctx) {
    const projRoot =
      ctx.projectRoot ?? path.resolve(ctx.changeDir, '..', '..', '..');
    return readWorkflowConfigSync(projRoot).enabled;
  },

  run(ctx: ValidatorContext): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    const { metadata, changeDir } = ctx;
    const projRoot =
      ctx.projectRoot ?? path.resolve(changeDir, '..', '..', '..');
    const cfg = readWorkflowConfigSync(projRoot);

    if (!cfg.enabled) {
      return issues;
    }

    const profileName = metadata.workflowProfile;
    if (!profileName) {
      issues.push({
        level: 'ERROR',
        path: '.openspec.yaml:workflowProfile',
        message: AIKO_MESSAGES.WORKFLOW_PROFILE_REQUIRED,
      });
      return issues;
    }

    const profile = cfg.workflowProfiles[profileName];
    if (!profile) {
      issues.push({
        level: 'ERROR',
        path: '.openspec.yaml:workflowProfile',
        message: AIKO_MESSAGES.WORKFLOW_PROFILE_UNKNOWN(
          profileName,
          Object.keys(cfg.workflowProfiles)
        ),
      });
      return issues;
    }

    const gitPath = metadata.gitPath ?? cfg.defaultGitPath;
    if (!gitPath) {
      issues.push({
        level: 'ERROR',
        path: '.openspec.yaml:gitPath',
        message: AIKO_MESSAGES.WORKFLOW_GIT_PATH_REQUIRED,
      });
    } else if (!cfg.gitPaths[gitPath]) {
      issues.push({
        level: 'ERROR',
        path: '.openspec.yaml:gitPath',
        message: AIKO_MESSAGES.WORKFLOW_GIT_PATH_UNKNOWN(
          gitPath,
          Object.keys(cfg.gitPaths)
        ),
      });
    }

    if (profile.tier != null && profile.tier !== metadata['change-type']) {
      issues.push({
        level: 'ERROR',
        path: '.openspec.yaml:workflowProfile',
        message: AIKO_MESSAGES.WORKFLOW_TIER_MISMATCH(
          profileName,
          profile.tier,
          metadata['change-type']
        ),
      });
    }

    const packages = profile.packages;
    if (Array.isArray(packages) && packages.length > 0) {
      const changeName = path.basename(changeDir);
      const role = inferRole(changeName, metadata.schema ?? 'unknown');
      if (!packages.includes(role)) {
        issues.push({
          level: 'ERROR',
          path: '.openspec.yaml:workflowProfile',
          message: AIKO_MESSAGES.WORKFLOW_ROLE_NOT_IN_PROFILE(role, profileName, packages),
        });
      }
    }

    const group = metadata.group;
    if (group) {
      const changesRoot = path.join(projRoot, 'openspec', 'changes');
      if (fs.existsSync(changesRoot)) {
        for (const entry of fs.readdirSync(changesRoot, { withFileTypes: true })) {
          if (!entry.isDirectory() || entry.name === 'archive' || entry.name.startsWith('.')) {
            continue;
          }
          const siblingDir = path.join(changesRoot, entry.name);
          if (siblingDir === changeDir) continue;

          const sibling = readWorkflowProfileLoose(siblingDir);
          if (sibling.group !== group) continue;

          if (sibling.workflowProfile && sibling.workflowProfile !== profileName) {
            issues.push({
              level: 'ERROR',
              path: '.openspec.yaml:workflowProfile',
              message: AIKO_MESSAGES.WORKFLOW_GROUP_PROFILE_MISMATCH(
                group,
                profileName,
                entry.name,
                sibling.workflowProfile
              ),
            });
          }

          const siblingGit = sibling.gitPath ?? cfg.defaultGitPath;
          const selfGit = metadata.gitPath ?? cfg.defaultGitPath;
          if (siblingGit && selfGit && siblingGit !== selfGit) {
            issues.push({
              level: 'ERROR',
              path: '.openspec.yaml:gitPath',
              message: AIKO_MESSAGES.WORKFLOW_GROUP_GIT_PATH_MISMATCH(
                group,
                selfGit,
                entry.name,
                siblingGit
              ),
            });
          }
        }
      }
    }

    return issues;
  },
};
