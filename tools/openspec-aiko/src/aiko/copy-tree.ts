/**
 * 递归复制目录或文件。
 */

import fs from 'node:fs';
import path from 'node:path';

export function copyPath(src: string, dst: string, opts: { force?: boolean } = {}): void {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const name of fs.readdirSync(src)) {
      copyPath(path.join(src, name), path.join(dst, name), opts);
    }
    return;
  }

  if (fs.existsSync(dst) && !opts.force) {
    return;
  }
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

export function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}
