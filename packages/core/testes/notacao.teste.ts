import { expect, test } from 'vitest';
import { paraPortugues } from '../src/index.ts';

test.each([
  ['Nf3', 'Cf3'],
  ['Kxe2', 'Rxe2'],
  ['Rad1', 'Tad1'],
  ['Qh5+', 'Dh5+'],
  ['Bxb4', 'Bxb4'],
  ['bxa8=N#', 'bxa8=C#'],
  ['O-O-O', 'O-O-O'],
])('%s vira %s', (internacional, portugues) => {
  expect(paraPortugues(internacional)).toBe(portugues);
});
