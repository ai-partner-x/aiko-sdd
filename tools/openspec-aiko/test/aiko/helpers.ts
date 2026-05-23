/**
 * Aiko Validator 测试共用工具。
 *
 * 设计原则:
 *   - 每个测试用例自建临时目录 + 自清理(无残留)
 *   - 提供"最小合法 change"的工厂,变体测试只改要测的字段
 *   - 不依赖真实 sample,完全用临时 fixture(防 sample 改动破坏测试)
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

import type { ValidationIssue } from '../../src/core/validation/types.js';
import { clearTierMatrixCache } from '../../src/aiko/tier-matrix.js';

/**
 * 真实 aiko-sdd 仓库的 schemas 目录路径(测试 fixture 来源)。
 *
 * createTestChange 会把这个目录软链到临时 projectRoot/openspec/schemas,
 * 让 matrix-validator 能从 projectRoot 解析到 changeTypes 矩阵。
 */
const REPO_SCHEMAS_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  '..',
  '..',
  'openspec',
  'schemas'
);

export interface TestChange {
  /** 项目根(含 openspec/) */
  projectRoot: string;
  /** change 目录绝对路径 */
  changeDir: string;
  /** change 名 */
  changeName: string;
  /** 写一个文件到 change 目录 */
  writeFile(relPath: string, content: string): Promise<void>;
  /** 删一个文件 */
  removeFile(relPath: string): Promise<void>;
  /** 清理整个 projectRoot */
  cleanup(): Promise<void>;
}

/**
 * 创建一个临时 change 目录,并写入 .openspec.yaml。
 *
 * @param schema      schema 名(决定 layer 范围)
 * @param changeType  档位
 * @param extraMeta   .openspec.yaml 额外字段(yaml 字符串片段,会插入到末尾)
 */
export async function createTestChange(opts: {
  schema?: string;
  changeType?: string;
  changeName?: string;
  extraMeta?: string;
}): Promise<TestChange> {
  const projectRoot = path.join(os.tmpdir(), `aiko-test-${randomUUID()}`);
  const changeName = opts.changeName ?? `test-change-${randomUUID().slice(0, 8)}`;
  const changeDir = path.join(projectRoot, 'openspec', 'changes', changeName);
  await fs.mkdir(changeDir, { recursive: true });

  // 软链真实 schemas/ 到 projectRoot,让 matrix-validator 能加载到 aiko 自定义
  // schema 的 changeTypes 矩阵。tier-matrix 缓存以 projectRoot 为 key,临时目录
  // 不会跨用例串扰,但仍 clear 一下保证测试隔离。
  clearTierMatrixCache();
  const schemasParent = path.join(projectRoot, 'openspec');
  await fs.mkdir(schemasParent, { recursive: true });
  try {
    await fs.symlink(REPO_SCHEMAS_DIR, path.join(schemasParent, 'schemas'), 'dir');
  } catch {
    // Fallback: 部分 CI / Windows 不支持软链,改为递归复制。
    await fs.cp(REPO_SCHEMAS_DIR, path.join(schemasParent, 'schemas'), {
      recursive: true,
    });
  }

  const meta = [
    `schema: ${opts.schema ?? 'pd-driven'}`,
    `change-type: ${opts.changeType ?? 's'}`,
    'scale: small',
    opts.extraMeta ?? '',
  ]
    .filter(Boolean)
    .join('\n');
  await fs.writeFile(path.join(changeDir, '.openspec.yaml'), meta + '\n', 'utf-8');

  return {
    projectRoot,
    changeDir,
    changeName,
    async writeFile(relPath, content) {
      const full = path.join(changeDir, relPath);
      await fs.mkdir(path.dirname(full), { recursive: true });
      await fs.writeFile(full, content, 'utf-8');
    },
    async removeFile(relPath) {
      const full = path.join(changeDir, relPath);
      try {
        await fs.unlink(full);
      } catch {
        // ignore
      }
    },
    async cleanup() {
      await fs.rm(projectRoot, { recursive: true, force: true });
    },
  };
}

/** 计数 issues 中的 ERROR/WARNING/INFO 条数 */
export function countByLevel(issues: ValidationIssue[]) {
  const out = { ERROR: 0, WARNING: 0, INFO: 0 };
  for (const i of issues) out[i.level] += 1;
  return out;
}

/** 找出所有匹配 message 子串的 issue */
export function findIssues(issues: ValidationIssue[], substr: string): ValidationIssue[] {
  return issues.filter((i) => i.message.includes(substr));
}

/** 断言 issue 列表里有一条匹配的 ERROR */
export function expectError(issues: ValidationIssue[], substr: string): ValidationIssue {
  const matches = findIssues(issues, substr).filter((i) => i.level === 'ERROR');
  if (matches.length === 0) {
    throw new Error(
      `Expected ERROR containing "${substr}", got:\n` +
        issues.map((i) => `  [${i.level}] ${i.path}: ${i.message}`).join('\n')
    );
  }
  return matches[0];
}

/** 断言 issue 列表里没有任何 ERROR */
export function expectNoError(issues: ValidationIssue[]): void {
  const errors = issues.filter((i) => i.level === 'ERROR');
  if (errors.length > 0) {
    throw new Error(
      `Expected no ERROR, got:\n` +
        errors.map((i) => `  [${i.level}] ${i.path}: ${i.message}`).join('\n')
    );
  }
}
