/**
 * Entity-Schema Validator: 按制品 entitySchema 校验 YAML 实体块字段类型。
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

import type { ValidationIssue } from '../../core/validation/types.js';
import { resolveSchema, getSchemaDir } from '../../core/artifact-graph/resolver.js';
import { resolveNamedArtifactFile, listArtifactSourceFiles, isArtifactSourceFile } from '../artifact-sources.js';
import { loadEntityArtifactSchemaFile } from '../entity-schema/load.js';
import { extractEntityYamlBlocks, validateEntityYamlBlock } from '../entity-schema/validate-block.js';
import { AIKO_MESSAGES } from '../messages.js';
import type { AikoValidator, ValidatorContext } from '../validator-types.js';

function safeRead(filePath: string): string | null {
  try {
    return fs.readFileSync(filePath, 'utf-8');
  } catch {
    return null;
  }
}

function resolveArtifactSourcePaths(changeDir: string, artifactId: string): string[] {
  if (artifactId === 'specs') {
    const specsDir = path.join(changeDir, 'specs');
    if (!fs.existsSync(specsDir) || !fs.statSync(specsDir).isDirectory()) {
      return [];
    }
    return listArtifactSourceFiles(specsDir).filter((abs) => {
      const base = path.basename(abs);
      return isArtifactSourceFile(base) && /^spec\.mdx?$/i.test(base);
    });
  }
  const resolved = resolveNamedArtifactFile(changeDir, artifactId);
  return resolved ? [resolved.absPath] : [];
}

export const entitySchemaValidator: AikoValidator = {
  id: 'entity-schema',
  description: '按制品 entities/*.yaml 校验实体 YAML 块字段类型与 enum。',
  enabled(_ctx: ValidatorContext): boolean {
    return true;
  },
  run({ changeDir, projectRoot, metadata }: ValidatorContext): ValidationIssue[] {
    let schema;
    try {
      schema = resolveSchema(metadata.schema, projectRoot);
    } catch {
      return [];
    }
    const schemaDir = getSchemaDir(metadata.schema, projectRoot);
    if (!schemaDir) {
      return [];
    }

    const issues: ValidationIssue[] = [];
    const enforceCore = metadata.scale !== 'small';

    for (const artifact of schema.artifacts) {
      if (!artifact.entitySchema) {
        continue;
      }
      const resolvedPaths = resolveArtifactSourcePaths(changeDir, artifact.id);
      if (resolvedPaths.length === 0) {
        continue;
      }
      let entitySchema;
      try {
        entitySchema = loadEntityArtifactSchemaFile(schemaDir, artifact.entitySchema);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        issues.push({
          level: 'ERROR',
          path: artifact.entitySchema,
          message: AIKO_MESSAGES.ENTITY_SCHEMA_LOAD_FAILED(artifact.id, msg),
        });
        continue;
      }

      for (const absPath of resolvedPaths) {
        const content = safeRead(absPath);
        if (content == null) {
          continue;
        }
        const relPath = path.relative(changeDir, absPath) || absPath;
        const blocks = extractEntityYamlBlocks(content);

        for (const block of blocks) {
          const blockIssues = validateEntityYamlBlock(entitySchema, block.entityId, block.data, {
            enforceCoreTier: enforceCore,
            projectRoot,
            sourceFileDir: path.dirname(absPath),
          });
          for (const bi of blockIssues) {
            issues.push({
              level: 'ERROR',
              path: relPath,
              line: block.line,
              message: AIKO_MESSAGES.ENTITY_FIELD_INVALID(block.entityId, bi.field, bi.message),
            });
          }
        }
      }
    }

    return issues;
  },
};