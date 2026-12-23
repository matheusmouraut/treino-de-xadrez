import { type Cor, ladoDe, type Sala } from '@xadrez/core';
import { useEffect, useRef, useState } from 'react';
import { ControleDaSala } from '../pessoas/controle.ts';
import { marcarEmJogo, useEmJogo } from '../pessoas/configuracao.ts';
import { Mesa } from '../pessoas/Mesa.tsx';
import { irPara } from '../rotas.ts';
import { RITMOS } from '../textos.ts';
import {
  type Acesso,
  FalhaDoLichess,
  irAoLichess,
  lerAcesso,
  sairDoLichess,
  terminarEntrada,
} from './acesso.ts';
import { JogoNoLichess, procurar } from './jogo.ts';

/** O Lichess só deixa outros apps jogarem em ritmo de rápida para cima. */
const RAPIDA = 480_000;
const PERMITIDOS = RITMOS.flatMap((r) =>
  r.ritmo && r.ritmo.base + 40 * r.ritmo.acrescimo >= RAPIDA ? [{ ...r, ritmo: r.ritmo }] : [],
);
const textoDe = (e: unknown) =>
  e instanceof FalhaDoLichess ? e.message : 'Algo falhou. Tente de novo.';

export default function TelaDoLichess({ id }: { id: string | null }) {
  const [acesso, setAcesso] = useState<Acesso | null>(lerAcesso);
  const [entrando, setEntrando] = useState(!acesso);
  const [erro, setErro] = useState('');
  useEffect(() => {
    terminarEntrada()
      .then((novo) => novo && setAcesso(novo))
      .catch((e: unknown) => setErro(textoDe(e)))
      .finally(() => setEntrando(false));
  }, []);

  if (id && acesso) return <Partida key={id} id={id} acesso={acesso} />;
  return (
    <div className="pagina jogar">
      <header>
        <p>
          <a href="#/jogar">Jogar</a>
        </p>
        <h1>Jogar no Lichess</h1>
      </header>
      {entrando ? (
        <p>Entrando</p>
      ) : acesso ? (
        <Procurar
          acesso={acesso}
          aoSair={(motivo) => {
            setAcesso(null);
            setErro(motivo);
          }}
        />
      ) : (
        <>
          <p>
            Você joga aqui, com a sua conta do Lichess, contra quem estiver lá. O Lichess pede a sua
            autorização, e a senha nunca passa por este app.
          </p>
          <p>
            Durante a partida, o professor, a análise, os treinos, as aulas e os livros deste app
            ficam fechados. O Lichess proíbe qualquer ajuda e fecha contas por isso.
          </p>
          <button type="button" className="b forte" onClick={() => void irAoLichess()}>
            Conectar ao Lichess
          </button>
          <p role="alert" className="erro">
            {erro}
          </p>
          <p className="suave">
            Este app não é do Lichess. O acesso fica só neste aparelho, permite apenas jogar, e você
            pode desligar quando quiser.
          </p>
        </>
      )}
    </div>
  );
}

function Procurar({ acesso, aoSair }: { acesso: Acesso; aoSair: (motivo: string) => void }) {
  const emJogo = useEmJogo();
  const [ritmo, setRitmo] = useState(PERMITIDOS[0]?.id);
  const [valendo, setValendo] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [erro, setErro] = useState('');
  const busca = useRef<AbortController | null>(null);
  useEffect(() => () => busca.current?.abort(), []);

  const comecar = async () => {
    const escolhido = PERMITIDOS.find((r) => r.id === ritmo);
    if (!escolhido) return;
    const esta = new AbortController();
    busca.current = esta;
    setBuscando(true);
    setErro('');
    try {
      const jogo = await procurar(acesso, {
        ritmo: escolhido.ritmo,
        valendo,
        signal: esta.signal,
      });
      irPara(`lichess/${jogo}`);
    } catch (e) {
      if (esta.signal.aborted) return;
      if (e instanceof FalhaDoLichess && e.tipo === 'acesso') return aoSair(e.message);
      setErro(textoDe(e));
      setBuscando(false);
    }
  };
  if (emJogo) {
    return (
      <p>
        Você já está em uma partida. <a href={`#/${emJogo}`}>Voltar ao jogo</a>
      </p>
    );
  }
  if (buscando) {
    return (
      <>
        <p role="status">Procurando alguém. Deixe esta tela aberta.</p>
        <button
          type="button"
          className="b"
          onClick={() => {
            busca.current?.abort();
            setBuscando(false);
          }}
        >
          Parar de procurar
        </button>
      </>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void comecar();
      }}
    >
      <p>
        Conectado como <b>{acesso.nome}</b>.
      </p>
      <fieldset>
        <legend className="titulo">Tempo</legend>
        <div className="opcoes">
          {PERMITIDOS.map((r) => (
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
        <p className="suave">O Lichess não aceita partidas mais curtas em outros apps.</p>
      </fieldset>
      <label className="opcao">
        <input type="checkbox" checked={valendo} onChange={(e) => setValendo(e.target.checked)} />
        Valendo rating no Lichess
      </label>
      <div className="atalhos">
        <button type="submit" className="b forte grande">
          Procurar partida
        </button>
        <button
          type="button"
          className="b"
          onClick={() => void sairDoLichess(acesso).then(() => aoSair(''))}
        >
          Desconectar
        </button>
      </div>
      <p role="alert" className="erro">
        {erro}
      </p>
    </form>
  );
}

function Partida({ id, acesso }: { id: string; acesso: Acesso }) {
  const [aberta, setAberta] = useState<{ controle: ControleDaSala; rating: number }>();
  const [erro, setErro] = useState('');
  useEffect(() => {
    const jogo = new JogoNoLichess(acesso, id);
    let vale = true;
    jogo.abrir().then(
      (sala: Sala) => {
        if (!vale) return;
        const cor = ladoDe(sala, acesso.id);
        if (!cor) return setErro('Você não está nesta partida.');
        const rival: Cor = cor === 'white' ? 'black' : 'white';
        setAberta({
          controle: new ControleDaSala({ sala, atraso: 0 }, acesso.id, jogo.apoio),
          rating: jogo.rating(rival),
        });
      },
      (e: unknown) => {
        if (!vale) return;
        // Partida que o Lichess não deixa abrir aqui não pode deixar o app fechado para sempre.
        if (e instanceof FalhaDoLichess && e.tipo !== 'rede') marcarEmJogo(null);
        setErro(textoDe(e));
      },
    );
    return () => {
      vale = false;
      jogo.fechar();
    };
  }, [id, acesso]);
  if (erro) {
    return (
      <div className="pagina">
        <h1>Partida no Lichess</h1>
        <p role="alert">{erro}</p>
        <div className="atalhos">
          <button type="button" className="b forte" onClick={() => location.reload()}>
            Tentar de novo
          </button>
          <a className="b" href={`https://lichess.org/${id}`}>
            Abrir no Lichess
          </a>
        </div>
      </div>
    );
  }
  if (!aberta) return <p className="pagina">Abrindo a partida</p>;
  return (
    <Mesa
      controle={aberta.controle}
      rota={`lichess/${id}`}
      registro={{ id: `lichess-${id}`, site: 'lichess', rating: aberta.rating }}
    />
  );
}
