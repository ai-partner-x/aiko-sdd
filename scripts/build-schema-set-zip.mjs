#!/usr/bin/env node
/**
 * Pack aiko-sdd as a collab schema-set zip (manifest.json + schemas + docs + skills).
 *
 * SSoT: 每个 schema.yaml 的 artifact.changeTypes 是档位启用规则的唯一真相源。
 * 本脚本只做聚合,不再硬编码 TIER_MATRIX。
 *
 * Usage:
 *   node scripts/build-schema-set-zip.mjs [--out /tmp/aiko-sdd-schema-set.zip]
 */
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SCHEMA_ROOT = join(ROOT, 'openspec/schemas')
const OUT = process.argv.includes('--out')
  ? process.argv[process.argv.indexOf('--out') + 1]
  : join(tmpdir(), 'aiko-sdd-schema-set.zip')

const CHANGE_TYPES = ['xs', 's', 'tech', 'm', 'l']
const VALID_RULES = new Set(['required', 'conditional', 'optional', 'skip'])

/** Schema 元信息(声明哪些 schema 打进 zip + 版本号 + 适用 change-type)。
 *
 * 4 个 schema 一一对应 4 条 lane(产品 / 架构 / 开发 / 测试)。
 *
 * 注: 旧 `spec-driven-xs/s/tech/m/l` 5 个 alias 已彻底删除;
 *     Collab 端如仍有引用,需要重新绑定本 manifest(版本 5.0.0+)。
 */
const SCHEMA_DEFS = [
  { id: 'pd-driven', version: '4.0.0', changeTypes: CHANGE_TYPES },
  { id: 'arch-driven', version: '2.0.0', changeTypes: CHANGE_TYPES },
  { id: 'spec-driven', version: '1.0.0', changeTypes: CHANGE_TYPES },
  { id: 'test-driven', version: '2.0.0', changeTypes: CHANGE_TYPES },
]

function safeExists(p) {
  try {
    statSync(p)
    return true
  } catch {
    return false
  }
}

function parseSchemaHeader(schemaId) {
  const path = join(SCHEMA_ROOT, schemaId, 'schema.yaml')
  const text = readFileSync(path, 'utf8')
  const header = {}
  for (const line of text.split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue
    if (line.startsWith('artifacts:')) break
    if (line.startsWith(' ')) continue
    const match = line.match(/^([\w-]+):\s*(.+)$/)
    if (match) header[match[1]] = match[2].trim()
  }
  return header
}

/**
 * Regex 解析 schema.yaml 的 artifacts 列表(避免引入 yaml 依赖)。
 * 提取每个 artifact 的:
 *   id / generates / requires / changeTypes / conditionalWhen / requiresByChangeType
 */
function parseSchemaArtifacts(schemaId) {
  const path = join(SCHEMA_ROOT, schemaId, 'schema.yaml')
  const text = readFileSync(path, 'utf8')
  const artifacts = []
  const blocks = text.split(/\n  - id: /).slice(1)
  for (const block of blocks) {
    const id = block.match(/^([\w-]+)/)?.[1]
    if (!id) continue

    const generates = block
      .match(/\n    generates:\s*(.+)/)?.[1]
      ?.trim()
      .replace(/^["']|["']$/g, '')
    if (!generates) continue

    const requires = []
    const requiresBlock = block.match(/\n    requires:\s*\n((?:      - [\w-]+\n?)+)/)
    if (requiresBlock) {
      for (const line of requiresBlock[1].split('\n')) {
        const req = line.match(/- ([\w-]+)/)?.[1]
        if (req) requires.push(req)
      }
    }

    const changeTypes = parseChangeTypesLine(block)
    const conditionalWhen = parseSubBlock(block, 'conditionalWhen')
    const requiresByChangeType = parseRequiresByChangeType(block)

    artifacts.push({ id, generates, requires, changeTypes, conditionalWhen, requiresByChangeType })
  }
  return artifacts
}

/**
 * 解析 inline-map `changeTypes: { xs: skip, s: required, ... }`
 * 不支持多行 mapping(本仓库约定 inline 一行,保持简洁)。
 */
function parseChangeTypesLine(block) {
  const m = block.match(/\n    changeTypes:\s*\{([^}]+)\}/)
  const rules = { xs: 'optional', s: 'optional', tech: 'optional', m: 'optional', l: 'optional' }
  if (!m) return rules
  const inner = m[1]
  for (const pair of inner.split(',')) {
    const kv = pair.split(':').map((s) => s.trim())
    if (kv.length !== 2) continue
    const [k, v] = kv
    if (CHANGE_TYPES.includes(k) && VALID_RULES.has(v)) rules[k] = v
  }
  return rules
}

/**
 * 解析子块 `<key>:\n      <ct>: <text>`,返回 `{ ct: text }`。
 * 用于 conditionalWhen。
 */
function parseSubBlock(block, key) {
  const re = new RegExp(`\\n    ${key}:\\s*\\n((?:      [\\w-]+:.+\\n?)+)`)
  const m = block.match(re)
  if (!m) return null
  const result = {}
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^      ([\w-]+):\s*(.+)$/)
    if (!kv) continue
    result[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, '')
  }
  return Object.keys(result).length ? result : null
}

