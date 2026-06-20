/**
 * 从各 SSoT 聚合 workflow 编排注册表，再校验 config。
 *
 * 数据来源（不重复定义枚举）：
 *   - openspec/workflow-vocabulary.yaml     → profile 键 → pipelineNode / atom / entry
 *   - openspec/schemas/<name>/schema.yaml   lane = package role; changeTypes = tier; entitySchema 指针
 *   - openspec/schemas/<lane>/entities/*.yaml  Entity Schema 定义（与 entity-schema.md 一致）
 *   - tools/openspec-aiko/dist/...          → PIPELINE_NODE_ORDER, PROFILE_ROLES_BY_TIER
 *
 * 文档：docs/atomic-capabilities.md §7
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { pathToFileURL } from 'node:url';

import {
  resolveOpenspecPackageRoot,
  resolveSchemasRoot,
  resolveWorkflowVocabularyPath,
} from './aiko-paths.mjs';

const __registryDir = path.dirname(fileURLToPath(import.meta.url));

function yamlRequireFor(projectRoot) {
  const pkg =
    resolveOpenspecPackageRoot(projectRoot) ??
    path.join(projectRoot, 'tools/openspec-aiko');
  const requireYaml = createRequire(path.join(pkg, 'package.json'));
  return requireYaml('yaml');
}

function distPaths(projectRoot) {
  const pkg = resolveOpenspecPackageRoot(projectRoot);
  if (!pkg) {
    return { pipeline: null, bundle: null };
  }
  return {
    pipeline: path.join(pkg, 'dist/aiko/pipeline-state.js'),
    bundle: path.join(pkg, 'dist/aiko/feature-bundle.js'),
  };
}

/**
 * @typedef {object} WorkflowRegistry
 * @property {Record<string, object>} sections
 * @property {Record<string, object>} tests
 * @property {Record<string, object>} gates
 * @property {string[]} packageRoles
 * @property {Record<string, string>} packageRoleToSchema
 * @property {string[]} tiers
 * @property {readonly string[]} pipelineNodes
 * @property {Record<string, readonly string[]>} profileRolesByTier
 * @property {string[]} gitStages
 * @property {string[]} bundleTriggers
 * @property {string[]} readyAt
 * @property {string[]} archiveModes
 * @property {string[]} pipelineModes
 * @property {Record<string, Record<string, { path: string, entityTypes: string[] }>>} entitySchemasByLane
 * @property {number} entitySchemaArtifactCount
 * @property {string[]} entitySchemaErrors
 * @property {string[]} loadWarnings
 */

/**
 * @param {string} projectRoot
 * @returns {Promise<WorkflowRegistry>}
 */
