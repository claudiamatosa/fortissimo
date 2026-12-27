import { renderHook } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { useProjectStore } from './projectStore';

test('explains a missing provider', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => renderHook(() => useProjectStore())).toThrow('useProjectStore needs a ProjectProvider');
  vi.restoreAllMocks();
});
