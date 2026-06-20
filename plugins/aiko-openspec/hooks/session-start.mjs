#!/usr/bin/env node
/** SessionStart: 注入 using-aiko-openspec meta skill */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { emitHookContext, pluginRootFromImportMeta } from './lib/hook-output.mjs';

const pluginRoot = pluginRootFromImportMeta(import.meta.url);
const skillPath = path.join(pluginRoot, 'skills/using-aiko-openspec/SKILL.md');

let usingContent;
try {
  usingContent = fs.readFileSync(skillPath, 'utf8');
} catch {
  usingContent = 'Error reading using-aiko-openspec skill';
}

const sessionContext = `<EXTREMELY_IMPORTANT>\nYou have aiko-openspec.\n\n${usingContent}\n</EXTREMELY_IMPORTANT>`;
emitHookContext('SessionStart', sessionContext);
