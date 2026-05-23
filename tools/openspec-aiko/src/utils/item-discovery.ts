import { promises as fs } from 'fs';
import path from 'path';

import {
  resolveCapabilitySpecFile,
  resolveNamedArtifactFile,
} from '../aiko/artifact-sources.js';

async function changeDirIsDiscoverable(changeDir: string): Promise<boolean> {
  if (resolveNamedArtifactFile(changeDir, 'proposal')) return true;
  try {
    await fs.access(path.join(changeDir, '.openspec.yaml'));
    return true;
  } catch {
    return false;
  }
}

export async function getActiveChangeIds(root: string = process.cwd()): Promise<string[]> {
  const changesPath = path.join(root, 'openspec', 'changes');
  try {
    const entries = await fs.readdir(changesPath, { withFileTypes: true });
    const result: string[] = [];
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith('.') || entry.name === 'archive') continue;
      const changeDir = path.join(changesPath, entry.name);
      if (await changeDirIsDiscoverable(changeDir)) {
        result.push(entry.name);
      }
    }
    return result.sort();
  } catch {
    return [];
  }
}

export async function getSpecIds(root: string = process.cwd()): Promise<string[]> {
  const specsPath = path.join(root, 'openspec', 'specs');
  const result: string[] = [];
  try {
    const entries = await fs.readdir(specsPath, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
      const specDir = path.join(specsPath, entry.name);
      if (resolveCapabilitySpecFile(specDir)) {
        result.push(entry.name);
      }
    }
  } catch {
    // ignore
  }
  return result.sort();
}

export async function getArchivedChangeIds(root: string = process.cwd()): Promise<string[]> {
  const archivePath = path.join(root, 'openspec', 'changes', 'archive');
  try {
    const entries = await fs.readdir(archivePath, { withFileTypes: true });
    const result: string[] = [];
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
      const changeDir = path.join(archivePath, entry.name);
      if (await changeDirIsDiscoverable(changeDir)) {
        result.push(entry.name);
      }
    }
    return result.sort();
  } catch {
    return [];
  }
}
