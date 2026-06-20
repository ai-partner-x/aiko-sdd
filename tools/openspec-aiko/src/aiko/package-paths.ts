/**
 * 解析 OpenSpec Aiko CLI 包路径（TypeScript 侧，供 aiko init / validate 使用）。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const moduleDir = path.dirname(fileURLToPath(import.meta.url));

export function isAikoProjectRoot(dir: string): boolean {
  return (
    fs.existsSync(path.join(dir, 'openspec', 'config.yaml')) &&
    fs.existsSync(path.join(dir, 'openspec', 'changes'))
  );
}

export function findAikoProjectRoot(startDir: string = process.cwd()): string | null {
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

export function getOpenspecPackageRoot(): string {
  if (process.env.AIKO_OPENSPEC_PACKAGE_ROOT) {
    return path.resolve(process.env.AIKO_OPENSPEC_PACKAGE_ROOT);
  }
  // dist/aiko/package-paths.js → package root
  return path.resolve(moduleDir, '../..');
}

export function getPackageSchemasDir(): string {
  return path.join(getOpenspecPackageRoot(), 'schemas');
}

export function getRuntimeDir(): string {
  return path.join(getOpenspecPackageRoot(), 'runtime');
}

export function getRuntimeTemplatesDir(): string {
  const fromRuntime = path.join(getRuntimeDir(), 'templates');
  if (fs.existsSync(fromRuntime)) {
    return fromRuntime;
  }
  return path.join(getOpenspecPackageRoot(), 'src/aiko/templates');
}

export function resolveAikoDistDir(projectRoot?: string): string {
  const pkg = resolveOpenspecPackageRootForProject(projectRoot ?? process.cwd());
  if (!pkg) {
    throw new Error('未找到 OpenSpec Aiko CLI 包（请先 npm link 或 vendor tools/openspec-aiko）');
  }
  return path.join(pkg, 'dist/aiko');
}

export function resolveOpenspecPackageRootForProject(projectRoot: string): string | null {
  if (process.env.AIKO_OPENSPEC_PACKAGE_ROOT) {
    const root = path.resolve(process.env.AIKO_OPENSPEC_PACKAGE_ROOT);
    if (fs.existsSync(path.join(root, 'dist/aiko/index.js'))) {
      return root;
    }
  }

  const vendored = path.join(projectRoot, 'tools/openspec-aiko');
  if (fs.existsSync(path.join(vendored, 'dist/aiko/index.js'))) {
    return vendored;
  }

  const pkg = getOpenspecPackageRoot();
  if (fs.existsSync(path.join(pkg, 'dist/aiko/index.js'))) {
    return pkg;
  }

  return null;
}

export function resolveBundledRuntimeDir(projectRoot: string): string | null {
  const pkg = resolveOpenspecPackageRootForProject(projectRoot);
  if (!pkg) {
    return null;
  }
  const runtime = path.join(pkg, 'runtime');
  return fs.existsSync(runtime) ? runtime : null;
}
