/**
 * Template-Entity-Schema Validator: templates/*.mdx 与 entities/*.yaml 字段一致性。
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

import type { ValidationIssue } from '../../core/validation/types.js';
import { getSchemaDir, listSchemas, resolveSchema } from '../../core/artifact-graph/resolver.js';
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

export const templateEntitySchemaValidator: AikoValidator = {
  id: 'template-entity-schema',
  description: '校验 schema 包 templates/*.mdx 与 entities/*.yaml 字段一致。',
  enabled(_ctx: ValidatorContext): boolean {
    return process.env.AIKO_TEMPLATE_LINT !== '0';
  },
  run({ projectRoot }: ValidatorContext): ValidationIssue[] {
    if (!projectRoot) {
      return [];
    }

    const issues: ValidationIssue[] = [];
    const seenTemplates = new Set<string>();

    for (const schemaName of listSchemas(projectRoot)) {
      let schema;
      try {
        schema = resolveSchema(schemaName, projectRoot);
      } catch {
        continue;
      }
      const schemaDir = getSchemaDir(schemaName, projectRoot);
      if (!schemaDir) {
        continue;
      }

      for (const artifact of schema.artifacts) {
        if (!artifact.entitySchema || !artifact.template) {
          continue;
        }
        const templatePath = path.join(schemaDir, 'templates', artifact.template);
        const cacheKey = templatePath;
        if (seenTemplates.has(cacheKey)) {
          continue;
        }
        seenTemplates.add(cacheKey);

        const content = safeRead(templatePath);
        if (content === null) {
          issues.push({
            level: 'WARNING',
            path: path.relative(projectRoot, templatePath),
            message: AIKO_MESSAGES.TEMPLATE_ENTITY_SCHEMA_MISSING(artifact.id, artifact.template),
          });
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

        const blocks = extractEntityYamlBlocks(content);
        if (blocks.length === 0) {
          issues.push({
            level: 'INFO',
            path: path.relative(projectRoot, templatePath),
            message: AIKO_MESSAGES.TEMPLATE_ENTITY_SCHEMA_NO_BLOCKS(artifact.id),
          });
          continue;
        }

        for (const block of blocks) {
          const blockIssues = validateEntityYamlBlock(entitySchema, block.entityId, block.data, {
            enforceCoreTier: false,
            projectRoot,
            sourceFileDir: path.dirname(templatePath),
          });
          for (const issue of blockIssues) {
            issues.push({
              level: 'WARNING',
              path: path.relative(projectRoot, templatePath),
              line: block.line,
              message: AIKO_MESSAGES.TEMPLATE_ENTITY_FIELD_INVALID(
                block.entityId,
                issue.field,
                issue.message
              ),
            });
          }
        }
      }
    }

    return issues;
  },
};
