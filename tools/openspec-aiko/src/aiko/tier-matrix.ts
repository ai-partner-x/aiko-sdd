/**
 * Aiko 制品 × 5 档矩阵 loader。
 *
 * @compat OpenSpec 1.3.x
 *
 * **SSoT**: 每个 `openspec/schemas/<schema>/schema.yaml` 的 artifact 上
 * 通过 `changeTypes: { xs: <rule>, s: <rule>, tech: <rule>, m: <rule>, l: <rule> }`
 * 声明启用规则。本模块在运行时扫所有 schema 聚合矩阵。
 *
 * Rule 取值:
 *   required    必填(不写就不能 review approved)
 *   conditional 触发条件式必填(条件由 schema artifact 的 `conditionalWhen` 描述)
 *   optional    选填(团队按情况判断)
 *   skip        跳过(本档位明确不要写,AI 不应主动生成)
 *
 * Layer 由 schema 顶层 `lane` 字段决定:
 *   lane=pd   → layer=pd
 *   lane=arch → layer=arch
 *   lane=dev  → layer=dev
 *   lane=test → layer=test
 *
 * 未提供 changeTypes 的 artifact 默认 'optional'。
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { fileURLToPath } from 'node:url';

export type TierRule = 'required' | 'conditional' | 'optional' | 'skip';
export type ChangeType = 'xs' | 's' | 'tech' | 'm' | 'l';
export type ArtifactLayer = 'pd' | 'arch' | 'dev' | 'test';

export interface ArtifactMatrixEntry {
  /** 制品 id(与 schema.yaml 中 artifact id 对应)。 */
  id: string;
  /** 制品所属层(由 schema lane 字段决定)。 */
  layer: ArtifactLayer;
  /** 5 档下的启用规则。 */
  rules: Record<ChangeType, TierRule>;
}

const CHANGE_TYPES: ChangeType[] = ['xs', 's', 'tech', 'm', 'l'];
const VALID_RULES = new Set<TierRule>(['required', 'conditional', 'optional', 'skip']);

/** 兜底矩阵: 当所有 schema 都加载失败时使用,保证 Validator 不崩。 */
const FALLBACK_MATRIX: ArtifactMatrixEntry[] = [];

/**
 * 解析单个 schema.yaml,返回该 schema 的 artifact 矩阵条目。
 *
 * @returns 失败返回空数组,不抛错。
 */
function parseSchemaFile(schemaPath: string): ArtifactMatrixEntry[] {
  let raw: unknown;
  try {
    const content = fs.readFileSync(schemaPath, 'utf-8');
    raw = parseYaml(content);
  } catch {
    return [];
  }

  if (!raw || typeof raw !== 'object') return [];
  const root = raw as Record<string, unknown>;

  const lane = root.lane;
  const artifacts = root.artifacts;
  if (typeof lane !== 'string' || !Array.isArray(artifacts)) return [];

  const layer = normalizeLane(lane);
  if (!layer) return [];

  const entries: ArtifactMatrixEntry[] = [];
  const seenIds = new Set<string>();

  for (const artifact of artifacts) {
    if (!artifact || typeof artifact !== 'object') continue;
    const a = artifact as Record<string, unknown>;
    const id = a.id;
    if (typeof id !== 'string' || !id) continue;
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    const changeTypesRaw = a.changeTypes;
    const rules = parseRules(changeTypesRaw);

    entries.push({ id, layer, rules });
  }

  return entries;
}

function normalizeLane(lane: string): ArtifactLayer | null {
  if (lane === 'pd' || lane === 'arch' || lane === 'dev' || lane === 'test') {
    return lane;
  }
  return null;
}

function parseRules(raw: unknown): Record<ChangeType, TierRule> {
  const rules: Record<ChangeType, TierRule> = {
    xs: 'optional',
    s: 'optional',
    tech: 'optional',
    m: 'optional',
    l: 'optional',
  };
  if (!raw || typeof raw !== 'object') return rules;
  const map = raw as Record<string, unknown>;
  for (const ct of CHANGE_TYPES) {
    const v = map[ct];
    if (typeof v === 'string' && VALID_RULES.has(v as TierRule)) {
      rules[ct] = v as TierRule;
    }
  }
  return rules;
}

