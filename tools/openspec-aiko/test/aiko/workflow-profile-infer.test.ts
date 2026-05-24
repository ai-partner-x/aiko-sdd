/**
 * workflowProfile 推导单元测试。
 */
import { describe, it, expect } from 'vitest';

import {
  inferWorkflowProfile,
  buildWorkflowMetadataFields,
} from '../../src/aiko/workflow-profile-infer.js';

describe('inferWorkflowProfile', () => {
  it('maps s tier dev to new-feature-s', () => {
    expect(inferWorkflowProfile('spec-driven', 's')).toBe('new-feature-s');
  });

  it('maps xs tier dev to defect-xs', () => {
    expect(inferWorkflowProfile('spec-driven', 'xs')).toBe('defect-xs');
  });

  it('maps tech arch to refactor-tech', () => {
    expect(inferWorkflowProfile('arch-driven', 'tech')).toBe('refactor-tech');
  });

  it('maps m/l to strategy-l', () => {
    expect(inferWorkflowProfile('spec-driven', 'm')).toBe('strategy-l');
    expect(inferWorkflowProfile('pd-driven', 'l')).toBe('strategy-l');
  });
});

describe('buildWorkflowMetadataFields', () => {
  it('returns empty when workflow config disabled', () => {
    expect(
      buildWorkflowMetadataFields('/nonexistent/project/root', 'spec-driven', 's')
    ).toEqual({});
  });
});
