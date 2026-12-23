import { ESTANTE, LEITURAS } from '@xadrez/content';
import type { Habilidade } from '@xadrez/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { banco } from '../dados/banco.ts';
import { enderecoDa } from './dados.ts';

/** A seção de livro que combina com a habilidade. Não aparece quando nenhuma combina. */
export function LeituraDoTema({ habilidade }: { habilidade: Habilidade }) {
  const onde = LEITURAS[habilidade];
  const obra = ESTANTE.find((e) => e.ficha.id === onde?.livro);
  const secao = obra?.secoes.find((s) => s.id === onde?.secao);
  const leitura = useLiveQuery(() => (onde ? banco.leituras.get(onde.livro) : undefined), [onde]);
  if (!obra || !secao) return null;
  return (
    <a className="porta" href={enderecoDa(obra.ficha.id, secao.id)}>
      <span>
        <b>Leitura: {secao.titulo.replace(/^\d+\. /, '')}</b>
        <span>
          {obra.ficha.autor}, {obra.ficha.titulo}
          {leitura?.lidas.includes(secao.id) && '. Lida ✓'}
        </span>
      </span>
      <span className="b">Ler</span>
    </a>
  );
}
