import { atender, criarSala, PedidoRecusado, type Pedido, type Sala } from '@xadrez/core';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { type ApoioDaSala, ControleDaSala } from '../src/pessoas/controle.ts';

/** Servidor de mentira com as regras de verdade. Pode cair, perder a resposta ou estar adiantado. */
function mundo(adiantado = 0) {
  const agora = () => Date.now() + adiantado;
  let sala = criarSala({
    id: 's',
    ritmo: { base: 60_000, acrescimo: 0 },
    cor: 'white',
    quem: 'a',
    nome: 'Ana',
  });
  sala = atender(sala, 'b', { tipo: 'entrar', nome: 'Bia' }, agora());
  const rede = { modo: 'boa' as 'boa' | 'caida' | 'perde-resposta' };
  const avisar = new Set<(s: Sala) => void>();
  const vista = () => ({ sala, atraso: adiantado });
  const servir = (quem: string, pedido: Pedido) => {
    sala = atender(sala, quem, pedido, agora());
    avisar.forEach((f) => f(sala));
  };
  const apoio: ApoioDaSala = {
    mandar: (_, pedido) => {
      if (rede.modo === 'caida') return Promise.reject(new Error('rede'));
      try {
        servir('a', pedido);
      } catch (e) {
        return Promise.reject(e as Error);
      }
      return rede.modo === 'boa' ? Promise.resolve(vista()) : Promise.reject(new Error('rede'));
    },
    ver: () => (rede.modo === 'boa' ? Promise.resolve(vista()) : Promise.reject(new Error('rede'))),
    acompanhar: (_, aoMudar, aoLigar) => {
      const f = (s: Sala) => rede.modo === 'boa' && aoMudar(s);
      avisar.add(f);
      aoLigar(true);
      return () => avisar.delete(f);
    },
    definitiva: (e) => (e instanceof PedidoRecusado ? e.message : null),
  };
  const controle = new ControleDaSala(vista(), 'a', apoio);
  controle.comecar();
  return { controle, rede, rival: (p: Pedido) => servir('b', p), noServidor: () => sala };
}

describe('partida contra uma pessoa', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  test('o lance aparece na hora e o do rival chega por aviso', async () => {
    const { controle, rival } = mundo();
    expect(controle.jogar('e2e4')).toBe(true);
    expect(controle.estado().partida.lances).toHaveLength(1);
    // Não dá para jogar duas vezes seguidas.
    expect(controle.jogar('d2d4')).toBe(false);
    await vi.advanceTimersByTimeAsync(0);
    rival({ tipo: 'jogar', uci: 'e7e5', em: 1 });
    expect(controle.estado().partida.lances.map((l) => l.uci)).toEqual(['e2e4', 'e7e5']);
    expect(controle.estado().relogio.correndo?.cor).toBe('white');
    controle.suspender();
  });

  test('sem rede, o lance fica na tela e vai quando ela volta', async () => {
    const { controle, rede, noServidor } = mundo();
    rede.modo = 'caida';
    controle.jogar('e2e4');
    await vi.advanceTimersByTimeAsync(5000);
    expect(controle.estado().partida.lances).toHaveLength(1);
    expect(controle.estado().recado).toContain('Sem ligação');
    expect(noServidor().lances).toEqual([]);
    rede.modo = 'boa';
    await vi.advanceTimersByTimeAsync(2000);
    expect(noServidor().lances).toEqual(['e2e4']);
    expect(controle.estado().recado).toBe('');
    controle.suspender();
  });

  test('resposta perdida não joga o lance duas vezes', async () => {
    const { controle, rede, noServidor } = mundo();
    rede.modo = 'perde-resposta';
    controle.jogar('e2e4');
    await vi.advanceTimersByTimeAsync(4000);
    rede.modo = 'boa';
    await vi.advanceTimersByTimeAsync(2000);
    expect(noServidor().lances).toEqual(['e2e4']);
    expect(controle.estado().sala.lances).toEqual(['e2e4']);
    controle.suspender();
  });

  test('aviso perdido aparece na conferência seguinte', async () => {
    const { controle, rede, rival } = mundo();
    controle.jogar('e2e4');
    await vi.advanceTimersByTimeAsync(0);
    rede.modo = 'caida';
    rival({ tipo: 'jogar', uci: 'e7e5', em: 1 });
    expect(controle.estado().partida.lances).toHaveLength(1);
    rede.modo = 'boa';
    await vi.advanceTimersByTimeAsync(16_000);
    expect(controle.estado().partida.lances).toHaveLength(2);
    controle.suspender();
  });

  test('o tempo acaba pelo relógio do servidor, mesmo com o do aparelho atrasado', async () => {
    const { controle, rival } = mundo(3_600_000);
    controle.jogar('e2e4');
    await vi.advanceTimersByTimeAsync(0);
    rival({ tipo: 'jogar', uci: 'e7e5', em: 1 });
    // O começo do lance é passado para a hora deste aparelho.
    expect(controle.estado().relogio.correndo?.desde).toBe(Date.now());
    controle.jogar('g1f3');
    await vi.advanceTimersByTimeAsync(59_000);
    expect(controle.estado().sala.fim).toBeNull();
    await vi.advanceTimersByTimeAsync(3000);
    expect(controle.estado().sala.fim).toEqual({ resultado: '1-0', motivo: 'tempo' });
    controle.suspender();
  });

  test('o rival desistiu enquanto o lance ia: o lance não fica na tela', async () => {
    const { controle, rede, rival, noServidor } = mundo();
    rede.modo = 'caida';
    controle.jogar('e2e4');
    rival({ tipo: 'desistir' });
    rede.modo = 'boa';
    await vi.advanceTimersByTimeAsync(2000);
    expect(controle.estado().sala).toEqual(noServidor());
    expect(controle.estado().partida.lances).toEqual([]);
    controle.suspender();
  });
});
