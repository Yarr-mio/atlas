import { FlowStepDesign } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { designPatchFits } from '@/editors/canvas/lib/design-patch';

const schema = FlowStepDesign.partial();

describe('designPatchFits', () => {
  it('null 칸은 거르고 나머지만 검사한다', () => {
    expect(designPatchFits(schema, { strokeWidth: null })).toBe(true);
    expect(designPatchFits(schema, {})).toBe(true);
    expect(designPatchFits(schema, { strokeWidth: 0 })).toBe(true);
  });

  it('맞지 않는 값이 있으면 false', () => {
    expect(designPatchFits(schema, { strokeWidth: -1 })).toBe(false);
    expect(designPatchFits(schema, { strokeWidth: Number.NaN })).toBe(false);
  });
});
