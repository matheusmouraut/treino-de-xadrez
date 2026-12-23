import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Pedido, Sala } from '../../packages/core/src/index.ts';
import { beforeAll, describe, expect, test } from 'vitest';

// Chaves de fábrica do Supabase local, iguais em toda máquina. Não abrem nada na internet.
const URL_LOCAL = process.env.SUPABASE_URL ?? 'http://127.0.0.1:26321';
const PUBLICA = process.env.SUPABASE_ANON_KEY ?? '';
const CORREIO = process.env.MAILPIT_URL ?? 'http://127.0.0.1:26324';

type Pessoa = { banco: SupabaseClient; id: string };
type Resposta = {
  sala?: Sala;
  convite?: { de: string; cor: string };
  agora?: number;
  erro?: string;
};

const abrir = () =>
  createClient(URL_LOCAL, PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });

async function anonima(): Promise<Pessoa> {
  const banco = abrir();
  const { data, error } = await banco.auth.signInAnonymously();
  if (error || !data.user) throw error ?? new Error('sem pessoa');
  return { banco, id: data.user.id };
}

async function comConta(email = `t${crypto.randomUUID()}@exemplo.test`): Promise<Pessoa> {
  const banco = abrir();
  const pedido = await banco.auth.signInWithOtp({ email });
  if (pedido.error) throw pedido.error;
  let codigo: string | undefined;
  let texto = 'nenhuma carta';
  for (let i = 0; i < 40 && !codigo; i++) {
    const busca = await fetch(
      `${CORREIO}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
    );
    const { messages } = (await busca.json()) as { messages: { ID: string }[] };
    if (messages[0]) {
      const carta = await fetch(`${CORREIO}/api/v1/message/${messages[0].ID}`);
      texto = ((await carta.json()) as { Text: string }).Text;
      codigo = /\b\d{6}\b/.exec(texto)?.[0];
    } else await new Promise((r) => setTimeout(r, 100));
  }
  if (!codigo) throw new Error(`o código não chegou: ${texto}`);
  const { data, error } = await banco.auth.verifyOtp({ email, token: codigo, type: 'email' });
  if (error || !data.user) throw error ?? new Error('sem pessoa');
  return { banco, id: data.user.id };
}

async function pedir({ banco }: Pessoa, corpo: object): Promise<Resposta & { status: number }> {
  const { data: sessao } = await banco.auth.getSession();
  const r = await fetch(`${URL_LOCAL}/functions/v1/sala`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${sessao.session?.access_token}`, apikey: PUBLICA },
    body: JSON.stringify(corpo),
  });
  return { status: r.status, ...((await r.json()) as Resposta) };
}
const RITMO = { base: 60_000, acrescimo: 0 };
const mandar = (p: Pessoa, sala: string, pedido: Pedido) => pedir(p, { sala, pedido });

let ana: Pessoa, rui: Pessoa, eva: Pessoa;
beforeAll(async () => {
  [ana, rui, eva] = await Promise.all([anonima(), anonima(), anonima()]);
}, 60_000);

async function montar(ritmo = RITMO): Promise<string> {
  const { sala, erro } = await pedir(ana, { acao: 'criar', cor: 'white', nome: 'Ana', ritmo });
  if (!sala) throw new Error(erro);
  await mandar(rui, sala.id, { tipo: 'entrar', nome: 'Rui' });
  return sala.id;
}

