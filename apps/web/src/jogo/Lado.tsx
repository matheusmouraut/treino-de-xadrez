import { type Cor, material, type Partida, type Relogio, restante } from '@xadrez/core';
import { DesenhoDePeca } from '@xadrez/ui';
import { type ReactNode, useEffect, useState } from 'react';
import { relogioLegivel } from '../textos.ts';

function Tempo({ relogio, cor }: { relogio: Relogio; cor: Cor }) {
  const [agora, setAgora] = useState(() => Date.now());
  const correndo = relogio.correndo?.cor === cor;
  useEffect(() => {
    if (!correndo) return;
    const id = setInterval(() => setAgora(Date.now()), 100);
    return () => clearInterval(id);
  }, [correndo]);
  // O intervalo pode estar atrás do início deste lance.
  const ms = restante(relogio, cor, Math.max(agora, relogio.correndo?.desde ?? 0));
  return (
    <span className="rel" data-vez={correndo} data-aperto={ms < 20_000} role="timer">
      {relogioLegivel(ms)}
    </span>
  );
}

/** Nome, peças a mais e relógio de um dos lados. */
export function Lado(props: {
  nome: string;
  rosto?: ReactNode;
  cor: Cor;
  partida: Partida;
  relogio: Relogio | null;
}) {
  const { nome, cor, partida, relogio } = props;
  const { aMais, vantagem } = material(partida.posicao);
  const pontos = cor === 'white' ? vantagem : -vantagem;
  return (
    <div className="lado">
      {props.rosto}
      <b>{nome}</b>
      <span className="a-mais">
        {aMais[cor].map((peca, i) => (
          <DesenhoDePeca key={i} peca={peca} cor={cor === 'white' ? 'black' : 'white'} />
        ))}
        {pontos > 0 && <span className="suave">+{pontos}</span>}
      </span>
      {relogio && <Tempo relogio={relogio} cor={cor} />}
    </div>
  );
}
