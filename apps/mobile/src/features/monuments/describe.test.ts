import type { MonumentSummary } from '@/db/monuments';

import { describeMonument } from './describe';

const COUPOLE: MonumentSummary = {
  id: 'coupole',
  title: 'La Coupole',
  arrondissement: 14,
  category: 'restaurant',
  century: 20,
  readiness: 'ready',
  rarityTier: null,
};

describe('describeMonument', () => {
  it('starts with a capital', () => {
    expect(describeMonument(COUPOLE)).toBe('Restaurant · XXe siècle');
  });

  it('starts with a capital when only the century is known', () => {
    expect(describeMonument({ ...COUPOLE, category: null })).toBe('XXe siècle');
  });

  it('says when a place can only be looked at', () => {
    expect(describeMonument({ ...COUPOLE, readiness: 'not_ready' })).toBe(
      'Restaurant · XXe siècle · consultation seule',
    );
  });
});