describe('sala no servidor', () => {
  test('partida inteira, com aviso ao vivo para o rival', { timeout: 60_000 }, async () => {
    const id = await montar();
    const recebidos: Sala[] = [];
    await rui.banco.realtime.setAuth();
    await new Promise<void>((pronto, falha) => {
      rui.banco
        .channel(`sala-${id}`)
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'salas', filter: `id=eq.${id}` },
          (m) => recebidos.push((m.new as { estado: Sala }).estado),
        )
        // "Assinado" pode chegar antes de o servidor ouvir o banco.
        .on('system', {}, (m: { extension: string; status: string }) => {
          if (m.extension === 'postgres_changes' && m.status === 'ok') pronto();
        })
        .subscribe((_, e) => e && falha(e));
    });
    const lances = ['f2f3', 'e7e5', 'g2g4', 'd8h4'];
    for (const [em, uci] of lances.entries()) {
      const r = await mandar(em % 2 ? rui : ana, id, { tipo: 'jogar', uci, em });
      expect(r.status).toBe(200);
    }
    await expect.poll(() => recebidos.at(-1)?.fim?.motivo, { timeout: 8000 }).toBe('mate');
    await rui.banco.removeAllChannels();
  });

  test('intrusa não entra, não joga, não lê nem escreve', async () => {
    const id = await montar();
    expect(await mandar(eva, id, { tipo: 'entrar', nome: 'Eva' })).toMatchObject({ status: 409 });
    expect(await mandar(eva, id, { tipo: 'desistir' })).toMatchObject({ status: 409 });
    expect(await pedir(eva, { acao: 'ver', sala: id })).toMatchObject({ status: 409 });
    expect((await eva.banco.from('salas').select()).data).toEqual([]);
    expect((await ana.banco.from('salas').select('id').eq('id', id)).data).toHaveLength(1);
    // Nem quem joga escreve direto.
    const escrita = await ana.banco.from('salas').update({ terminada: true }).eq('id', id);
    expect(escrita.error?.code).toBe('42501');
  });

  test('o convite mostra quem chamou, sem revelar o resto', async () => {
    const { sala } = await pedir(ana, { acao: 'criar', cor: 'black', nome: 'Ana', ritmo: RITMO });
    const r = await pedir(eva, { acao: 'ver', sala: sala?.id });
    expect(r.convite).toMatchObject({ de: 'Ana', cor: 'white' });
    expect(r.sala).toBeUndefined();
    await mandar(ana, sala?.id ?? '', { tipo: 'desistir' });
  });

  test('sem entrar, ou com pedido torto, recusa', async () => {
    const semToken = await fetch(`${URL_LOCAL}/functions/v1/sala`, {
      method: 'POST',
      headers: { apikey: PUBLICA },
      body: '{}',
    });
    expect(semToken.status).toBe(401);
    for (const corpo of [null, {}, { sala: 'x' }, { acao: 'criar' }, []]) {
      expect((await pedir(ana, corpo as object)).status).toBeGreaterThanOrEqual(400);
    }
    const id = await montar();
    expect((await pedir(ana, { sala: id, pedido: { tipo: 'jogar', uci: 5, em: 0 } })).status).toBe(
      409,
    );
    expect((await pedir(ana, { sala: id, pedido: { tipo: 'mandar' } })).status).toBe(409);
    await mandar(ana, id, { tipo: 'desistir' });
  });

  test('dois lances ao mesmo tempo: só um vale', async () => {
    const id = await montar();
    const respostas = await Promise.all(
      ['e2e4', 'd2d4', 'c2c4', 'g1f3'].map((uci) => mandar(ana, id, { tipo: 'jogar', uci, em: 0 })),
    );
    expect(respostas.filter((r) => r.status === 200)).toHaveLength(1);
    const { sala } = await pedir(rui, { acao: 'ver', sala: id });
    expect(sala?.lances).toHaveLength(1);
    await mandar(ana, id, { tipo: 'desistir' });
  });

  test('revanche pedida pelos dois ao mesmo tempo cria uma partida só', async () => {
    const id = await montar();
    await mandar(ana, id, { tipo: 'desistir' });
    await Promise.all([ana, rui].map((p) => mandar(p, id, { tipo: 'revanche' })));
    const { sala } = await pedir(ana, { acao: 'ver', sala: id });
    expect(sala?.proxima).toBeTruthy();
    const nova = await pedir(rui, { acao: 'ver', sala: sala?.proxima });
    expect(nova.sala?.jogadores).toEqual({ white: rui.id, black: ana.id });
    await mandar(ana, sala?.proxima ?? '', { tipo: 'desistir' });
  });

  test('há limite de partidas abertas', async () => {
    const quem = await anonima();
    const estados: number[] = [];
    for (let i = 0; i < 6; i++) {
      estados.push(
        (await pedir(quem, { acao: 'criar', cor: 'white', nome: 'Q', ritmo: RITMO })).status,
      );
    }
    expect(estados).toEqual([200, 200, 200, 200, 200, 409]);
  });
});

