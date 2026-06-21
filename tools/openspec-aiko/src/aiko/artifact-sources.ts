/**
 * OpenSpec 制品源文件路径解析（.md / .mdx）。
 *
 * pd-driven 制品默认 .mdx；其它 schema 仍用 schema.yaml 的 generates 字段。
 * 解析时优先 canonical 路径，再回退 legacy .md 以兼容旧 change。
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

import { artifactOutputExists } from '../core/artifact-graph/outputs.js';
import { resolveSchema } from '../core/artifact-graph/resolver.js';

/** PD 层 10 件制品 id（与 tier-matrix / pd-driven schema 一致）。 */
export const PD_ARTIFACT_IDS = [
  'vision',
  'stories',
  'requirements',
  'nfr',
  'acceptance',
  'product-design',
  'risks',
  'rollout',
  'glossary',
  'ai-spec',
] as const;

export type PdArtifactId = (typeof PD_ARTIFACT_IDS)[number];

/** pd-driven 默认 generates（schema 不可读时的兜底）。 */
export const PD_ARTIFACT_GENERATES: Record<PdArtifactId, string> = {
  vision: 'vision.mdx',
  stories: 'stories.mdx',
  requirements: 'requirements.mdx',
  nfr: 'nfr.mdx',
  acceptance: 'acceptance.mdx',
  'product-design': 'product-design.mdx',
  risks: 'risks.mdx',
  rollout: 'rollout.mdx',
  glossary: 'glossary.mdx',
  'ai-spec': 'ai-spec.mdx',
};

/** legacy .md 文件名（向后兼容）。 */
const PD_LEGACY_GENERATES: Record<PdArtifactId, string> = {
  vision: 'vision.md',
  stories: 'stories.md',
  requirements: 'requirements.md',
  nfr: 'nfr.md',
  acceptance: 'acceptance.md',
  'product-design': 'product-design.md',
  risks: 'risks.md',
  rollout: 'rollout.md',
  glossary: 'glossary.md',
  'ai-spec': 'ai-spec.md',
};

export function isArtifactSourceFile(name: string): boolean {
  return name.endsWith('.md') || name.endsWith('.mdx');
}

/** 制品源文件扩展名优先级（.mdx 优先，.md 回退）。 */
export const ARTIFACT_SOURCE_EXTENSIONS = ['.mdx', '.md'] as const;

/**
 * 在目录下按 stem 解析制品文件（如 tasks、proposal、review-log）。
 * @returns 绝对路径与相对 dir 的文件名；不存在则 null。
 */
export function resolveNamedArtifactFile(
  dir: string,
  stem: string
): { absPath: string; relPath: string } | null {
  const base = stem.replace(/\.(md|mdx)$/, '');
  for (const ext of ARTIFACT_SOURCE_EXTENSIONS) {
    const relPath = `${base}${ext}`;
    const absPath = path.join(dir, relPath);
    if (fs.existsSync(absPath) && fs.statSync(absPath).isFile()) {
      return { absPath, relPath };
    }
  }
  return null;
}

/**
 * 解析 capability 目录下的 spec 文件（spec.mdx 优先，spec.md 回退）。
 */
export function resolveCapabilitySpecFile(
  capabilityDir: string
): { absPath: string; relPath: string; entryPath: string } | null {
  const resolved = resolveNamedArtifactFile(capabilityDir, 'spec');
  if (!resolved) return null;
  const capName = path.basename(capabilityDir);
  return { ...resolved, entryPath: `${capName}/${resolved.relPath}` };
}

/** 从制品文件名解析 artifact id（vision.mdx → vision）。 */
export function getArtifactIdFromBasename(basename: string): string | null {
  if (basename.endsWith('.mdx')) return basename.slice(0, -4);
  if (basename.endsWith('.md')) return basename.slice(0, -3);
  return null;
}

export function isPdArtifactId(id: string): id is PdArtifactId {
  return (PD_ARTIFACT_IDS as readonly string[]).includes(id);
}

/**
 * 从 schema 构建 artifact id → generates 映射。
 * schema 加载失败时，pd-driven 用 PD_ARTIFACT_GENERATES，其它用 `<id>.mdx`。
 */
