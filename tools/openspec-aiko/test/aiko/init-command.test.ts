import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { AikoInitCommand } from '../../src/aiko/init-command.js';

describe('AikoInitCommand', () => {
  const tmpDirs: string[] = [];

  afterEach(() => {
    for (const dir of tmpDirs) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
    tmpDirs.length = 0;
  });

  it('slim init: templates + dirs only, no platform copy in project', async () => {
    const target = fs.mkdtempSync(path.join(os.tmpdir(), 'aiko-init-slim-'));
    tmpDirs.push(target);

    await new AikoInitCommand({ skipOpenspecInit: true }).execute(target);

    expect(fs.existsSync(path.join(target, 'openspec/config.yaml'))).toBe(true);
    expect(fs.existsSync(path.join(target, 'openspec/changes'))).toBe(true);
    expect(fs.existsSync(path.join(target, 'openspec/changes/archive'))).toBe(true);
    expect(fs.existsSync(path.join(target, 'openspec/specs'))).toBe(true);
    expect(fs.existsSync(path.join(target, 'examples'))).toBe(true);
    expect(fs.existsSync(path.join(target, 'scripts/ci/demo-e2e.template.sh'))).toBe(true);
    expect(fs.existsSync(path.join(target, 'AGENTS.md'))).toBe(true);

    expect(fs.existsSync(path.join(target, 'openspec/schemas'))).toBe(false);
    expect(fs.existsSync(path.join(target, 'openspec/workflow-vocabulary.yaml'))).toBe(false);
    expect(fs.existsSync(path.join(target, 'scripts/pipeline/pipeline.mjs'))).toBe(false);
    expect(fs.existsSync(path.join(target, 'scripts/lib'))).toBe(false);

    const config = fs.readFileSync(path.join(target, 'openspec/config.yaml'), 'utf8');
    expect(config).toContain('aiko:');
    expect(config).toContain('enabled: true');
  });

  it('copyPlatform: copies schemas, vocabulary, and runtime scripts', async () => {
    const target = fs.mkdtempSync(path.join(os.tmpdir(), 'aiko-init-fat-'));
    tmpDirs.push(target);

    await new AikoInitCommand({ skipOpenspecInit: true, copyPlatform: true }).execute(target);

    for (const lane of ['pd-driven', 'arch-driven', 'spec-driven', 'test-driven']) {
      expect(fs.existsSync(path.join(target, 'openspec/schemas', lane, 'schema.yaml'))).toBe(
        true
      );
    }
    expect(fs.existsSync(path.join(target, 'openspec/workflow-vocabulary.yaml'))).toBe(true);
    expect(fs.existsSync(path.join(target, 'scripts/pipeline/pipeline.mjs'))).toBe(true);
  });

  it('force slim re-init removes legacy platform copy', async () => {
    const target = fs.mkdtempSync(path.join(os.tmpdir(), 'aiko-init-force-'));
    tmpDirs.push(target);

    await new AikoInitCommand({ skipOpenspecInit: true, copyPlatform: true }).execute(target);
    expect(fs.existsSync(path.join(target, 'openspec/schemas/pd-driven/schema.yaml'))).toBe(true);

    await new AikoInitCommand({ skipOpenspecInit: true, force: true }).execute(target);
    expect(fs.existsSync(path.join(target, 'openspec/schemas'))).toBe(false);
    expect(fs.existsSync(path.join(target, 'scripts/pipeline'))).toBe(false);
    expect(fs.existsSync(path.join(target, 'openspec/config.yaml'))).toBe(true);
  });
});
