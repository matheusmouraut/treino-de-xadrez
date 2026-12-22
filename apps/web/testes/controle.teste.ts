import type { Fim, Partida } from '@xadrez/core';
import { lancesLegais } from '@xadrez/core';
import type { Motores } from '@xadrez/motores';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Registro } from '../src/dados/banco.ts';
import { ControleDaPartida, novoRegistro } from '../src/jogo/controle.ts';

/** Bot que joga sempre o primeiro lance legal, ou os lances de uma lista. */
function preparar(
  dados: Partial<Registro> = {},
  opcoes: { roteiro?: string[]; esperado?: number; falhar?: () => boolean } = {},
) {
  const roteiro = [...(opcoes.roteiro ?? [])];
  const motores: Motores = {
    maia: () =>
      opcoes.falhar?.()
        ? Promise.reject(new Error('sem rede'))
        : Promise.resolve({
            prever: (partida: Partida) => {
              const uci = roteiro.shift() ?? (lancesLegais(partida.posicao)[0] as string);
              return Promise.resolve({ lances: [{ uci, p: 1 }], esperado: opcoes.esperado ?? 0.5 });
            },
          }),
    stockfish: () => Promise.reject(new Error('não usado')),
  };
  const salvos: Registro[] = [];
  const fins: Fim[] = [];
  const registro = {
    ...novoRegistro({
      personagem: 'nenhum',
      rating: 1200,
      cor: 'white',
      ritmo: null,
      modo: 'livre',
    }),
    ...dados,
  };
  const controle = new ControleDaPartida(registro, {
    motores,
    salvar: async (r) => salvos.push(r),
    terminar: async (_r, fim) => fins.push(fim),
    apagar: async () => {},
    acaso: () => 0.5,
  });
  return { controle, salvos, fins };
}

const passar = (ms = 15_000) => vi.advanceTimersByTimeAsync(ms);
const jogados = (c: ControleDaPartida) => c.estado().partida.lances.map((l) => l.uci);

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('controle da partida', () => {
  test('alterna a vez, grava e recusa lance fora de hora', async () => {
    const { controle, salvos } = preparar({}, { roteiro: ['e7e5'] });
    expect(controle.jogar('e2e4')).toBe(false);
    await controle.comecar();
    expect(controle.jogar('e2e5')).toBe(false);
    expect(controle.jogar('e2e4')).toBe(true);
    expect(controle.estado().situacao).toBe('pensando');
    expect(controle.jogar('d2d4')).toBe(false);
    await passar();
    expect(jogados(controle)).toEqual(['e2e4', 'e7e5']);
    expect(controle.estado().situacao).toBe('sua-vez');
    expect(salvos.at(-1)?.lances).toEqual(['e2e4', 'e7e5']);
    expect(salvos.at(-1)?.gastos).toHaveLength(2);
  });

  test('de pretas, o bot começa', async () => {
    const { controle } = preparar({ cor: 'black' }, { roteiro: ['e2e4'] });
    await controle.comecar();
    await passar();
    expect(jogados(controle)).toEqual(['e2e4']);
  });

  test('voltar enquanto o bot pensa descarta a resposta atrasada', async () => {
    const { controle } = preparar({}, { roteiro: ['e7e5'] });
    await controle.comecar();
    controle.jogar('e2e4');
    controle.voltar();
    await passar();
    expect(jogados(controle)).toEqual([]);
    expect(controle.estado().situacao).toBe('sua-vez');
    expect(controle.registro.voltados).toBe(1);
  });

  test('na partida séria não dá para voltar', async () => {
    const { controle } = preparar({ modo: 'seria' });
    await controle.comecar();
    controle.jogar('e2e4');
    await passar();
    expect(controle.podeVoltar).toBe(false);
    controle.voltar();
    expect(jogados(controle)).toHaveLength(2);
  });

  test('perde no tempo uma vez só', async () => {
    const { controle, fins } = preparar({ ritmo: { base: 60_000, acrescimo: 0 }, modo: 'seria' });
    await controle.comecar();
    await passar(59_000);
    expect(controle.estado().fim).toBeNull();
    await passar(2000);
    expect(controle.estado().fim).toEqual({ resultado: '0-1', motivo: 'tempo' });
    controle.desistir();
    expect(fins).toHaveLength(1);
  });

  test('retomar usa o tempo gravado, e o tempo fora da partida não conta', async () => {
    const primeira = preparar({ ritmo: { base: 60_000, acrescimo: 0 } }, { roteiro: ['e7e5'] });
    await primeira.controle.comecar();
    await passar(10_000);
    primeira.controle.jogar('e2e4');
    await passar(5000);
    primeira.controle.suspender();
    await passar(600_000);
    const gravado = primeira.salvos.at(-1) as Registro;
    const { controle } = preparar(gravado);
    await controle.comecar();
    expect(controle.estado().fim).toBeNull();
    expect(controle.estado().relogio?.restante.white).toBeLessThanOrEqual(50_000);
    expect(controle.estado().relogio?.restante.white).toBeGreaterThan(40_000);
  });

  test('falha do motor para o relógio e deixa tentar de novo', async () => {
    let caiu = true;
    const { controle } = preparar(
      { ritmo: { base: 60_000, acrescimo: 0 } },
      { falhar: () => caiu },
    );
    await controle.comecar();
    expect(controle.estado().situacao).toBe('falha');
    await passar(120_000);
    expect(controle.estado().fim).toBeNull();
    caiu = false;
    await controle.comecar();
    expect(controle.estado().situacao).toBe('sua-vez');
  });

  test('mate termina a partida', async () => {
    const { controle, fins } = preparar({}, { roteiro: ['e7e5', 'd8h4'] });
    await controle.comecar();
    controle.jogar('f2f3');
    await passar();
    controle.jogar('g2g4');
    await passar();
    expect(fins).toEqual([{ resultado: '0-1', motivo: 'mate' }]);
    expect(controle.estado().situacao).toBe('fim');
  });

  test('empate cedo é recusado, e cancelar só vale antes do segundo lance', async () => {
    const { controle } = preparar({}, { esperado: 0.1 });
    await controle.comecar();
    expect(controle.podeCancelar).toBe(true);
    controle.jogar('e2e4');
    await passar();
    expect(controle.podeCancelar).toBe(false);
    controle.oferecerEmpate();
    expect(controle.estado().recado).toBe('empate-recusado');
  });
});
