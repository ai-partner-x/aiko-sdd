/**
 * Feature bundle SSoT: group + references templates for multi-package delivery.
 *
 * L1 group     — archive unit + sibling discovery
 * L2 references — Collab dependency graph (generated from role template)
 * L3 trace      — artifact content lineage (handled by other validators)
 */

import { promises as fs } from 'node:fs';
import * as fsSync from 'node:fs';
import * as path from 'path';
import { parse as parseYaml } from 'yaml';

import type { AikoChangeTypeValue, AikoReferenceValue } from './change-metadata.aiko.js';
import {
  findGroupMembers,
  inferGroupFromName,
  inferRole,
  listActiveChanges,
  readArchiveConfig,
  type GroupedChange,
} from './group-archive.js';
import { buildWorkflowMetadataFields } from './workflow-profile-infer.js';
import { readChangeMetadata, writeChangeMetadata } from '../utils/change-metadata.js';

export type PackageRole = 'pd' | 'arch' | 'dev' | 'test';

export interface FeatureSlugs {
  pd: string;
  arch: string;
  dev: string;
  test: string;
}

export interface FeatureBundle {
  groupId: string;
  profile: AikoChangeTypeValue;
  slugs: FeatureSlugs;
  members: Partial<Record<PackageRole, GroupedChange>>;
  missingRoles: PackageRole[];
}

export interface BundleReferenceTemplate {
  pd: AikoReferenceValue[];
  arch: AikoReferenceValue[];
  dev: AikoReferenceValue[];
  test: AikoReferenceValue[];
}

export const DEFAULT_REFERENCE_TEMPLATES: Record<AikoChangeTypeValue, BundleReferenceTemplate> = {
  xs: {
    pd: [],
    arch: [],
    dev: [],
    test: [],
  },
  s: {
    pd: [],
    arch: [],
    dev: [{ type: 'pd', change: '' }, { type: 'test', change: '' }],
    test: [{ type: 'pd', change: '' }],
  },
  tech: {
    pd: [],
    arch: [],
    dev: [{ type: 'arch', change: '' }],
    test: [],
  },
  m: {
    pd: [],
    arch: [{ type: 'pd', change: '' }],
    test: [{ type: 'pd', change: '' }],
    dev: [
      { type: 'pd', change: '' },
      { type: 'arch', change: '' },
      { type: 'test', change: '' },
    ],
  },
  l: {
    pd: [],
    arch: [{ type: 'pd', change: '' }],
    test: [{ type: 'pd', change: '' }],
    dev: [
      { type: 'pd', change: '' },
      { type: 'arch', change: '' },
      { type: 'test', change: '' },
    ],
  },
};

const PROFILE_ROLES: Record<AikoChangeTypeValue, PackageRole[]> = {
  xs: ['dev'],
  s: ['pd', 'dev', 'test'],
  tech: ['arch', 'dev'],
  m: ['pd', 'arch', 'dev', 'test'],
  l: ['pd', 'arch', 'dev', 'test'],
};

/** Tier → package roles SSoT (feature bundle + workflow profile packages 校验共用). */
export const PROFILE_ROLES_BY_TIER: Readonly<
  Record<AikoChangeTypeValue, readonly PackageRole[]>
> = PROFILE_ROLES;

export function slugForRole(groupId: string, role: PackageRole): string {
  switch (role) {
    case 'pd':
      return `${groupId}-pd`;
    case 'arch':
      return `${groupId}-arch`;
    case 'test':
      return `${groupId}-test`;
    case 'dev':
      return groupId;
  }
}

export function slugsForGroup(groupId: string): FeatureSlugs {
  return {
    pd: slugForRole(groupId, 'pd'),
    arch: slugForRole(groupId, 'arch'),
    dev: slugForRole(groupId, 'dev'),
    test: slugForRole(groupId, 'test'),
  };
}

function resolveGroupIdFromAnchor(anchor: string, member?: GroupedChange): string {
  if (member?.group) {
    return member.group;
  }
  return inferGroupFromName(anchor);
}

function resolveProfile(
  members: Partial<Record<PackageRole, GroupedChange>>,
  fallback: AikoChangeTypeValue = 'm'
): AikoChangeTypeValue {
  const pd = members.pd;
  const dev = members.dev;
  const ct =
    (pd?.changeType as AikoChangeTypeValue | undefined) ??
    (dev?.changeType as AikoChangeTypeValue | undefined);
  if (ct && ct in PROFILE_ROLES) {
    return ct;
  }
  return fallback;
}

function materializeReferences(
  template: AikoReferenceValue[],
  groupId: string
): AikoReferenceValue[] {
  return template.map((ref) => ({
    type: ref.type,
    change: slugForRole(groupId, ref.type as PackageRole),
  }));
}

/** Resolve expected upstream references for a package role. */
export function getExpectedReferences(
  role: PackageRole,
  groupId: string,
  profile: AikoChangeTypeValue,
  templates: Record<AikoChangeTypeValue, BundleReferenceTemplate> = DEFAULT_REFERENCE_TEMPLATES
): AikoReferenceValue[] {
  const template = templates[profile]?.[role] ?? [];
  return materializeReferences(template, groupId);
}

