/**
 * bundle-references Validator: group + references must match feature-bundle template.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

import type { ValidationIssue } from '../../core/validation/types.js';
import { isDevSchema, isPdSchema, isArchSchema, isTestSchema } from '../index.js';
import { AIKO_MESSAGES } from '../messages.js';
import type { AikoReferenceValue } from '../change-metadata.aiko.js';
import {
  getExpectedReferences,
  loadReferenceTemplatesSync,
  referencesEqual,
  type PackageRole,
} from '../feature-bundle.js';
import { inferRole } from '../group-archive.js';
import type { AikoValidator, ValidatorContext } from '../validator-types.js';

function normalizeReferences(
  refs: AikoReferenceValue[] | string[] | undefined
): AikoReferenceValue[] {
  if (!Array.isArray(refs)) {
    return [];
  }
  return refs.filter(
    (r): r is AikoReferenceValue =>
      typeof r === 'object' && r !== null && 'type' in r && 'change' in r
  );
}

export const bundleReferencesValidator: AikoValidator = {
  id: 'bundle-references',
  description: '校验 .openspec.yaml 的 group/references 是否符合 feature-bundle 模板(SSoT)',

  enabled(ctx) {
    if (!ctx.metadata.group) {
      return false;
    }
    const schema = ctx.metadata.schema ?? '';
    return isPdSchema(schema) || isDevSchema(schema) || isArchSchema(schema) || isTestSchema(schema);
  },

  run(ctx: ValidatorContext): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    const { metadata, changeDir, projectRoot } = ctx;
    const group = metadata.group;
    if (!group) {
      return issues;
    }

    const changeName = path.basename(changeDir);
    const role = inferRole(changeName, metadata.schema ?? 'unknown') as PackageRole;
    const profile = metadata['change-type'] ?? 'm';
    const projRoot = projectRoot ?? path.resolve(changeDir, '..', '..', '..');
    const templates = loadReferenceTemplatesSync(projRoot);
    const expected = getExpectedReferences(role, group, profile, templates);

    const actual = normalizeReferences(metadata.references);

    if (!referencesEqual(actual, expected)) {
      issues.push({
        level: 'ERROR',
        path: '.openspec.yaml',
        message: AIKO_MESSAGES.BUNDLE_REFERENCES_MISMATCH(role, group, expected, actual),
      });
    }

    for (const ref of expected) {
      const upstreamDir = path.join(projRoot, 'openspec', 'changes', ref.change);
      if (!fs.existsSync(upstreamDir)) {
        issues.push({
          level: 'WARNING',
          path: '.openspec.yaml',
          message: AIKO_MESSAGES.BUNDLE_UPSTREAM_MISSING(ref.change, ref.type),
        });
      }
    }

    return issues;
  },
};
