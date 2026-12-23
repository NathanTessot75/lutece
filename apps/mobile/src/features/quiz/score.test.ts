import { quizPoints, readableOf, scoreTitle, shuffledAnswers } from './score';

const QUESTION = { question: 'Qui ?', answer: 'Le roi', wrong: ['La reine', 'Personne'] };

describe('quizPoints', () => {
  it('counts each right answer, and more for all of them', () => {
    expect([0, 1, 2, 3].map((right) => quizPoints(right, 3))).toEqual([0, 5, 10, 20]);
    expect(quizPoints(0, 0)).toBe(0);
  });
});

describe('readableOf', () => {
  const asked = { title: 'Le roi caché', text: 'Il se cache.', question: QUESTION };
  const free = { title: 'Un bateau', text: 'Il attend le Nil.', question: null };

  it('keeps what the quiz asks about for after the quiz', () => {
    expect(readableOf([asked, free], false)).toEqual([free]);
    expect(readableOf([asked, free], true)).toEqual([asked, free]);
  });
});

describe('shuffledAnswers', () => {
  it('keeps every answer, always in the same order', () => {
    const answers = shuffledAnswers(QUESTION);
    expect([...answers].sort()).toEqual(['La reine', 'Le roi', 'Personne']);
    expect(shuffledAnswers(QUESTION)).toEqual(answers);
  });

  it('does not always put the right answer at the same place', () => {
    const places = Array.from({ length: 30 }, (_, index) =>
      shuffledAnswers({ ...QUESTION, question: `Question ${index} ?` }).indexOf('Le roi'),
    );
    expect(new Set(places).size).toBe(3);
  });
});

describe('scoreTitle', () => {
  it('praises a perfect score', () => {
    expect(scoreTitle(3, 3)).toBe('Sans faute !');
    expect(scoreTitle(1, 3)).toBe('1 sur 3');
  });
});
