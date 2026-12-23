import { expect, test } from 'vitest';
import { dataLocal, exercicioDoDia, ultimasDatas } from '../src/index.ts';

test('exercício do dia: segunda fácil, domingo difícil, e sem repetir', () => {
  expect(exercicioDoDia('2026-12-21')?.faixa).toBe(800);
  expect(exercicioDoDia('2026-12-27')?.faixa).toBe(2000);
  const vistos = new Set<string>();
  const quantos = 5 * 366;
  for (const d of ultimasDatas(new Date(2030, 0, 1, 12).getTime(), quantos)) {
    const e = exercicioDoDia(d);
    vistos.add(`${e?.faixa}-${e?.indice(2083)}`);
  }
  expect(vistos.size).toBe(quantos);
});

test('data inválida não escolhe nada', () => {
  for (const d of ['', 'ontem', '2026-02-30', '2026-13-01', '2026-1-1']) {
    expect(exercicioDoDia(d)).toBeNull();
  }
});

test('datas passam pela virada do mês', () => {
  const agora = new Date(2027, 0, 1, 0, 5).getTime();
  expect(dataLocal(agora)).toBe('2027-01-01');
  expect(ultimasDatas(agora, 3)).toEqual(['2027-01-01', '2026-12-31', '2026-12-30']);
});
