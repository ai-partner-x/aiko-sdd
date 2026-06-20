import { spawnSync } from 'node:child_process';

/**
 * @param {string} cmd
 * @param {string[]} args
 * @param {import('node:child_process').SpawnSyncOptionsWithStringEncoding} [opts]
 */
export function run(cmd, args, opts = {}) {
  return spawnSync(cmd, args, {
    encoding: 'utf8',
    shell: false,
    ...opts,
  });
}

export function runShell(command, opts = {}) {
  return spawnSync(command, {
    encoding: 'utf8',
    shell: true,
    ...opts,
  });
}

/** @param {string} cwd @param {string} script */
export function npmRun(cwd, script) {
  return runShell(`npm run ${script} -s`, { cwd });
}

/**
 * @param {import('node:child_process').SpawnSyncReturns<string>} result
 */
export function ok(result) {
  return (result.status ?? 1) === 0;
}
