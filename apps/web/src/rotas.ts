import type { Cor } from '@xadrez/core';
import type { TipoDeLicao } from './licao/montar.ts';
import type { OrigemDaAnalise } from './telas/Analise.tsx';
import type { Aba } from './telas/Estudar.tsx';
import { COM_CONTAS, SERVIDOR } from './pessoas/configuracao.ts';
import type { ModoDeVisao } from './telas/Visao.tsx';
import { useMemo, useSyncExternalStore } from 'react';

// Rotas no hash: funcionam sem internet e sem regra no servidor.
const LICOES = new Set(['tema', 'padrao', 'abertura', 'final', 'plano', 'teoria', 'partida']);

export type Rota =
  | { tela: 'hoje' }
  /** `rival` já vem escolhido. */
  | { tela: 'jogar'; rival: string | null }
  | { tela: 'simultanea'; grupo: string | null }
  | { tela: 'treinar' }
  | { tela: 'sessao'; id: string }
  | { tela: 'mates' }
  | { tela: 'ciclos' }
  | { tela: 'volta' }
  | { tela: 'corrida'; id: 'corrida' | 'sobrevivencia' }
  | { tela: 'duelo' }
  | { tela: 'visao'; modo: ModoDeVisao | null }
  | { tela: 'dia'; data: string | null }
  | { tela: 'estudar'; aba: Aba }
  | { tela: 'licao'; tipo: TipoDeLicao; id: string }
  | { tela: 'creditos' }
  | { tela: 'repertorio' }
  | { tela: 'linha'; id: string }
  /** `lances` já vêm no tabuleiro, em UCI. */
  | { tela: 'montar'; cor: Cor; lances: string[] }
  | { tela: 'praticar'; cor: Cor }
  | { tela: 'final'; id: string }
  /** `busca` abre já com o resultado. */
  | { tela: 'biblioteca'; busca: string }
  | { tela: 'posicao'; fen: string }
  | { tela: 'livro'; id: string }
  | { tela: 'leitor'; id: string; secao: string; bloco: number | null }
  | { tela: 'conceitos' }
  | { tela: 'conceito'; id: string }
  | { tela: 'amigo' }
  | { tela: 'sala'; id: string }
  | { tela: 'conta' }
  /** Com `id`, a partida. Sem ele, conectar e procurar. */
  | { tela: 'lichess'; id: string | null }
  | { tela: 'mestres' }
  | { tela: 'mestre'; id: string }
  | { tela: 'meu-estilo' }
  | { tela: 'adivinhe'; id: string | null }
  | { tela: 'conversa' }
  | { tela: 'partida'; id: string }
  /** `lance` abre a revisão já naquela posição. */
  | { tela: 'revisao'; id: string; lance?: number }
  | { tela: 'analise'; origem: OrigemDaAnalise }
  /** Sem FEN, começa da posição inicial. */
  | { tela: 'montagem'; fen: string | null }
  | { tela: 'estatisticas' }
  | { tela: 'descoberta' }
  | { tela: 'tema' }
  | { tela: 'relatorio' }
  | { tela: 'conquistas' }
  | { tela: 'importar' }
  | { tela: 'perfil' }
  | { tela: 'aparencia' };

function decodificar(texto: string): string {
  try {
    return decodeURIComponent(texto);
  } catch {
    return '';
  }
}