export async function loadWorkflowRegistry(projectRoot) {
  const loadWarnings = [];
  const { parse: parseYaml } = yamlRequireFor(projectRoot);
  const vocabPath = resolveWorkflowVocabularyPath(projectRoot);
  if (!vocabPath) {
    throw new Error(
      '缺少 workflow-vocabulary（项目 openspec/workflow-vocabulary.yaml 或 CLI runtime/openspec/workflow-vocabulary.yaml）'
    );
  }
  const vocabulary = parseYaml(fs.readFileSync(vocabPath, 'utf8'));

  const schemasDir = resolveSchemasRoot(projectRoot);
  if (!schemasDir) {
    throw new Error('缺少 schemas（项目 openspec/schemas fork 或 CLI 包内置 schemas）');
  }
  const { packageRoles, packageRoleToSchema, tiers } = loadFromSchemas(schemasDir, parseYaml);
  const { entitySchemasByLane, entitySchemaArtifactCount, entitySchemaErrors } =
    loadEntitySchemaCatalog(schemasDir, parseYaml);

  let pipelineNodes = [];
  let profileRolesByTier = {};

  const { pipeline: pipelineDist, bundle: bundleDist } = distPaths(projectRoot);
  if (!pipelineDist || !bundleDist || !fs.existsSync(pipelineDist) || !fs.existsSync(bundleDist)) {
    loadWarnings.push(
      'openspec-aiko 未编译：无法加载 PIPELINE_NODE_ORDER / PROFILE_ROLES_BY_TIER。请先 npm run build 或 ./scripts/bootstrap-openspec.sh'
    );
    pipelineNodes = inferPipelineNodesFromVocabulary(vocabulary.sections ?? {});
  } else {
    const pipelineMod = await import(pathToFileURL(pipelineDist).href);
    const bundleMod = await import(pathToFileURL(bundleDist).href);
    pipelineNodes = [...(pipelineMod.PIPELINE_NODE_ORDER ?? [])];
    profileRolesByTier = bundleMod.PROFILE_ROLES_BY_TIER ?? {};
  }

  validateVocabularyAgainstPipeline(vocabulary.sections ?? {}, pipelineNodes, loadWarnings);

  return {
    sections: vocabulary.sections ?? {},
    tests: vocabulary.tests ?? {},
    gates: vocabulary.gates ?? {},
    packageRoles,
    packageRoleToSchema,
    tiers,
    pipelineNodes,
    profileRolesByTier,
    gitStages: vocabulary.gitStages ?? [],
    bundleTriggers: vocabulary.bundleTriggers ?? [],
    readyAt: vocabulary.readyAt ?? [],
    archiveModes: vocabulary.archiveModes ?? [],
    pipelineModes: vocabulary.pipelineModes ?? [],
    entitySchemasByLane,
    entitySchemaArtifactCount,
    entitySchemaErrors,
    loadWarnings,
  };
}

/**
 * @param {string} schemasDir
 * @param {(input: string) => unknown} parseYaml
 */
function loadFromSchemas(schemasDir, parseYaml) {
  /** @type {string[]} */
  const packageRoles = [];
  /** @type {Record<string, string>} */
  const packageRoleToSchema = {};
  /** @type {Set<string>} */
  const tierSet = new Set();

  if (!fs.existsSync(schemasDir)) {
    return { packageRoles, packageRoleToSchema, tiers: [] };
  }

  for (const dir of fs.readdirSync(schemasDir)) {
    const yamlPath = path.join(schemasDir, dir, 'schema.yaml');
    if (!fs.existsSync(yamlPath)) continue;
    const doc = parseYaml(fs.readFileSync(yamlPath, 'utf8'));
    const lane = doc.lane;
    const schemaName = doc.name ?? dir;
    if (typeof lane === 'string') {
      packageRoles.push(lane);
      packageRoleToSchema[lane] = schemaName;
    }
    for (const artifact of doc.artifacts ?? []) {
      const ct = artifact.changeTypes;
      if (ct && typeof ct === 'object') {
        for (const tier of Object.keys(ct)) tierSet.add(tier);
      }
    }
  }

  packageRoles.sort();
  return {
    packageRoles,
    packageRoleToSchema,
    tiers: [...tierSet].sort(),
  };
}

/**
 * 从 schema.yaml 的 entitySchema 指针加载 Entity Schema 目录（不重复定义 19 制品清单）。
 *
 * @param {string} schemasDir
 * @param {(input: string) => unknown} parseYaml
 * @returns {{
 *   entitySchemasByLane: Record<string, Record<string, { path: string, entityTypes: string[] }>>,
 *   entitySchemaArtifactCount: number,
 *   entitySchemaErrors: string[]
 * }}
 */
