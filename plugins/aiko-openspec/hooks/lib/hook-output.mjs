/**
 * 跨平台 hook JSON 输出（Claude / Cursor / Copilot）。
 */

import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

export function escapeForJsonString(s) {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t');
}

/**
 * @param {'SessionStart' | 'PostToolUse' | 'Stop'} hookEventName
 * @param {string} message
 */
export function emitHookContext(hookEventName, message) {
  const escaped = escapeForJsonString(message);

  if (process.env.CURSOR_PLUGIN_ROOT) {
    process.stdout.write(`{\n  "additional_context": "${escaped}"\n}\n`);
    return;
  }

  if (process.env.CLAUDE_PLUGIN_ROOT && !process.env.COPILOT_CLI) {
    process.stdout.write(
      `{\n  "hookSpecificOutput": {\n    "hookEventName": "${hookEventName}",\n    "additionalContext": "${escaped}"\n  }\n}\n`
    );
    return;
  }

  process.stdout.write(`{\n  "additionalContext": "${escaped}"\n}\n`);
}

export function readStdin() {
  return new Promise((resolve) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => {
      data += chunk;
    });
    process.stdin.on('end', () => resolve(data));
  });
}

export function pluginRootFromImportMeta(importMetaUrl) {
  return path.dirname(path.dirname(fileURLToPath(importMetaUrl)));
}