function lerRota(hash: string): Rota {
  const [tela, id, lance, resto, fim] = hash.replace(/^#\/?/, '').split('/');
  if (tela === 'partida' && id) return { tela, id };
  if (tela === 'revisao' && id) {
    return { tela, id, ...(/^\d+$/.test(lance ?? '') && { lance: Number(lance) }) };
  }
  if (tela === 'treinar' && id === 'mates') return { tela: 'mates' };
  if (tela === 'treinar' && id === 'ciclos') return { tela: lance === 'volta' ? lance : id };
  if (tela === 'treinar' && (id === 'corrida' || id === 'sobrevivencia')) {
    return { tela: 'corrida', id };
  }
  if (tela === 'treinar' && id === 'duelo') return { tela: id };
  if (tela === 'treinar' && id === 'dia') return { tela: id, data: lance ?? null };
  if (tela === 'treinar' && id === 'visao') {
    const modo = lance === 'casas' || lance === 'cores' || lance === 'cavalo' ? lance : null;
    return { tela: id, modo };
  }
  if (tela === 'treinar') return id ? { tela: 'sessao', id } : { tela };
  if (tela === 'descoberta' || tela === 'tema' || tela === 'relatorio') return { tela };
  if (tela === 'creditos' || tela === 'estatisticas' || tela === 'conquistas') return { tela };
  if (tela === 'analise') {
    if (id === 'partida' && lance) {
      return { tela, origem: { tipo: id, id: lance, lance: Number(resto) || 0 } };
    }
    // A barra da FEN vai codificada, para não virar parte do endereço.
    if (id === 'fen' && lance) return { tela, origem: { tipo: id, fen: decodificar(lance) } };
    if (id === 'montar') return { tela: 'montagem', fen: lance ? decodificar(lance) : null };
    return { tela, origem: { tipo: 'vazia' } };
  }
  if (tela === 'licao' && lance && LICOES.has(id ?? '')) {
    return { tela, tipo: id as TipoDeLicao, id: lance };
  }
  if (tela === 'estudar') {
    if (id === 'repertorio') return { tela: id };
    if (id === 'praticar') return { tela: id, cor: lance === 'black' ? 'black' : 'white' };
    if (id === 'montar') {
      return {
        tela: id,
        cor: lance === 'black' ? 'black' : 'white',
        lances: resto?.split('-') ?? [],
      };
    }
    if ((id === 'linha' || id === 'final') && lance) return { tela: id, id: lance };
    return {
      tela,
      aba: id === 'finais' || id === 'meio-jogo' || id === 'aberturas' ? id : 'teoria',
    };
  }
  if (tela === 'biblioteca') {
    if (id === 'livro' && lance && resto) {
      return {
        tela: 'leitor',
        id: lance,
        secao: resto,
        bloco: /^\d+$/.test(fim ?? '') ? Number(fim) : null,
      };
    }
    if (id === 'livro' && lance) return { tela: id, id: lance };
    if (id === 'conceito' && lance) return { tela: id, id: lance };
    if (id === 'conceitos') return { tela: id };
    if (id === 'posicao' && lance) return { tela: id, fen: decodificar(lance) };
    return { tela, busca: id === 'busca' ? decodificar(lance ?? '') : '' };
  }
  if (tela === 'jogar' && id === 'simultanea') return { tela: id, grupo: lance ?? null };
  // Montado sem servidor, o app não tem estas telas.
  if (SERVIDOR && tela === 'jogar' && id === 'amigo') return { tela: id };
  if (SERVIDOR && tela === 'sala' && id) return { tela, id };
  if (COM_CONTAS && tela === 'conta') return { tela };
  if (tela === 'jogar' && id === 'lichess') return { tela: id, id: null };
  if (tela === 'lichess' && id) return { tela, id };
  if (tela === 'jogar') return { tela, rival: id || null };
  if (tela === 'mestres') {
    if (id === 'estilo') return { tela: 'meu-estilo' };
    if (id === 'adivinhe') return { tela: id, id: lance ?? null };
    return id ? { tela: 'mestre', id } : { tela };
  }
  if (tela === 'conversa' || tela === 'perfil' || tela === 'aparencia' || tela === 'importar') {
    return { tela };
  }
  return { tela: 'hoje' };
}

const ouvir = (avisar: () => void) => {
  addEventListener('hashchange', avisar);
  return () => removeEventListener('hashchange', avisar);
};

export function useRota(): Rota {
  const hash = useSyncExternalStore(ouvir, () => location.hash);
  return useMemo(() => lerRota(hash), [hash]);
}

export function irPara(caminho: string, opcoes: { trocar?: boolean } = {}) {
  if (opcoes.trocar) {
    history.replaceState(null, '', `#/${caminho}`);
    dispatchEvent(new HashChangeEvent('hashchange'));
  } else location.hash = `/${caminho}`;
}
