import { BLOCKED_ALONE, BLOCKED_INSIDE } from './blockedWords';
import { isInsulting } from './insults';
import { randomPseudonym } from './pseudonym';

// The app knows nothing of Node, which runs its tests.
const { readFileSync, readdirSync } = jest.requireActual<{
  readFileSync: (path: string, encoding: 'utf8') => string;
  readdirSync: (path: string) => string[];
}>('fs');
// From apps/mobile, where Jest runs.
const MIGRATIONS = '../../supabase/migrations';

describe('isInsulting', () => {
  // The same names as supabase/tests/database/moderation.test.sql.
  it.each(['Con', 'con75', 'S4lope', 'Énculé', 'Connnnard', 'p.u.t.e', 'Jean-Con'])(
    'refuses « %s »',
    (name) => expect(isInsulting(name)).toBe(true),
  );

  it.each(['Nathan', 'Falcon', 'Dominique', 'Flâneur 8173', 'Montenegro', '日本', '2026'])(
    'accepts « %s »',
    (name) => expect(isInsulting(name)).toBe(false),
  );

  it('accepts every pseudonym the app proposes', () => {
    for (let word = 0; word < 5; word++) {
      for (let number = 0; number < 9990; number++) {
        const draws = [(word + 0.5) / 5, (number + 0.5) / 9990];
        expect(isInsulting(randomPseudonym(() => draws.shift() ?? 0))).toBe(false);
      }
    }
  });
});

describe('the words refused', () => {
  it('are those of the server', () => {
    const migration = readdirSync(MIGRATIONS).find((name) =>
      name.endsWith('_moderate_pseudonyms.sql'),
    );
    const sql = readFileSync(`${MIGRATIONS}/${migration}`, 'utf8');
    const listed = (inside: boolean) =>
      [...sql.matchAll(/\('([^']+)', (true|false)\)/g)]
        .filter(([, , flag]) => flag === String(inside))
        .map(([, word]) => word);
    expect(BLOCKED_INSIDE).toEqual(listed(true));
    expect(BLOCKED_ALONE).toEqual(listed(false));
  });
});
