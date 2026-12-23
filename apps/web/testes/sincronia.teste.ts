import 'fake-indexeddb/auto';
import { beforeEach, expect, test, vi } from 'vitest';

vi.mock('../src/pessoas/servidor.ts', () => ({ Falhou: class extends Error {}, servidor: {} }));

import { apagarTudo, banco, type Marca } from '../src/dados/banco.ts';
import type { Enviado, Linha, Porta } from '../src/pessoas/sincronia.ts';
import { OutraConta, sincronizarCom } from '../src/pessoas/sincronia.ts';

const copia = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** Guarda como o servidor: uma ordem crescente e conflito quando o aparelho não viu a última. */
function servidorDeMentira() {
  const linhas = new Map<string, Linha>();
  let ordem = 0;
  let enviados = 0;
  const porta = (usuario = 'eu'): Porta => ({
    usuario,
    receber: (depoisDe) =>
      Promise.resolve(
        copia(
          [...linhas.values()]
            .filter((l) => l.ordem > depoisDe)
            .sort((a, b) => a.ordem - b.ordem)
            .slice(0, 500),
        ),
      ),
    enviar: (novos) =>
      Promise.resolve(
        novos.map(({ tabela, chave, visto, dados }): Enviado => {
          const nome = `${tabela} ${chave}`;
          const atual = linhas.get(nome);
          if ((atual?.ordem ?? 0) !== visto && atual) return { ...copia(atual), conflito: true };
          const linha = { tabela, chave, ordem: ++ordem, dados: copia(dados) };
          linhas.set(nome, linha);
          enviados++;
          return { ...linha, conflito: false };
        }),
      ),
  });
  /** Outro aparelho da mesma conta escreve direto. */
  const deOutro = (tabela: Linha['tabela'], chave: string, dados: Linha['dados']) =>
    linhas.set(`${tabela} ${chave}`, { tabela, chave, ordem: ++ordem, dados });
  return { porta, linhas, deOutro, enviados: () => enviados };
}
const marca = (id: string, nota = '', criada = 1): Marca => ({
  id,
  livro: 'l',
  secao: 's',
  bloco: 0,
  texto: 't',
  nota,
  criada,
});

beforeEach(apagarTudo);

test('sobe só o que mudou e não repete', async () => {
  const s = servidorDeMentira();
  await banco.marcas.bulkAdd(Array.from({ length: 450 }, (_, i) => marca(`m${i}`)));
  await sincronizarCom(s.porta());
  expect(s.enviados()).toBe(450);
  await sincronizarCom(s.porta());
  expect(s.enviados()).toBe(450);
  await banco.marcas.update('m3', { nota: 'nova' });
  await sincronizarCom(s.porta());
  expect(s.enviados()).toBe(451);
  expect(s.linhas.get('marcas m3')?.dados?.nota).toBe('nova');
});

test('aparelho novo recebe tudo, em páginas, e junta com o que já tinha', async () => {
  const s = servidorDeMentira();
  for (let i = 0; i < 1100; i++) s.deOutro('marcas', `x${i}`, marca(`x${i}`));
  await banco.marcas.add(marca('daqui'));
  await sincronizarCom(s.porta());
  expect(await banco.marcas.count()).toBe(1101);
  expect(s.enviados()).toBe(1);
});

test('apagar aqui apaga lá, e apagar lá apaga aqui', async () => {
  const s = servidorDeMentira();
  await banco.marcas.bulkAdd([marca('a'), marca('b')]);
  await sincronizarCom(s.porta());
  await banco.marcas.delete('a');
  s.deOutro('marcas', 'b', null);
  await sincronizarCom(s.porta());
  expect(await banco.marcas.count()).toBe(0);
  expect(s.linhas.get('marcas a')?.dados).toBeNull();
  const antes = s.enviados();
  await sincronizarCom(s.porta());
  expect(s.enviados()).toBe(antes);
});

test('mudou nos dois: fica o que andou mais, nos dois lados', async () => {
  const s = servidorDeMentira();
  await banco.forcas.put({
    categoria: 'blitz',
    rating: 800,
    desvio: 300,
    volatilidade: 0,
    partidas: 1,
  });
  await sincronizarCom(s.porta());
  await banco.forcas.update('blitz', { rating: 900, partidas: 5 });
  s.deOutro('forcas', 'blitz', { categoria: 'blitz', rating: 700, partidas: 2 });
  await sincronizarCom(s.porta());
  expect((await banco.forcas.get('blitz'))?.rating).toBe(900);
  expect(s.linhas.get('forcas blitz')?.dados?.partidas).toBe(5);
});

test('outro aparelho escreve no meio da conversa', async () => {
  const s = servidorDeMentira();
  await banco.marcas.add(marca('a', 'minha', 5));
  const porta = s.porta();
  let primeira = true;
  await sincronizarCom({
    ...porta,
    enviar: (novos) => {
      if (primeira) s.deOutro('marcas', 'a', marca('a', 'dela', 9));
      primeira = false;
      return porta.enviar(novos);
    },
  });
  expect((await banco.marcas.get('a'))?.nota).toBe('dela');
  expect(s.linhas.get('marcas a')?.dados?.nota).toBe('dela');
});

test('aparelho com dados de uma conta não se mistura com outra', async () => {
  const s = servidorDeMentira();
  await sincronizarCom(s.porta('ana'));
  await expect(sincronizarCom(s.porta('bia'))).rejects.toBeInstanceOf(OutraConta);
});

test('registro grande demais fica no aparelho e é contado', async () => {
  const s = servidorDeMentira();
  await banco.marcas.add(marca('g', 'x'.repeat(70_000)));
  expect(await sincronizarCom(s.porta())).toBe(1);
  expect(s.enviados()).toBe(0);
});
