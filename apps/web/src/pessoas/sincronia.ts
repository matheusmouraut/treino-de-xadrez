import { type Dados, juntar, TABELAS_DA_CONTA, type TabelaDaConta, textoFixo } from '@xadrez/core';
import type { Table } from 'dexie';
import { banco, type Conhecido } from '../dados/banco.ts';
import { Falhou, quemSou, servidor } from './servidor.ts';

const LOTE = 200;
const PAGINA = 500;
/** O servidor recusa registro maior que 64 KB. Um pouco menos, porque ele conta de outro jeito. */
const MAIOR = 60_000;
const VOLTAS = 4;
const TABELAS = Object.keys(TABELAS_DA_CONTA) as TabelaDaConta[];
const guardada = (t: TabelaDaConta) => banco.table(t) as Table<Dados, string>;

export type Linha = { tabela: TabelaDaConta; chave: string; ordem: number; dados: Dados | null };
export type Enviado = Linha & { conflito: boolean };
export type Novo = { tabela: TabelaDaConta; chave: string; visto: number; dados: Dados | null };
/** As duas conversas com o servidor. Os testes trocam por um servidor de mentira. */
export type Porta = {
  usuario: string;
  receber: (depoisDe: number) => Promise<Linha[]>;
  enviar: (novos: Novo[]) => Promise<Enviado[]>;
};

/** Resumo curto do conteúdo (cyrb53): basta para saber se mudou desde a última conversa. */
function resumir(dados: Dados): string {
  const texto = textoFixo(dados);
  let [a, b] = [0xdeadbeef, 0x41c6ce57];
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return `${texto.length}.${(4294967296 * (2097151 & b) + (a >>> 0)).toString(36)}`;
}

export class OutraConta extends Error {}

async function receberTudo(porta: Porta) {
  for (;;) {
    const marcador = await banco.conta.get('eu');
    const linhas = await porta.receber(marcador?.ordem ?? 0);
    const ultima = linhas.at(-1);
    if (!ultima) return;
    await banco.transaction('rw', [...TABELAS, 'conhecidos', 'conta'], async () => {
      for (const { tabela, chave, ordem, dados } of linhas) {
        const lugar = guardada(tabela);
        const [conhecido, meu] = await Promise.all([
          banco.conhecidos.get([tabela, chave]),
          lugar.get(chave),
        ]);
        // É o eco do que este aparelho mandou.
        if (conhecido && conhecido.ordem >= ordem) continue;
        const mudeiAqui = (meu ? resumir(meu) : null) !== (conhecido?.resumo ?? null);
        const fica = mudeiAqui ? juntar(tabela, meu ?? null, dados) : dados;
        if (fica) await lugar.put(fica);
        else await lugar.delete(chave);
        // Guarda o que o servidor tem. Se ficou outra coisa aqui, ela sobe na sequência.
        await banco.conhecidos.put({ tabela, chave, ordem, resumo: dados && resumir(dados) });
      }
      await banco.conta.put({ id: 'eu', usuario: porta.usuario, ordem: ultima.ordem });
    });
    if (linhas.length < PAGINA) return;
  }
}

async function oQueMudou(): Promise<{
  novos: (Novo & { resumo: string | null })[];
  grandes: number;
}> {
  const conhecidos = new Map<string, Conhecido>();
  await banco.conhecidos.each((c) => conhecidos.set(`${c.tabela} ${c.chave}`, c));
  const novos: (Novo & { resumo: string | null })[] = [];
  let grandes = 0;
  for (const tabela of TABELAS) {
    await guardada(tabela).each((dados) => {
      const chave = String(dados[TABELAS_DA_CONTA[tabela]]);
      const nome = `${tabela} ${chave}`;
      const conhecido = conhecidos.get(nome);
      conhecidos.delete(nome);
      const resumo = resumir(dados);
      if (conhecido?.resumo === resumo) return;
      if (Number.parseInt(resumo) > MAIOR) grandes++;
      else novos.push({ tabela, chave, visto: conhecido?.ordem ?? 0, dados, resumo });
    });
  }
  // O que sobrou já esteve aqui e não está mais: foi apagado.
  for (const c of conhecidos.values()) {
    if (c.resumo === null) continue;
    novos.push({ tabela: c.tabela, chave: c.chave, visto: c.ordem, dados: null, resumo: null });
  }
  return { novos, grandes };
}

/** Devolve quantos registros são grandes demais para subir. */
export async function sincronizarCom(porta: Porta): Promise<number> {
  const marcador = await banco.conta.get('eu');
  if (marcador && marcador.usuario !== porta.usuario) throw new OutraConta();
  await banco.conta.put(marcador ?? { id: 'eu', usuario: porta.usuario, ordem: 0 });
  for (let volta = 0; volta < VOLTAS; volta++) {
    await receberTudo(porta);
    const { novos, grandes } = await oQueMudou();
    let conflitos = 0;
    for (let i = 0; i < novos.length; i += LOTE) {
      const lote = novos.slice(i, i + LOTE);
      const respostas = await porta.enviar(
        lote.map(({ tabela, chave, visto, dados }) => ({ tabela, chave, visto, dados })),
      );
      conflitos += respostas.filter((r) => r.conflito).length;
      const resumos = new Map(lote.map((n) => [`${n.tabela} ${n.chave}`, n.resumo]));
      await banco.conhecidos.bulkPut(
        respostas
          .filter((r) => !r.conflito)
          .map(({ tabela, chave, ordem }) => ({
            tabela,
            chave,
            ordem,
            resumo: resumos.get(`${tabela} ${chave}`) ?? null,
          })),
      );
    }
    // Conflito é outro aparelho escrevendo agora: recebe de novo e tenta outra vez.
    if (!conflitos) return grandes;
  }
  throw new Falhou('Outro aparelho está mudando os mesmos dados. Tento de novo mais tarde.', true);
}

const portaDe = (usuario: string): Porta => ({
  usuario,
  async receber(depoisDe) {
    const { data, error } = await servidor
      .from('registros')
      .select('tabela, chave, ordem, dados')
      .gt('ordem', depoisDe)
      .order('ordem')
      .limit(PAGINA);
    if (error) throw new Falhou('Não consegui receber os dados da conta.', true);
    return data as Linha[];
  },
  async enviar(novos) {
    const { data, error } = await servidor.rpc('enviar_registros', { novos });
    if (error) throw new Falhou('Não consegui mandar os dados para a conta.', true);
    return data as Enviado[];
  },
});

let correndo: Promise<void> | null = null;
/** Só com conta. Quem joga por link sem cadastro não manda nada além da partida. */
export function sincronizar(): Promise<void> {
  correndo ??= (async () => {
    const eu = await quemSou();
    if (!eu || eu.is_anonymous) return;
    // Duas abas não conversam com o servidor ao mesmo tempo.
    await navigator.locks.request('xadrez-sincronia', async () => {
      const grandes = await sincronizarCom(portaDe(eu.id));
      const marcador = await banco.conta.get('eu');
      if (marcador) await banco.conta.put({ ...marcador, quando: Date.now(), grandes });
    });
  })().finally(() => (correndo = null));
  return correndo;
}

const DE_TEMPOS_EM_TEMPOS = 5 * 60_000;
let ligada = false;
export function ligarSincronia() {
  if (ligada) return;
  ligada = true;
  // A falha fica para a próxima vez. A tela da conta mostra quando foi a última que deu certo.
  const tentar = () => void sincronizar().catch(() => undefined);
  addEventListener('online', tentar);
  document.addEventListener('visibilitychange', tentar);
  setInterval(tentar, DE_TEMPOS_EM_TEMPOS);
  tentar();
}
