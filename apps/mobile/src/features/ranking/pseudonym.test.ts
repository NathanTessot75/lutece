import { DRAWN_PLACES } from '@/features/monuments/drawings';

import { pictureOf, randomAvatar, randomPseudonym } from './pseudonym';

describe('randomPseudonym', () => {
  it('draws a word and a number the server takes', () => {
    expect(randomPseudonym(() => 0)).toBe('Flâneur 10');
    expect(randomPseudonym(() => 0.999999)).toBe('Vadrouilleur 9999');
    // From 3 to 20 characters, as the server wants (send.ts).
    for (const random of [0, 0.3, 0.5, 0.999999]) {
      expect(randomPseudonym(() => random).length).toBeGreaterThanOrEqual(3);
      expect(randomPseudonym(() => random).length).toBeLessThanOrEqual(20);
    }
  });
});

describe('pictures', () => {
  it('draws the drawing of a place', () => {
    expect(DRAWN_PLACES).toContain(randomAvatar(() => 0.5));
  });

  it('gives a player without a picture always the same one', () => {
    expect(pictureOf('Béa')).toBe(pictureOf('Béa'));
    expect(DRAWN_PLACES).toContain(pictureOf('Béa'));
  });
});
