/**
 * workflow-sections + scoped pipeline-state 单元测试。
 */
import { describe, it, expect } from 'vitest';

import {
  activeTaskSectionsForProfile,
  pipelineNodesForProfile,
} from '../../src/aiko/workflow-sections.js';
import {
  assertAdvanceAllowed,
  minNodeWhenSectionComplete,
  nextPipelineNode,
} from '../../src/aiko/pipeline-state.js';

describe('workflow-sections', () => {
  it('full profile uses all task sections', () => {
    expect(
      activeTaskSectionsForProfile({
        sections: ['impl', 'tdd', 'e2e-gen', 'e2e-run', 'evidence'],
      })
    ).toEqual([1, 2, 3, 4, 5]);
  });

  it('xs profile only impl+tdd', () => {
    expect(activeTaskSectionsForProfile({ sections: ['impl', 'tdd'] })).toEqual([1, 2]);
  });

  it('xs pipeline skips e2e nodes', () => {
    expect(pipelineNodesForProfile({ sections: ['impl', 'tdd'] })).toEqual([
      'dor',
      'impl',
      'tdd',
      'ready',
    ]);
  });
});

describe('scoped pipeline-state', () => {
  const xsSections = [1, 2];

  it('§2 complete → ready for xs (not e2e_gen)', () => {
    expect(minNodeWhenSectionComplete(2, xsSections)).toBe('ready');
  });

  it('tdd → ready allowed for xs path', () => {
    expect(assertAdvanceAllowed('tdd', 'ready', xsSections)).toBeNull();
    expect(nextPipelineNode('tdd', xsSections)).toBe('ready');
  });

  it('tdd → e2e_gen rejected for xs path', () => {
    expect(assertAdvanceAllowed('tdd', 'e2e_gen', xsSections)).toContain('e2e_gen');
  });
});