/**
 * 解析 inline-list 形式:
 *   requiresByChangeType:
 *     xs: []
 *     s: [specs]
 *     m: [specs, design]
 */
function parseRequiresByChangeType(block) {
  const re = /\n    requiresByChangeType:\s*\n((?:      [\w-]+:\s*\[[^\]]*\]\n?)+)/
  const m = block.match(re)
  if (!m) return null
  const result = {}
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^      ([\w-]+):\s*\[([^\]]*)\]/)
    if (!kv) continue
    const list = kv[2]
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0)
    result[kv[1]] = list
  }
  return Object.keys(result).length ? result : null
}

function buildChangeTypesSummary(artifacts, supportedChangeTypes) {
  const summary = {}
  for (const ct of supportedChangeTypes) {
    const required = []
    const conditional = []
    const optional = []
    const skipped = []
    for (const a of artifacts) {
      const rule = a.changeTypes[ct]
      if (rule === 'required') required.push(a.id)
      else if (rule === 'conditional') conditional.push(a.id)
      else if (rule === 'optional') optional.push(a.id)
      else if (rule === 'skip') skipped.push(a.id)
    }
    summary[ct] = { required, conditional, optional, skipped }
  }
  return summary
}

function copyDirFiltered(src, dest, filter) {
  mkdirSync(dest, { recursive: true })
  for (const name of filter) {
    const from = join(src, name)
    try {
      cpSync(from, join(dest, name), { recursive: true })
    } catch {
      // skip missing optional docs
    }
  }
}

function copySkillDirs(destSkills) {
  mkdirSync(destSkills, { recursive: true })
  const sources = [join(ROOT, '.cursor/skills'), join(ROOT, '.agents/skills')]
  for (const src of sources) {
    try {
      cpSync(src, destSkills, { recursive: true, force: true })
    } catch {
      // optional
    }
  }
}

// ── 主流程 ─────────────────────────────────────────────────────────

const schemas = SCHEMA_DEFS.map((def) => {
  const schemaDir = join(SCHEMA_ROOT, def.id)
  if (!safeExists(schemaDir)) {
    console.warn(`[warn] schema dir '${def.id}' not found, skipping`)
    return null
  }
  const header = parseSchemaHeader(def.id)
  const artifacts = parseSchemaArtifacts(def.id)
  const laneOrder = header.laneOrder != null ? Number(header.laneOrder) : null
  return {
    id: def.id,
    version: def.version,
    lane: header.lane ?? null,
    laneLabel: header.laneLabel ?? null,
    laneShortLabel: header.laneShortLabel ?? header.laneLabel ?? null,
    laneOrder: Number.isFinite(laneOrder) ? laneOrder : null,
    artifacts: artifacts.map((a) => ({
      id: a.id,
      generates: a.generates,
      requires: a.requires,
      changeTypes: a.changeTypes,
      conditionalWhen: a.conditionalWhen,
      requiresByChangeType: a.requiresByChangeType,
    })),
    changeTypes: buildChangeTypesSummary(artifacts, def.changeTypes),
  }
}).filter((s) => s !== null)

const manifest = {
  schema_set_id: 'aiko-sdd',
  name: 'Aiko SDD Schema Set',
  description: 'Standard OpenSpec schema set from aiko-sdd (产品 / 架构 / 开发 / 测试 四条流程).',
  version: '5.0.0',
  changeTypeMatrixSource: 'schema.yaml#artifacts[].changeTypes',
  schemas,
}

const staging = mkdtempSync(join(tmpdir(), 'aiko-sdd-schema-set-'))
try {
  writeFileSync(join(staging, 'manifest.json'), JSON.stringify(manifest, null, 2))
  cpSync(SCHEMA_ROOT, join(staging, 'schemas'), { recursive: true })
  copyDirFiltered(join(ROOT, 'docs'), join(staging, 'docs'), [
    'agile-tiers.md',
    'single-source-of-truth.md',
    'README.md',
    'architecture-overview.md',
    'validator-catalog.md',
  ])
  copySkillDirs(join(staging, 'skills'))

  mkdirSync(dirname(OUT), { recursive: true })
  execFileSync('zip', ['-r', '-q', OUT, '.'], { cwd: staging })
  console.log(`Built ${OUT} (${schemas.length} schemas)`)
} finally {
  rmSync(staging, { recursive: true, force: true })
}
