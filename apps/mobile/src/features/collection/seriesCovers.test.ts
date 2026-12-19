import { chooseCovers } from './seriesCovers';

function candidate(slug: string, id: string) {
  return { slug, id };
}

describe('chooseCovers', () => {
  const candidates = [
    candidate('gares', 'orsay'),
    candidate('gares', 'nord'),
    candidate('ponts', 'pont-neuf'),
    candidate('ponts', 'pont-marie'),
  ];
  const drawn = () => true;

  it('takes the best-known place of each series', () => {
    expect(chooseCovers(candidates, {}, drawn)).toEqual(
      new Map([
        ['gares', 'orsay'],
        ['ponts', 'pont-neuf'],
      ]),
    );
  });

  it('takes the place chosen for a series, wherever it comes', () => {
    const covers = chooseCovers(candidates, { gares: 'nord', ponts: 'pont-neuf' }, drawn);
    expect(covers.get('gares')).toBe('nord');
    expect(covers.get('ponts')).toBe('pont-neuf');
  });

  it('falls back on the best known when the chosen place is not in the series', () => {
    expect(chooseCovers(candidates, { gares: 'est' }, drawn).get('gares')).toBe('orsay');
  });

  it('passes over the places without a drawing', () => {
    const covers = chooseCovers(candidates, { ponts: 'pont-neuf' }, (id) => id !== 'pont-neuf');
    expect(covers.get('ponts')).toBe('pont-marie');
    expect(covers.get('gares')).toBe('orsay');
  });

  it('has nothing for a series with no drawing', () => {
    expect(chooseCovers(candidates, {}, (id) => id.startsWith('pont')).has('gares')).toBe(false);
  });
});