test('senha posta no e-mail de outra pessoa não entra na conta dela', async () => {
  const email = `t${crypto.randomUUID()}@exemplo.test`;
  const password = 'senha-de-quem-se-adiantou';
  const { data } = await abrir().auth.signUp({ email, password });
  expect(data.session).toBeNull();
  await new Promise((r) => setTimeout(r, 1100));
  await comConta(email);
  const tentativa = await abrir().auth.signInWithPassword({ email, password });
  expect(tentativa.data.session).toBeNull();
});

describe('sincronização', () => {
  type Linha = { tabela: string; chave: string; ordem: number; conflito: boolean; dados: unknown };
  const enviar = ({ banco }: Pessoa, novos: object[]) =>
    banco.rpc('enviar_registros', { novos }).returns<Linha[]>();

  test('grava, mostra conflito e apaga', async () => {
    const eu = await comConta();
    const um = await enviar(eu, [{ tabela: 'cartoes', chave: 'a', visto: 0, dados: { n: 1 } }]);
    const linha = (um.data as Linha[] | null)?.[0];
    expect(linha).toMatchObject({ conflito: false });
    // Outro aparelho, que não viu a primeira gravação.
    const dois = await enviar(eu, [{ tabela: 'cartoes', chave: 'a', visto: 0, dados: { n: 2 } }]);
    expect((dois.data as Linha[])[0]).toMatchObject({ conflito: true, dados: { n: 1 } });
    await enviar(eu, [{ tabela: 'cartoes', chave: 'a', visto: linha?.ordem, dados: null }]);
    const lido = await eu.banco.from('registros').select('dados');
    expect(lido.data).toEqual([{ dados: null }]);
  });

  test('um não vê nem muda o do outro, e ninguém escreve direto', async () => {
    const [eu, outro] = await Promise.all([comConta(), comConta()]);
    await enviar(eu, [{ tabela: 'marcas', chave: 'a', visto: 0, dados: { nota: 'minha' } }]);
    expect((await outro.banco.from('registros').select()).data).toEqual([]);
    const direto = await outro.banco
      .from('registros')
      .insert({ usuario: eu.id, tabela: 'marcas', chave: 'b', dados: {}, ordem: 1 });
    expect(direto.error?.code).toBe('42501');
  });

  test('recusa anônimo, tabela de fora, registro enorme e lote grande', async () => {
    const eu = await comConta();
    const um = { tabela: 'marcas', chave: 'a', visto: 0, dados: {} };
    expect((await enviar(ana, [um])).error?.code).toBe('42501');
    expect((await enviar(eu, [{ ...um, tabela: 'meusLivros' }])).error?.code).toBe('23514');
    // Texto que não se comprime.
    const grande = Array.from({ length: 6000 }, () => crypto.randomUUID()).join('');
    expect((await enviar(eu, [{ ...um, dados: { grande } }])).error?.code).toBe('23514');
    expect((await enviar(eu, Array(501).fill(um))).error?.code).toBe('22023');
  });

  test('apagar a conta leva tudo e tira o nome das partidas', async () => {
    const eu = await comConta();
    const { sala } = await pedir(eu, {
      acao: 'criar',
      cor: 'white',
      nome: 'Nome Real',
      ritmo: RITMO,
    });
    const id = sala?.id ?? '';
    await mandar(rui, id, { tipo: 'entrar', nome: 'Rui' });
    await enviar(eu, [{ tabela: 'marcas', chave: 'a', visto: 0, dados: {} }]);
    expect((await eu.banco.rpc('apagar_conta')).error?.code).toBe('55000');
    await mandar(eu, id, { tipo: 'desistir' });
    expect((await eu.banco.rpc('apagar_conta')).error).toBeNull();
    const { data } = await rui.banco.from('salas').select().eq('id', id).single();
    expect(JSON.stringify(data)).not.toContain('Nome Real');
    expect(JSON.stringify(data)).not.toContain(eu.id);
    expect((await pedir(eu, { acao: 'ver', sala: id })).status).toBe(401);
  });
});