export function buildGeneratesMap(
  schemaName: string,
  projectRoot?: string
): Map<string, string> {
  const map = new Map<string, string>();
  try {
    const schema = resolveSchema(schemaName, projectRoot);
    for (const artifact of schema.artifacts) {
      map.set(artifact.id, artifact.generates);
    }
    return map;
  } catch {
    if (schemaName === 'pd-driven') {
      for (const id of PD_ARTIFACT_IDS) {
        map.set(id, PD_ARTIFACT_GENERATES[id]);
      }
    }
    return map;
  }
}

/** 无 schema 时的默认 generates（specs 等特殊 id 由调用方处理）。 */
export function defaultGeneratesForArtifact(artifactId: string): string {
  if (isPdArtifactId(artifactId)) {
    return PD_ARTIFACT_GENERATES[artifactId];
  }
  return `${artifactId}.mdx`;
}

/**
 * 检查 change 目录下制品是否存在（读 schema generates，含 glob）。
 */
export function artifactExistsInChange(
  changeDir: string,
  artifactId: string,
  schemaName: string,
  projectRoot?: string
): boolean {
  if (artifactId === 'specs') {
    const specsDir = path.join(changeDir, 'specs');
    if (!fs.existsSync(specsDir) || !fs.statSync(specsDir).isDirectory()) {
      return false;
    }
    try {
      return fs.readdirSync(specsDir).length > 0;
    } catch {
      return false;
    }
  }

  const generatesMap = buildGeneratesMap(schemaName, projectRoot);
  const canonical = generatesMap.get(artifactId) ?? defaultGeneratesForArtifact(artifactId);

  // 目录型制品(generates 以 / 结尾,如 prototype/): 目录存在且非空即视为存在。
  if (canonical.endsWith('/')) {
    const dir = path.join(changeDir, canonical);
    try {
      return fs.statSync(dir).isDirectory() && fs.readdirSync(dir).length > 0;
    } catch {
      return false;
    }
  }

  if (artifactOutputExists(changeDir, canonical)) {
    return true;
  }

  // pd-driven legacy .md
  if (schemaName === 'pd-driven' && isPdArtifactId(artifactId)) {
    const legacy = PD_LEGACY_GENERATES[artifactId];
    if (legacy !== canonical) {
      return artifactOutputExists(changeDir, legacy);
    }
  }

  // 其它 schema legacy: `<id>.md` 当 generates 已是 .mdx 时
  if (canonical.endsWith('.mdx')) {
    return artifactOutputExists(changeDir, `${artifactId}.md`);
  }

  return false;
}

/** matrix / issue 报告用的期望路径（canonical，不要求文件已存在）。 */
export function expectedArtifactPath(
  artifactId: string,
  schemaName: string,
  projectRoot?: string
): string {
  const generatesMap = buildGeneratesMap(schemaName, projectRoot);
  return generatesMap.get(artifactId) ?? defaultGeneratesForArtifact(artifactId);
}

/**
 * 解析 PD 包内单个制品的实际文件（.mdx 优先，.md 回退）。
 * @returns 绝对路径与相对 PD 目录的路径；不存在则 null。
 */
export function resolvePdArtifactFile(
  pdDir: string,
  artifactId: PdArtifactId
): { absPath: string; relPath: string } | null {
  const candidates = [PD_ARTIFACT_GENERATES[artifactId], PD_LEGACY_GENERATES[artifactId]];
  const seen = new Set<string>();
  for (const rel of candidates) {
    if (seen.has(rel)) continue;
    seen.add(rel);
    const absPath = path.join(pdDir, rel);
    if (fs.existsSync(absPath) && fs.statSync(absPath).isFile()) {
      return { absPath, relPath: rel };
    }
  }
  return null;
}

/** 递归列出 change 目录下所有 .md / .mdx 源文件（绝对路径）。 */
export function listArtifactSourceFiles(dir: string): string[] {
  const out: string[] = [];
  walk(dir, out);
  return out;

  function walk(d: string, acc: string[]): void {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) {
        walk(full, acc);
      } else if (entry.isFile() && isArtifactSourceFile(entry.name)) {
        acc.push(full);
      }
    }
  }
}
