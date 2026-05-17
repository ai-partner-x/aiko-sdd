/**
 * Aiko 19 制品 × 5 档矩阵。
 *
 * @compat OpenSpec 1.3.x — 与 docs/agile-tiers.md 中的矩阵保持一致。
 *
 * 图例:
 *   required    必填(不写就不能 review approved)
 *   conditional 触发条件式必填(含 NFR 字段 / 含 AI 能力 / 引入新依赖时必填)
 *   optional    选填(团队按情况判断)
 *   skip        跳过(本档位明确不要写,AI 不应主动生成)
 */

export type TierRule = 'required' | 'conditional' | 'optional' | 'skip';
export type ChangeType = 'xs' | 's' | 'tech' | 'm' | 'l';
export type ArtifactLayer = 'pm' | 'arch' | 'dev' | 'test';

export interface ArtifactMatrixEntry {
  /** 制品 id(与 schema.yaml 中 artifact id 对应)。 */
  id: string;
  /** 制品所属层。 */
  layer: ArtifactLayer;
  /** 5 档下的启用规则。 */
  rules: Record<ChangeType, TierRule>;
}

/**
 * 19 制品矩阵(完整定义)。
 *
 * 与 docs/agile-tiers.md 「19 制品 × 5 档矩阵」一一对应。
 * 修改时必须同步更新文档,反之亦然。
 */
export const TIER_MATRIX: ArtifactMatrixEntry[] = [
  // ── PM 层(10 件) ─────────────────────────────────────────────
  { id: 'vision',          layer: 'pm', rules: { xs: 'skip', s: 'skip',        tech: 'skip', m: 'required', l: 'required' } },
  { id: 'stories',         layer: 'pm', rules: { xs: 'skip', s: 'skip',        tech: 'skip', m: 'required', l: 'required' } },
  { id: 'requirements',    layer: 'pm', rules: { xs: 'skip', s: 'required',    tech: 'skip', m: 'required', l: 'required' } },
  { id: 'nfr',             layer: 'pm', rules: { xs: 'skip', s: 'conditional', tech: 'skip', m: 'required', l: 'required' } },
  { id: 'acceptance',      layer: 'pm', rules: { xs: 'skip', s: 'required',    tech: 'conditional', m: 'required', l: 'required' } },
  { id: 'product-design',  layer: 'pm', rules: { xs: 'skip', s: 'skip',        tech: 'skip', m: 'optional', l: 'required' } },
  { id: 'risks',           layer: 'pm', rules: { xs: 'skip', s: 'skip',        tech: 'skip', m: 'optional', l: 'required' } },
  { id: 'rollout',         layer: 'pm', rules: { xs: 'skip', s: 'optional',    tech: 'optional', m: 'required', l: 'required' } },
  { id: 'glossary',        layer: 'pm', rules: { xs: 'skip', s: 'optional',    tech: 'skip', m: 'required', l: 'required' } },
  { id: 'ai-spec',         layer: 'pm', rules: { xs: 'skip', s: 'conditional', tech: 'skip', m: 'conditional', l: 'required' } },

  // ── 架构层(3 件) ───────────────────────────────────────────────
  { id: 'architecture',    layer: 'arch', rules: { xs: 'skip', s: 'skip',        tech: 'optional', m: 'required', l: 'required' } },
  { id: 'adr',             layer: 'arch', rules: { xs: 'skip', s: 'conditional', tech: 'required', m: 'required', l: 'required' } },
  { id: 'quality-attributes', layer: 'arch', rules: { xs: 'skip', s: 'skip',     tech: 'skip',     m: 'optional', l: 'required' } },

  // ── 开发层(4 件) ───────────────────────────────────────────────
  // 注: 开发层 schema 已通过 spec-driven-<档位> 5 档变体的 artifacts 列表表达启用关系,
  //     这里的矩阵主要供"跨 schema 项目级矩阵审计"使用。
  { id: 'proposal',        layer: 'dev', rules: { xs: 'skip', s: 'required', tech: 'skip',     m: 'required', l: 'required' } },
  { id: 'specs',           layer: 'dev', rules: { xs: 'skip', s: 'required', tech: 'skip',     m: 'required', l: 'required' } },
  { id: 'design',          layer: 'dev', rules: { xs: 'skip', s: 'skip',     tech: 'required', m: 'required', l: 'required' } },
  { id: 'tasks',           layer: 'dev', rules: { xs: 'required', s: 'required', tech: 'required', m: 'required', l: 'required' } },

  // ── 测试层(2 件) ───────────────────────────────────────────────
  { id: 'test-cases',      layer: 'test', rules: { xs: 'optional', s: 'required', tech: 'required', m: 'required', l: 'required' } },
  { id: 'test-evidence',   layer: 'test', rules: { xs: 'skip',     s: 'optional', tech: 'optional', m: 'required', l: 'required' } },
];

/**
 * 查矩阵规则。
 *
 * @param artifactId  制品 id
 * @param changeType  档位
 * @returns           本档位下该制品的启用规则;未定义返回 'optional'
 */
export function getTierRule(artifactId: string, changeType: ChangeType): TierRule {
  const entry = TIER_MATRIX.find((e) => e.id === artifactId);
  if (!entry) return 'optional';
  return entry.rules[changeType];
}

/**
 * 列出某档位下所有 required / conditional / optional / skip 的制品 id。
 */
export function listArtifactsByRule(changeType: ChangeType, rule: TierRule): string[] {
  return TIER_MATRIX.filter((e) => e.rules[changeType] === rule).map((e) => e.id);
}