/**
 * 聚合所有 schema 目录的矩阵条目。
 *
 * 查找顺序:
 * 1. project-local `openspec/schemas/`(若 projectRoot 提供)
 * 2. user override `${XDG_DATA_HOME}/openspec/schemas/`
 * 3. package built-in `<package>/schemas/`
 *
 * 同一 artifact id 在多个 schema 中出现时,各自保留(不同 layer)。
 */
function loadTierMatrixFromSchemas(projectRoot?: string): ArtifactMatrixEntry[] {
  const dirs = listSchemaDirs(projectRoot);
  const out: ArtifactMatrixEntry[] = [];

  for (const dir of dirs) {
    const schemaPath = path.join(dir, 'schema.yaml');
    if (!fs.existsSync(schemaPath)) continue;
    const entries = parseSchemaFile(schemaPath);
    out.push(...entries);
  }

  // 跨 schema 同 id 同 layer 去重(如多份 spec-driven-* alias 都贡献 dev/tasks)。
  const seen = new Set<string>();
  const dedup: ArtifactMatrixEntry[] = [];
  for (const entry of out) {
    const key = `${entry.layer}:${entry.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    dedup.push(entry);
  }

  return dedup;
}

function listSchemaDirs(projectRoot?: string): string[] {
  const dirs: string[] = [];
  if (projectRoot) {
    dirs.push(path.join(projectRoot, 'openspec', 'schemas'));
  }
  // package built-in: dist/aiko/tier-matrix.js -> ../../schemas
  try {
    const currentFile = fileURLToPath(import.meta.url);
    const pkgSchemas = path.join(path.dirname(currentFile), '..', '..', 'schemas');
    dirs.push(pkgSchemas);
  } catch {
    // ignore (e.g. running with CJS / bundled)
  }
  return dirs
    .filter((d) => safeIsDir(d))
    .flatMap((d) =>
      fs
        .readdirSync(d, { withFileTypes: true })
        .filter((e) => e.isDirectory())
        .map((e) => path.join(d, e.name))
    );
}

function safeIsDir(p: string): boolean {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}

// ── 缓存 ─────────────────────────────────────────────────────────

const matrixCache = new Map<string, ArtifactMatrixEntry[]>();

/**
 * 获取制品矩阵(带缓存)。
 *
 * @param projectRoot 项目根(用于解析 openspec/schemas)
 * @returns           聚合后的矩阵条目数组
 */
export function getTierMatrix(projectRoot?: string): ArtifactMatrixEntry[] {
  const cacheKey = projectRoot ?? '__nopkg__';
  let cached = matrixCache.get(cacheKey);
  if (!cached) {
    cached = loadTierMatrixFromSchemas(projectRoot);
    if (cached.length === 0) cached = FALLBACK_MATRIX;
    matrixCache.set(cacheKey, cached);
  }
  return cached;
}

/** 清理缓存(测试用)。 */
export function clearTierMatrixCache(): void {
  matrixCache.clear();
}

/**
 * @deprecated 改用 `getTierMatrix(projectRoot)`。本导出仅为向后兼容,
 * 返回不带 projectRoot 的聚合结果(只读 package built-in)。
 */
export const TIER_MATRIX: readonly ArtifactMatrixEntry[] = new Proxy([] as ArtifactMatrixEntry[], {
  get(_target, prop) {
    const matrix = getTierMatrix();
    return Reflect.get(matrix, prop);
  },
  has(_target, prop) {
    const matrix = getTierMatrix();
    return Reflect.has(matrix, prop);
  },
}) as readonly ArtifactMatrixEntry[];

/**
 * 查矩阵规则。
 *
 * @param artifactId  制品 id
 * @param changeType  档位
 * @param projectRoot 项目根
 * @returns           本档位下该制品的启用规则;未定义返回 'optional'
 */
export function getTierRule(
  artifactId: string,
  changeType: ChangeType,
  projectRoot?: string
): TierRule {
  const matrix = getTierMatrix(projectRoot);
  const entry = matrix.find((e) => e.id === artifactId);
  if (!entry) return 'optional';
  return entry.rules[changeType];
}

/**
 * 列出某档位下所有指定规则的制品 id。
 */
export function listArtifactsByRule(
  changeType: ChangeType,
  rule: TierRule,
  projectRoot?: string
): string[] {
  return getTierMatrix(projectRoot)
    .filter((e) => e.rules[changeType] === rule)
    .map((e) => e.id);
}
