import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

/** plugin/scripts/*.mjs → aiko-sdd 仓库根 */
export function repoRootFromScript(importMetaUrl) {
  return path.resolve(path.dirname(fileURLToPath(importMetaUrl)), '../../..');
}

export function pluginRoot(repoRoot) {
  return path.join(repoRoot, 'plugins/aiko-openspec');
}
