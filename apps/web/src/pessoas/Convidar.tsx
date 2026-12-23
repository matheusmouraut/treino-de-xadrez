import type { Cor } from '@xadrez/core';
import { useState } from 'react';
import { irPara } from '../rotas.ts';
import { RITMO_PADRAO, RITMOS } from '../textos.ts';
import { guardarNome, lerNome, TAMANHO_DO_NOME } from './nome.ts';
import { criarSala, Falhou } from './servidor.ts';

const COM_RELOGIO = RITMOS.flatMap((r) => (r.ritmo ? [{ ...r, ritmo: r.ritmo }] : []));
const LADOS = { sorteio: 'Sorteio', white: 'Brancas', black: 'Pretas' };

export function Convidar() {
  const [nome, setNome] = useState(lerNome);
  const [ritmo, setRitmo] = useState(RITMO_PADRAO.id);
  const [lado, setLado] = useState<Cor | 'sorteio'>('sorteio');
  const [criando, setCriando] = useState(false);
  const [erro, setErro] = useState('');

  const criar = async () => {
    const escolhido = COM_RELOGIO.find((r) => r.id === ritmo);
    if (!escolhido) return;
    setCriando(true);
    setErro('');
    guardarNome(nome);
    const cor = lado === 'sorteio' ? (Math.random() < 0.5 ? 'white' : 'black') : lado;
    try {
      const { sala } = await criarSala({ nome, cor, ritmo: escolhido.ritmo });
      irPara(`sala/${sala.id}`);
    } catch (e) {
      setErro(e instanceof Falhou ? e.message : 'Não consegui criar a partida.');
      setCriando(false);
    }
  };
  return (
    <div className="pagina jogar">
      <header>
        <p>
          <a href="#/jogar">Jogar</a>
        </p>
        <h1>Jogar com alguém</h1>
        <p>Você recebe um link para mandar. Quem abrir joga com você, sem cadastro.</p>
      </header>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void criar();
        }}
      >
        <CampoDoNome nome={nome} aoMudar={setNome} />
        <fieldset>
          <legend className="titulo">Tempo</legend>
          <div className="opcoes">
            {COM_RELOGIO.map((r) => (
              <label key={r.id} className="opcao">
                <input
                  type="radio"
                  name="ritmo"
                  checked={r.id === ritmo}
                  onChange={() => setRitmo(r.id)}
                />
                {r.nome}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="titulo">Suas peças</legend>
          <div className="opcoes">
            {(Object.keys(LADOS) as (keyof typeof LADOS)[]).map((l) => (
              <label key={l} className="opcao">
                <input type="radio" name="lado" checked={l === lado} onChange={() => setLado(l)} />
                {LADOS[l]}
              </label>
            ))}
          </div>
        </fieldset>
        <p className="suave">
          Durante a partida, o professor, a análise, as aulas e os livros deste app ficam fechados.
        </p>
        <button type="submit" className="b forte grande" disabled={criando}>
          {criando ? 'Criando' : 'Criar o link'}
        </button>
        <p role="alert" className="erro">
          {erro}
        </p>
      </form>
    </div>
  );
}

export function CampoDoNome(props: { nome: string; aoMudar: (nome: string) => void }) {
  return (
    <label className="entrada">
      <span>Seu nome para a outra pessoa</span>
      <input
        value={props.nome}
        maxLength={TAMANHO_DO_NOME}
        autoComplete="nickname"
        onChange={(e) => props.aoMudar(e.target.value)}
      />
    </label>
  );
}
