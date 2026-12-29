import { MOST_ZOOM, pinched } from './zoom';

/** How much closer the camera shows things, on an iPhone. */
function factor(zoom: number): number {
  return 124 ** zoom;
}

describe('pinched', () => {
  it('follows the fingers', () => {
    expect(factor(pinched(0, 2))).toBeCloseTo(2, 5);
    expect(factor(pinched(pinched(0, 1.5), 1.2))).toBeCloseTo(1.8, 5);
    expect(pinched(pinched(0, 2), 0.5)).toBeCloseTo(0, 5);
  });

  it('stays between the whole view and three times closer', () => {
    expect(pinched(0, 0.4)).toBe(0);
    expect(pinched(0, 10)).toBe(MOST_ZOOM);
    expect(factor(MOST_ZOOM)).toBeCloseTo(3, 5);
  });

  it('leaves the zoom alone when the fingers say nothing', () => {
    expect(pinched(0.1, 0)).toBe(0.1);
    expect(pinched(0.1, NaN)).toBe(0.1);
  });
});
