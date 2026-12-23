import { createClient } from '@supabase/supabase-js';
import {
  atender,
  completa,
  criarRevanche,
  criarSala,
  type Pedido,
  PedidoRecusado,
  type Sala,
} from '../../../packages/core/src/sala.ts';

/**
 * Única porta de escrita das partidas entre pessoas. O navegador pede; regras, vez e relógio são
 * conferidos aqui.
 */
const TENTATIVAS = 5;
const ABERTAS_POR_PESSOA = 5;
const TAMANHO_MAXIMO = 2_000;
const LANCES_MAXIMO = 1_000;

const banco = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  { auth: { persistSession: false, autoRefreshToken: false } },
);

const CABECALHOS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};
const responder = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: CABECALHOS });

const texto = (v: unknown, maximo: number): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= maximo;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const SEM_DADOS = new Set(['empate', 'recusar', 'desistir', 'tempo', 'revanche']);

function lerPedido(p: Record<string, unknown> | undefined): Pedido {
  if (p?.tipo === 'entrar') return { tipo: 'entrar', nome: texto(p.nome, 100) ? p.nome : '' };
  if (p?.tipo === 'jogar' && texto(p.uci, 5) && Number.isInteger(p.em)) {
    return { tipo: 'jogar', uci: p.uci, em: p.em as number };
  }
  if (typeof p?.tipo === 'string' && SEM_DADOS.has(p.tipo)) return { tipo: p.tipo } as Pedido;
  throw new PedidoRecusado('Pedido sem sentido.');
}

const linha = (s: Sala) => ({
  id: s.id,
  brancas: s.jogadores.white,
  pretas: s.jogadores.black,
  estado: s,
  versao: s.versao,
  terminada: !!s.fim,
  mudou: new Date().toISOString(),
});
const falhou = (erro: { message: string } | null) => {
  if (erro) throw new Error(erro.message);
};

async function criar(corpo: Record<string, unknown>, quem: string): Promise<Sala> {
  // Convite que ninguém aceitou em um dia não ocupa lugar.
  const ontem = new Date(Date.now() - 86_400_000).toISOString();
  const minhas = `brancas.eq.${quem},pretas.eq.${quem}`;
  const apagar = await banco
    .from('salas')
    .delete()
    .eq('terminada', false)
    .or('brancas.is.null,pretas.is.null')
    .lt('criada', ontem);
  falhou(apagar.error);
  const { count, error } = await banco
    .from('salas')
    .select('id', { count: 'exact', head: true })
    .eq('terminada', false)
    .or(minhas);
  falhou(error);
  if ((count ?? 0) >= ABERTAS_POR_PESSOA) {
    throw new PedidoRecusado('Você já tem 5 partidas abertas. Termine uma antes.');
  }
  const ritmo = corpo.ritmo as { base?: unknown; acrescimo?: unknown } | undefined;
  const sala = criarSala({
    id: crypto.randomUUID(),
    ritmo: { base: Number(ritmo?.base), acrescimo: Number(ritmo?.acrescimo) },
    cor: corpo.cor === 'black' ? 'black' : 'white',
    quem,
    nome: texto(corpo.nome, 100) ? corpo.nome : '',
  });
  falhou((await banco.from('salas').insert(linha(sala))).error);
  return sala;
}

async function mudar(id: string, quem: string, pedido: Pedido): Promise<Sala> {
  for (let vez = 0; vez < TENTATIVAS; vez++) {
    const { data, error } = await banco.from('salas').select('estado').eq('id', id).maybeSingle();
    falhou(error);
    if (!data) throw new PedidoRecusado('Partida não encontrada.');
    const antes = data.estado as Sala;
    if (pedido.tipo === 'jogar' && antes.lances.length >= LANCES_MAXIMO) {
      throw new PedidoRecusado('A partida chegou ao limite de lances.');
    }
    let depois = atender(antes, quem, pedido, Date.now());
    if (depois === antes) return antes;
    const seguinte = criarRevanche(depois, crypto.randomUUID());
    if (seguinte) depois = { ...depois, proxima: seguinte.id };
    // Só grava se ninguém mudou a sala no meio. Se mudou, lê de novo e decide outra vez.
    const { data: gravou, error: erro } = await banco
      .from('salas')
      .update(linha(depois))
      .eq('id', id)
      .eq('versao', antes.versao)
      .select('id');
    falhou(erro);
    if (!gravou?.length) continue;
    if (seguinte) falhou((await banco.from('salas').insert(linha(seguinte))).error);
    return depois;
  }
  throw new PedidoRecusado('Muita coisa ao mesmo tempo. Tente de novo.');
}

/** Quem tem o convite vê o ritmo e quem chamou, antes de entrar. */
async function espiar(id: string, quem: string) {
  const { data, error } = await banco.from('salas').select('estado').eq('id', id).maybeSingle();
  falhou(error);
  if (!data) throw new PedidoRecusado('Partida não encontrada.');
  const sala = data.estado as Sala;
  if (Object.values(sala.jogadores).includes(quem)) return { sala };
  if (completa(sala) || sala.fim) throw new PedidoRecusado('Esta partida já tem duas pessoas.');
  return {
    convite: {
      ritmo: sala.ritmo,
      cor: sala.jogadores.white ? 'black' : 'white',
      de: sala.nomes.white ?? sala.nomes.black,
    },
  };
}

Deno.serve(async (pedido: Request) => {
  if (pedido.method === 'OPTIONS') return new Response(null, { headers: CABECALHOS });
  if (pedido.method !== 'POST') return responder({ erro: 'Use POST.' }, 405);
  try {
    const token = pedido.headers.get('Authorization')?.replace(/^Bearer /, '') ?? '';
    const { data } = await banco.auth.getUser(token);
    const quem = data.user?.id;
    if (!quem) return responder({ erro: 'Entre de novo.' }, 401);
    const cru = await pedido.text();
    if (cru.length > TAMANHO_MAXIMO) return responder({ erro: 'Pedido grande demais.' }, 413);
    let corpo: Record<string, unknown>;
    try {
      corpo = JSON.parse(cru);
    } catch {
      return responder({ erro: 'Pedido sem sentido.' }, 400);
    }
    if (corpo?.acao === 'criar') {
      return responder({ sala: await criar(corpo, quem), agora: Date.now() });
    }
    if (!texto(corpo?.sala, 36) || !UUID.test(corpo.sala)) {
      return responder({ erro: 'Partida não encontrada.' }, 404);
    }
    if (corpo.acao === 'ver') {
      return responder({ ...(await espiar(corpo.sala, quem)), agora: Date.now() });
    }
    const lido = lerPedido(corpo.pedido as Record<string, unknown> | undefined);
    return responder({ sala: await mudar(corpo.sala, quem, lido), agora: Date.now() });
  } catch (erro) {
    if (erro instanceof PedidoRecusado) return responder({ erro: erro.message }, 409);
    console.error(erro);
    return responder({ erro: 'O servidor falhou. Tente de novo.' }, 500);
  }
});
