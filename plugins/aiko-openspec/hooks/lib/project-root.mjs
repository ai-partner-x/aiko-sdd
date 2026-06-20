/**
 * 从文件路径或 cwd 向上查找 Aiko 消费者项目根。
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

export function isProjectRoot(dir) {
  return (
    fs.existsSync(path.join(dir, 'openspec', 'config.yaml')) &&
    fs.existsSync(path.join(dir, 'openspec', 'changes'))
  );
}

export function findProjectRootFromFile(startFile) {
  let dir = path.dirname(path.resolve(startFile));
  for (let i = 0; i < 24; i += 1) {
    if (isProjectRoot(dir)) {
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

export function findProjectRootFromDir(startDir) {
  let dir = path.resolve(startDir);
  for (let i = 0; i < 24; i += 1) {
    if (isProjectRoot(dir)) {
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
 * OpenSpec Aiko CLI dist（供 diagram lint 等 hook 使用）。
 * @param {string} projectRoot
 */
export function resolveAikoEntry(projectRoot) {
  if (process.env.AIKO_OPENSPEC_PACKAGE_ROOT) {
    const entry = path.join(
      process.env.AIKO_OPENSPEC_PACKAGE_ROOT,
      'dist/aiko/index.js'
    );
    if (fs.existsSync(entry)) {
      return entry;
    }
  }

  const vendored = path.join(projectRoot, 'tools/openspec-aiko/dist/aiko/index.js');
  if (fs.existsSync(vendored)) {
    return vendored;
  }

  return null;
}
