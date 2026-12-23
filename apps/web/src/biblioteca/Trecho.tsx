import { grifar } from '@xadrez/core';
import type { TrechoAchado } from './busca.ts';
import { enderecoDa } from './dados.ts';

/** Um pedaço de livro, sempre com obra, seção e página. */
export function Trecho({ trecho, pergunta }: { trecho: TrechoAchado; pergunta: string }) {
  const { obra } = trecho;
  return (
    <li>
      <a href={enderecoDa(obra.id, trecho.secao, trecho.bloco)}>
        <span className="citado">
          {grifar(trecho.texto, pergunta).map((p, i) =>
            p.grifo ? <mark key={i}>{p.texto}</mark> : p.texto,
          )}
        </span>
        <span className="suave">
          {obra.autor && `${obra.autor}, `}
          {obra.titulo}, {trecho.titulo}, página {trecho.pagina}
        </span>
      </a>
    </li>
  );
}
