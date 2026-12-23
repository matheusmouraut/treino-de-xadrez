import { useEffect, useState } from 'react';
import { relogioLegivel } from '../textos.ts';
import { apoioDaSala } from './acompanhar.ts';
import { ControleDaSala } from './controle.ts';
import { CampoDoNome } from './Convidar.tsx';
import { Mesa } from './Mesa.tsx';
import { guardarNome, lerNome } from './nome.ts';
import { type Convite, entrarSeFaltar, Falhou, mandar, verSala, type Vista } from './servidor.ts';

type Aberta =
  | { tipo: 'abrindo' }
  | { tipo: 'convite'; convite: Convite }
  | { tipo: 'dentro'; vista: Vista; eu: string }
  | { tipo: 'erro'; texto: string };

export function TelaDaSala({ id }: { id: string }) {
  const [aberta, setAberta] = useState<Aberta>({ tipo: 'abrindo' });
  const [vez, setVez] = useState(0);
  useEffect(() => {
    let vale = true;
    const abrir = async (): Promise<Aberta> => {
      const eu = await entrarSeFaltar();
      const r = await verSala(id);
      return 'convite' in r
        ? { tipo: 'convite', convite: r.convite }
        : { tipo: 'dentro', vista: r, eu };
    };
    abrir().then(
      (a) => vale && setAberta(a),
      (e: unknown) =>
        vale &&
        setAberta({
          tipo: 'erro',
          texto: e instanceof Falhou ? e.message : 'Não consegui abrir a partida.',
        }),
    );
    return () => {
      vale = false;
    };
  }, [id, vez]);

  if (aberta.tipo === 'abrindo') return <p className="pagina">Abrindo a partida</p>;
  if (aberta.tipo === 'erro') {
    return (
      <div className="pagina">
        <h1>Partida por link</h1>
        <p role="alert">{aberta.texto}</p>
        <div className="atalhos">
          <button type="button" className="b forte" onClick={() => setVez(vez + 1)}>
            Tentar de novo
          </button>
          <a className="b" href="#/jogar">
            Ir para Jogar
          </a>
        </div>
      </div>
    );
  }
  if (aberta.tipo === 'convite') {
    return (
      <Aceitar
        convite={aberta.convite}
        aoAceitar={async (nome) => {
          const eu = await entrarSeFaltar();
          const vista = await mandar(id, { tipo: 'entrar', nome });
          setAberta({ tipo: 'dentro', vista, eu });
        }}
      />
    );
  }
  return <Dentro id={id} vista={aberta.vista} eu={aberta.eu} />;
}

function Dentro({ id, vista, eu }: { id: string; vista: Vista; eu: string }) {
  const [controle] = useState(() => new ControleDaSala(vista, eu, apoioDaSala));
  return (
    <Mesa
      controle={controle}
      rota={`sala/${id}`}
      registro={{ id, site: 'amigo', rating: 0 }}
      revanche
    />
  );
}

function Aceitar(props: { convite: Convite; aoAceitar: (nome: string) => Promise<void> }) {
  const { de, cor, ritmo } = props.convite;
  const [nome, setNome] = useState(lerNome);
  const [erro, setErro] = useState('');
  const [entrando, setEntrando] = useState(false);
  const aceitar = async () => {
    setEntrando(true);
    guardarNome(nome);
    try {
      await props.aoAceitar(nome);
    } catch (e) {
      setErro(e instanceof Falhou ? e.message : 'Não consegui entrar.');
      setEntrando(false);
    }
  };
  return (
    <div className="pagina">
      <h1>Convite para jogar</h1>
      <p>
        {de ?? 'Alguém'} chamou você para uma partida de {relogioLegivel(ritmo.base)}
        {ritmo.acrescimo > 0 && `, com ${ritmo.acrescimo / 1000} segundos por lance`}. Você joga de{' '}
        {cor === 'white' ? 'brancas' : 'pretas'}.
      </p>
      <form
        className="importar"
        onSubmit={(e) => {
          e.preventDefault();
          void aceitar();
        }}
      >
        <CampoDoNome nome={nome} aoMudar={setNome} />
        <button type="submit" className="b forte" disabled={entrando}>
          {entrando ? 'Entrando' : 'Aceitar e jogar'}
        </button>
        <p role="alert" className="erro">
          {erro}
        </p>
      </form>
    </div>
  );
}
