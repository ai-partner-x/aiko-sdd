/**
 * 解析 Aiko 消费者项目根与 OpenSpec CLI 包路径（monorepo vendored / npm 全局 / runtime）。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * @param {string} dir
 */
export function isAikoProjectRoot(dir) {
  return (
    fs.existsSync(path.join(dir, 'openspec', 'config.yaml')) &&
    fs.existsSync(path.join(dir, 'openspec', 'changes'))
  );
}

/**
 * @param {string} [startDir]
 * @returns {string | null}
 */
export function findAikoProjectRoot(startDir = process.cwd()) {
  let dir = path.resolve(startDir);
  for (let i = 0; i < 24; i += 1) {
    if (isAikoProjectRoot(dir)) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) {
      break;
    }
    dir = parent;
  }
  return null;
}

/**
 * @param {string} [projectRoot]
 * @returns {string | null}
 */
export function resolveOpenspecPackageRoot(projectRoot = process.cwd()) {
  if (process.env.AIKO_OPENSPEC_PACKAGE_ROOT) {
    const root = path.resolve(process.env.AIKO_OPENSPEC_PACKAGE_ROOT);
    if (fs.existsSync(path.join(root, 'dist/aiko/index.js'))) {
      return root;
    }
  }

  const resolvedProject = projectRoot ? path.resolve(projectRoot) : process.cwd();
  const vendored = path.join(resolvedProject, 'tools/openspec-aiko');
  if (fs.existsSync(path.join(vendored, 'dist/aiko/index.js'))) {
    return vendored;
  }

  // runtime/scripts/lib → package root (consumer init 复制的 runtime，或 npm 包内 runtime)
  const fromRuntimeLib = path.resolve(__dirname, '../../..');
  if (fs.existsSync(path.join(fromRuntimeLib, 'dist/aiko/index.js'))) {
    return fromRuntimeLib;
  }

  // npm 包内 scripts/lib → package root
  const fromPkgScriptsLib = path.resolve(__dirname, '../../../..');
  if (fs.existsSync(path.join(fromPkgScriptsLib, 'dist/aiko/index.js'))) {
    return fromPkgScriptsLib;
  }

  return null;
}

/**
 * @param {string} projectRoot
 * @returns {string | null}
 */
export function resolveAikoDistDir(projectRoot) {
  const pkg = resolveOpenspecPackageRoot(projectRoot);
  if (!pkg) {
    return null;
  }
  const dist = path.join(pkg, 'dist/aiko');
  return fs.existsSync(dist) ? dist : null;
}

/**
 * @param {string} projectRoot
 * @returns {string | null}
 */
export function resolveOpenspecCliBin(projectRoot) {
  const pkg = resolveOpenspecPackageRoot(projectRoot);
  if (!pkg) {
    return null;
  }
  const bin = path.join(pkg, 'bin/openspec.js');
  return fs.existsSync(bin) ? bin : null;
}

/**
 * @param {string} projectRoot
 * @returns {string | null}
 */
export function resolveBundledRuntimeDir(projectRoot) {
  const pkg = resolveOpenspecPackageRoot(projectRoot);
  if (!pkg) {
    return null;
  }
  const runtime = path.join(pkg, 'runtime');
  return fs.existsSync(runtime) ? runtime : null;
}

/**
 * workflow-vocabulary：项目 override → CLI runtime
 * @param {string} projectRoot
 * @returns {string | null}
 */
export function resolveWorkflowVocabularyPath(projectRoot) {
  const projectPath = path.join(projectRoot, 'openspec/workflow-vocabulary.yaml');
  if (fs.existsSync(projectPath)) {
    return projectPath;
  }
  const runtime = resolveBundledRuntimeDir(projectRoot);
  if (runtime) {
    const bundled = path.join(runtime, 'openspec/workflow-vocabulary.yaml');
    if (fs.existsSync(bundled)) {
      return bundled;
    }
  }
  return null;
}

/**
 * @param {string} dir
 */
function schemasDirHasLanes(dir) {
  if (!fs.existsSync(dir)) {
    return false;
  }
  return fs.readdirSync(dir).some((name) => {
    return fs.existsSync(path.join(dir, name, 'schema.yaml'));
  });
}

/**
 * schemas 根目录：项目 fork → CLI 包内置
 * @param {string} projectRoot
 * @returns {string | null}
 */
export function resolveSchemasRoot(projectRoot) {
  const projectSchemas = path.join(projectRoot, 'openspec/schemas');
  if (schemasDirHasLanes(projectSchemas)) {
    return projectSchemas;
  }
  const pkg = resolveOpenspecPackageRoot(projectRoot);
  if (pkg) {
    const bundled = path.join(pkg, 'schemas');
    if (schemasDirHasLanes(bundled)) {
      return bundled;
    }
  }
  return schemasDirHasLanes(projectSchemas) ? projectSchemas : null;
}

/**
 * pipeline / workflow 脚本：CLI runtime 优先，项目 scripts 为 monorepo override
 * @param {string} projectRoot
 * @param {string} relPath e.g. scripts/pipeline/pipeline.mjs
 * @returns {string | null}
 */
export function resolveBundledScript(projectRoot, relPath) {
  const runtime = resolveBundledRuntimeDir(projectRoot);
  if (runtime) {
    const bundled = path.join(runtime, relPath);
    if (fs.existsSync(bundled)) {
      return bundled;
    }
  }
  const local = path.join(projectRoot, relPath);
  if (fs.existsSync(local)) {
    return local;
  }
  return null;
}
