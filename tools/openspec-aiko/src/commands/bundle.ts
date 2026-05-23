/**
 * Feature bundle CLI: resolve sibling packages + apply group/references metadata.
 */

import chalk from 'chalk';

import {
  applyBundleMetadata,
  applyPackageMetadata,
  resolveBundle,
  type PackageRole,
} from '../aiko/feature-bundle.js';

export interface BundleResolveOptions {
  json?: boolean;
}

export interface BundleApplyOptions {
  json?: boolean;
  role?: PackageRole;
}

export async function bundleResolveCommand(
  anchor: string,
  options: BundleResolveOptions = {}
): Promise<void> {
  const projectRoot = process.cwd();
  const bundle = await resolveBundle(projectRoot, anchor);

  if (options.json) {
    console.log(JSON.stringify(bundle, null, 2));
    return;
  }

  console.log(chalk.bold(`\nFeature bundle: ${bundle.groupId}`));
  console.log(`Profile: ${bundle.profile}`);
  console.log(`Slugs: pd=${bundle.slugs.pd}, arch=${bundle.slugs.arch}, dev=${bundle.slugs.dev}, test=${bundle.slugs.test}`);

  console.log(chalk.bold('\nMembers:'));
  for (const role of ['pd', 'arch', 'dev', 'test'] as PackageRole[]) {
    const member = bundle.members[role];
    if (member) {
      console.log(`  ${role}: ${member.name} (${member.schema}, ${member.changeType ?? '?'})`);
    } else {
      console.log(`  ${role}: ${chalk.dim('(missing)')}`);
    }
  }

  if (bundle.missingRoles.length > 0) {
    console.log(chalk.yellow(`\nMissing roles for profile ${bundle.profile}: ${bundle.missingRoles.join(', ')}`));
  }
}

export async function bundleApplyMetadataCommand(
  anchor: string,
  options: BundleApplyOptions = {}
): Promise<void> {
  const projectRoot = process.cwd();
  const roles = options.role ? [options.role] : undefined;
  const results = await applyBundleMetadata(projectRoot, anchor, roles);

  if (results.length === 0) {
    throw new Error(`No change directories found for bundle anchor "${anchor}"`);
  }

  if (options.json) {
    console.log(JSON.stringify(results, null, 2));
    return;
  }

  console.log(chalk.bold('\nApplied bundle metadata:'));
  for (const r of results) {
    const refs =
      r.references.length === 0
        ? '(none)'
        : r.references.map((ref) => `${ref.type}:${ref.change}`).join(', ');
    console.log(`  ${r.change} [${r.role}] group=${r.group} references=${refs}`);
  }
}

export async function bundleApplyPackageCommand(
  changeName: string,
  options: BundleApplyOptions = {}
): Promise<void> {
  const projectRoot = process.cwd();
  const result = await applyPackageMetadata(projectRoot, changeName);

  if (options.json) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  const refs =
    result.references.length === 0
      ? '(none)'
      : result.references.map((ref) => `${ref.type}:${ref.change}`).join(', ');
  console.log(
    chalk.green(
      `Updated openspec/changes/${result.change}: group=${result.group}, role=${result.role}, references=${refs}`
    )
  );
}

export function registerBundleCommand(program: import('commander').Command): void {
  const bundleCmd = program.command('bundle').description('[Aiko] Feature bundle group/references SSoT');

  bundleCmd
    .command('resolve <anchor>')
    .description('Resolve sibling packages from PD slug, group id, or any member slug')
    .option('--json', 'Output as JSON')
    .action(async (anchor: string, options: BundleResolveOptions) => {
      await bundleResolveCommand(anchor, options);
    });

  bundleCmd
    .command('apply-metadata <anchor>')
    .description('Write group + references to all existing bundle members (or one --role)')
    .option('--role <role>', 'Only apply to pd | arch | dev | test')
    .option('--json', 'Output as JSON')
    .action(async (anchor: string, options: BundleApplyOptions) => {
      await bundleApplyMetadataCommand(anchor, options);
    });

  bundleCmd
    .command('apply-package <change>')
    .description('Write group + references to a single change directory')
    .option('--json', 'Output as JSON')
    .action(async (changeName: string, options: BundleApplyOptions) => {
      await bundleApplyPackageCommand(changeName, options);
    });
}