/** Discover sibling packages for a PD slug, group id, or any member slug. */
export async function resolveBundle(
  projectRoot: string,
  anchor: string
): Promise<FeatureBundle> {
  const active = await listActiveChanges(projectRoot);
  const anchorMember = active.find((c) => c.name === anchor);

  let groupId: string;
  if (anchorMember?.group) {
    groupId = anchorMember.group;
  } else if (active.some((c) => c.group === anchor)) {
    groupId = anchor;
  } else {
    groupId = resolveGroupIdFromAnchor(anchor, anchorMember);
  }

  const cfg = await readArchiveConfig(projectRoot);
  const grouped = await findGroupMembers(projectRoot, groupId, cfg);

  const members: Partial<Record<PackageRole, GroupedChange>> = {};
  for (const item of grouped) {
    members[item.role] = item;
  }

  const profile = resolveProfile(members, 'm');
  const expectedRoles = PROFILE_ROLES[profile];
  const missingRoles = expectedRoles.filter((role) => !members[role]);

  return {
    groupId,
    profile,
    slugs: slugsForGroup(groupId),
    members,
    missingRoles,
  };
}

export function referencesEqual(
  actual: AikoReferenceValue[] | undefined,
  expected: AikoReferenceValue[]
): boolean {
  const norm = (refs: AikoReferenceValue[]) =>
    [...refs]
      .map((r) => `${r.type}:${r.change}`)
      .sort()
      .join('|');
  return norm(actual ?? []) === norm(expected);
}

export interface ApplyMetadataResult {
  change: string;
  role: PackageRole;
  updated: boolean;
  group: string;
  references: AikoReferenceValue[];
}

/** Merge group + role-based references into an existing change directory. */
export async function applyPackageMetadata(
  projectRoot: string,
  changeName: string,
  options: { profile?: AikoChangeTypeValue; groupId?: string } = {}
): Promise<ApplyMetadataResult> {
  const changeDir = path.join(projectRoot, 'openspec', 'changes', changeName);
  try {
    await fs.access(changeDir);
  } catch {
    throw new Error(`Change directory not found: openspec/changes/${changeName}`);
  }

  const bundle = options.groupId
    ? {
        groupId: options.groupId,
        profile: options.profile ?? 'm',
        slugs: slugsForGroup(options.groupId),
        members: {},
        missingRoles: [],
      }
    : await resolveBundle(projectRoot, changeName);

  const existing = readChangeMetadata(changeDir, projectRoot);
  if (!existing) {
    throw new Error(`Missing .openspec.yaml in openspec/changes/${changeName}`);
  }

  const role = inferRole(changeName, existing.schema ?? 'unknown') as PackageRole;
  const profile = options.profile ?? bundle.profile;
  const templates = loadReferenceTemplatesSync(projectRoot);
  const references = getExpectedReferences(role, bundle.groupId, profile, templates);

  const next = {
    ...existing,
    group: bundle.groupId,
    references,
    ...buildWorkflowMetadataFields(
      projectRoot,
      existing.schema ?? 'unknown',
      profile
    ),
  };

  writeChangeMetadata(changeDir, next as typeof existing, projectRoot);

  return {
    change: changeName,
    role,
    updated: true,
    group: bundle.groupId,
    references,
  };
}

/** Apply bundle metadata to all existing members (or explicit role list). */
export async function applyBundleMetadata(
  projectRoot: string,
  anchor: string,
  roles?: PackageRole[]
): Promise<ApplyMetadataResult[]> {
  const bundle = await resolveBundle(projectRoot, anchor);
  const targetRoles = roles ?? (Object.keys(bundle.members) as PackageRole[]);
  const results: ApplyMetadataResult[] = [];

  for (const role of targetRoles) {
    const member = bundle.members[role];
    const changeName = member?.name ?? slugForRole(bundle.groupId, role);
    const changeDir = path.join(projectRoot, 'openspec', 'changes', changeName);
    try {
      await fs.access(changeDir);
    } catch {
      continue;
    }
    results.push(
      await applyPackageMetadata(projectRoot, changeName, {
        groupId: bundle.groupId,
        profile: bundle.profile,
      })
    );
  }

  return results;
}

/** Initial metadata fields when creating a new package (for skills / CLI). */
export function buildInitialBundleFields(
  role: PackageRole,
  groupId: string,
  profile: AikoChangeTypeValue
): { group: string; references: AikoReferenceValue[] } {
  return {
    group: groupId,
    references: getExpectedReferences(role, groupId, profile),
  };
}

function mergeReferenceTemplates(
  custom: unknown
): Record<AikoChangeTypeValue, BundleReferenceTemplate> {
  if (!custom || typeof custom !== 'object') {
    return DEFAULT_REFERENCE_TEMPLATES;
  }
  return {
    ...DEFAULT_REFERENCE_TEMPLATES,
    ...(custom as Record<AikoChangeTypeValue, BundleReferenceTemplate>),
  };
}

/** Sync load reference templates (validator / CLI). */
export function loadReferenceTemplatesSync(
  projectRoot: string
): Record<AikoChangeTypeValue, BundleReferenceTemplate> {
  const configPath = path.join(projectRoot, 'openspec', 'config.yaml');
  const configPathYml = path.join(projectRoot, 'openspec', 'config.yml');
  const cfgFile = fsSync.existsSync(configPath)
    ? configPath
    : fsSync.existsSync(configPathYml)
      ? configPathYml
      : null;
  if (!cfgFile) {
    return DEFAULT_REFERENCE_TEMPLATES;
  }
  try {
    const raw = parseYaml(fsSync.readFileSync(cfgFile, 'utf-8')) as any;
    return mergeReferenceTemplates(raw?.aiko?.bundle?.referenceTemplates);
  } catch {
    return DEFAULT_REFERENCE_TEMPLATES;
  }
}

export async function readBundleConfig(
  projectRoot: string
): Promise<{ templates: Record<AikoChangeTypeValue, BundleReferenceTemplate> }> {
  return { templates: loadReferenceTemplatesSync(projectRoot) };
}
