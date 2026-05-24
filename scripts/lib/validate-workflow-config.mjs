#!/usr/bin/env node
/**
 * CLI: validate workflowProfiles + gitPaths + entitySchema catalog integrity.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { loadWorkflowRegistry, validateWorkflowConfig } from './workflow-atom-registry.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const requireYaml = createRequire(
  path.join(__dirname, '../../tools/openspec-aiko/package.json')
);
const { parse: parseYaml } = requireYaml('yaml');

const root = path.resolve(__dirname, '../..');

const configPath = path.join(root, 'openspec/config.yaml');
if (!fs.existsSync(configPath)) {
  console.error('openspec/config.yaml not found');
  process.exit(1);
}

const raw = parseYaml(fs.readFileSync(configPath, 'utf8'));
const aiko = raw?.aiko ?? {};
const workflowProfiles = aiko.workflowProfiles;
const gitPaths = aiko.gitPaths;

const registry = await loadWorkflowRegistry(root);

const hasWorkflowCfg = workflowProfiles != null || gitPaths != null;
const errors = validateWorkflowConfig(registry, {
  workflowProfiles: workflowProfiles ?? {},
  gitPaths: gitPaths ?? {},
});

const warnings = (registry.loadWarnings ?? []).filter(
  (w) => !(registry.entitySchemaErrors ?? []).includes(w)
);
for (const w of warnings) console.warn(`  WARN: ${w}`);

if (!hasWorkflowCfg && errors.length === 0) {
  console.log('workflow config: SKIPPED (no aiko.workflowProfiles / aiko.gitPaths yet)');
  console.log(
    `  entity-schema catalog: ${registry.entitySchemaArtifactCount} artifacts across ${Object.keys(registry.entitySchemasByLane).length} lane(s)`
  );
  process.exit(0);
}

if (!hasWorkflowCfg) {
  console.log('workflow config: SKIPPED (no workflowProfiles / gitPaths; entity-schema checks only)');
}

if (errors.length) {
  console.error('workflow config: FAILED');
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log('workflow config: OK');
console.log(
  `  registry: tiers=[${registry.tiers.join(',')}] packages=[${registry.packageRoles.join(',')}] entitySchemas=${registry.entitySchemaArtifactCount}`
);