function loadEntitySchemaCatalog(schemasDir, parseYaml) {
  /** @type {Record<string, Record<string, { path: string, entityTypes: string[] }>>} */
  const entitySchemasByLane = {};
  /** @type {string[]} */
  const entitySchemaErrors = [];
  let entitySchemaArtifactCount = 0;

  if (!fs.existsSync(schemasDir)) {
    return { entitySchemasByLane, entitySchemaArtifactCount, entitySchemaErrors };
  }

  for (const dir of fs.readdirSync(schemasDir)) {
    const schemaRoot = path.join(schemasDir, dir);
    const yamlPath = path.join(schemaRoot, 'schema.yaml');
    if (!fs.existsSync(yamlPath)) continue;

    const doc = parseYaml(fs.readFileSync(yamlPath, 'utf8'));
    const schemaName = doc.name ?? dir;
    /** @type {Record<string, { path: string, entityTypes: string[] }>} */
    const artifacts = {};

    for (const artifact of doc.artifacts ?? []) {
      const rel = artifact.entitySchema;
      if (typeof rel !== 'string' || !rel.trim()) continue;

      const artifactId = artifact.id;
      if (typeof artifactId !== 'string') continue;

      const entityAbs = path.join(schemaRoot, rel);
      entitySchemaArtifactCount += 1;

      if (!fs.existsSync(entityAbs)) {
        entitySchemaErrors.push(
          `${schemaName}: artifact "${artifactId}" entitySchema="${rel}" 文件不存在`
        );
        artifacts[artifactId] = { path: rel, entityTypes: [] };
        continue;
      }

      let entityTypes = [];
      try {
        const entityDoc = parseYaml(fs.readFileSync(entityAbs, 'utf8'));
        const types = entityDoc?.entityTypes;
        if (types && typeof types === 'object') {
          entityTypes = Object.keys(types);
        }
        if (entityTypes.length === 0) {
          entitySchemaErrors.push(
            `${schemaName}/${rel}: entityTypes 为空或缺失`
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        entitySchemaErrors.push(`${schemaName}/${rel}: 解析失败 — ${msg}`);
      }

      artifacts[artifactId] = { path: rel, entityTypes };
    }

    if (Object.keys(artifacts).length > 0) {
      entitySchemasByLane[schemaName] = artifacts;
    }
  }

  return { entitySchemasByLane, entitySchemaArtifactCount, entitySchemaErrors };
}

/**
 * @param {Record<string, { pipelineNode?: string }>} sections
 */
function inferPipelineNodesFromVocabulary(sections) {
  const nodes = new Set(['dor', 'ready']);
  for (const meta of Object.values(sections)) {
    if (meta?.pipelineNode) nodes.add(meta.pipelineNode);
  }
  return [...nodes];
}

/**
 * @param {Record<string, { pipelineNode?: string }>} sections
 * @param {readonly string[]} pipelineNodes
 * @param {string[]} loadWarnings
 */
function validateVocabularyAgainstPipeline(sections, pipelineNodes, loadWarnings) {
  if (!pipelineNodes.length) return;
  const nodeSet = new Set(pipelineNodes);
  for (const [key, meta] of Object.entries(sections)) {
    const node = meta?.pipelineNode;
    if (node && !nodeSet.has(node)) {
      loadWarnings.push(
        `workflow-vocabulary sections.${key}.pipelineNode="${node}" 不在 PIPELINE_NODE_ORDER 中`
      );
    }
  }
}

const MERGE_EDGE_RE = /^([a-z]+)→([a-z]+)$/;

/**
 * @param {string} edge
 */
export function parseMergeEdge(edge) {
  const m = MERGE_EDGE_RE.exec(edge);
  if (!m) return null;
  return { from: m[1], to: m[2] };
}

/**
 * @param {unknown} keys
 * @param {Record<string, unknown>} registry
 * @param {string} label
 */
function unknownKeys(keys, registry, label) {
  if (!Array.isArray(keys)) return [`${label}: 必须是数组`];
  const errors = [];
  for (const k of keys) {
    if (typeof k !== 'string' || !(k in registry)) {
      errors.push(`${label}: 未知键 "${k}"（不在编排注册表）`);
    }
  }
  return errors;
}

/**
 * @param {string[]} got
 * @param {readonly string[]} expected
 * @param {string} label
 */
function setMismatch(got, expected, label) {
  const exp = [...expected].sort().join(',');
  const act = [...got].sort().join(',');
  if (exp === act) return [];
  return [`${label}: 期望 [${exp}]（来自 tier×feature-bundle SSoT），实际 [${act}]`];
}

/**
 * @param {WorkflowRegistry} registry
 * @param {{ workflowProfiles?: Record<string, object>, gitPaths?: Record<string, object> }} cfg
 * @returns {string[]}
 */
export function validateWorkflowConfig(registry, cfg) {
  const errors = [
    ...(registry.entitySchemaErrors ?? []),
    ...(registry.loadWarnings ?? []),
  ];
  const profiles = cfg.workflowProfiles ?? {};
  const gitPaths = cfg.gitPaths ?? {};

  const packageRegistry = Object.fromEntries(registry.packageRoles.map((p) => [p, true]));
  const gateRegistry = { ...registry.gates, ...registry.tests };

  for (const [name, profile] of Object.entries(profiles)) {
    if (profile.tier != null && !registry.tiers.includes(profile.tier)) {
      errors.push(
        `workflowProfiles.${name}.tier: 未知档位 "${profile.tier}"（合法: ${registry.tiers.join(', ')}）`
      );
    }

    if (profile.tier != null && Array.isArray(profile.packages)) {
      const expected = registry.profileRolesByTier[profile.tier];
      if (expected?.length) {
        errors.push(...setMismatch(profile.packages, expected, `workflowProfiles.${name}.packages`));
      }
    }

    if (profile.packages != null) {
      errors.push(
        ...unknownKeys(profile.packages, packageRegistry, `workflowProfiles.${name}.packages`)
      );
    }
    if (profile.sections != null) {
      errors.push(
        ...unknownKeys(profile.sections, registry.sections, `workflowProfiles.${name}.sections`)
      );
    }
    if (profile.tests != null) {
      errors.push(...unknownKeys(profile.tests, registry.tests, `workflowProfiles.${name}.tests`));
    }
    if (profile.gates != null) {
      errors.push(...unknownKeys(profile.gates, gateRegistry, `workflowProfiles.${name}.gates`));
    }

    if (profile.bundle != null && !registry.bundleTriggers.includes(profile.bundle)) {
      errors.push(`workflowProfiles.${name}.bundle: 未知触发点 "${profile.bundle}"`);
    }
    if (profile['ready-at'] != null && !registry.readyAt.includes(profile['ready-at'])) {
      errors.push(`workflowProfiles.${name}.ready-at: 未知值 "${profile['ready-at']}"`);
    }
    if (profile.archive != null && !registry.archiveModes.includes(profile.archive)) {
      errors.push(`workflowProfiles.${name}.archive: 未知模式 "${profile.archive}"`);
    }
    if (profile.pipeline != null && !registry.pipelineModes.includes(profile.pipeline)) {
      errors.push(`workflowProfiles.${name}.pipeline: 未知模式 "${profile.pipeline}"`);
    }
  }

  for (const [pathName, gitPath] of Object.entries(gitPaths)) {
    const stages = gitPath.stages;
    if (!Array.isArray(stages)) {
      errors.push(`gitPaths.${pathName}.stages: 必填数组`);
      continue;
    }
    for (const s of stages) {
      if (!registry.gitStages.includes(s)) {
        errors.push(`gitPaths.${pathName}.stages: 未知阶段 "${s}"`);
      }
    }
    const stageSet = new Set(stages);
    const merges = gitPath.merges ?? {};
    for (const [edge, gates] of Object.entries(merges)) {
      const parsed = parseMergeEdge(edge);
      if (!parsed) {
        errors.push(`gitPaths.${pathName}.merges: 非法边 "${edge}"（期望 feature→develop）`);
        continue;
      }
      if (!stageSet.has(parsed.from) || !stageSet.has(parsed.to)) {
        errors.push(`gitPaths.${pathName}.merges.${edge}: 端点不在 stages 内`);
      }
      errors.push(
        ...unknownKeys(gates, gateRegistry, `gitPaths.${pathName}.merges.${edge}`)
      );
    }
  }

  return errors;
}
