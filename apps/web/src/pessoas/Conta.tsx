import type { User } from '@supabase/supabase-js';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { banco } from '../dados/banco.ts';
import { useEmJogo } from './configuracao.ts';
import {
  apagarConta,
  entrarComCodigo,
  Falhou,
  pedirCodigo,
  quemSou,
  sair,
  servidor,
} from './servidor.ts';
import { ligarSincronia, OutraConta, sincronizar } from './sincronia.ts';

const textoDe = (e: unknown) =>
  e instanceof OutraConta
    ? 'Este aparelho tem dados de outra conta. Entre nela, ou apague tudo no Perfil antes.'
    : e instanceof Falhou
      ? e.message
      : 'Algo falhou. Tente de novo.';

export function Conta() {
  const [eu, setEu] = useState<User | null>();
  useEffect(() => {
    void quemSou().then(setEu);
    const { data } = servidor.auth.onAuthStateChange((_, sessao) => setEu(sessao?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  const emJogo = useEmJogo();
  return (
    <div className="pagina">
      <header>
        <p>
          <a href="#/perfil">Perfil</a>
        </p>
        <h1>Conta</h1>
      </header>
      {eu === undefined ? (
        <p>Abrindo</p>
      ) : emJogo ? (
        <p>
          Termine a partida antes de mexer na conta. <a href={`#/sala/${emJogo}`}>Voltar ao jogo</a>
        </p>
      ) : eu && !eu.is_anonymous ? (
        <Minha eu={eu} />
      ) : (
        <Entrar />
      )}
    </div>
  );
}

function Entrar() {
  const [email, setEmail] = useState('');
  const [codigo, setCodigo] = useState('');
  const [aceito, setAceito] = useState(false);
  const [mandado, setMandado] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const fazer = async (tarefa: () => Promise<void>) => {
    setOcupado(true);
    setErro('');
    try {
      await tarefa();
    } catch (e) {
      setErro(textoDe(e));
    } finally {
      setOcupado(false);
    }
  };
  return (
    <>
      <p>
        O app funciona inteiro sem conta. Com ela, o que você tem neste aparelho vai para o servidor
        e aparece nos outros em que você entrar.
      </p>
      <form
        className="importar"
        onSubmit={(e) => {
          e.preventDefault();
          void fazer(async () => {
            if (!mandado) {
              await pedirCodigo(email.trim());
              setMandado(true);
            } else {
              await entrarComCodigo(email.trim(), codigo.trim());
              ligarSincronia();
            }
          });
        }}
      >
        <label className="entrada">
          <span>E-mail</span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            disabled={mandado}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        {mandado ? (
          <label className="entrada">
            <span>Código que chegou no e-mail</span>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\s*\d{6}\s*"
              required
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
            />
          </label>
        ) : (
          <label className="opcao">
            <input
              type="checkbox"
              required
              checked={aceito}
              onChange={(e) => setAceito(e.target.checked)}
            />
            Aceito guardar no servidor o meu e-mail e o que está listado abaixo
          </label>
        )}
        <button type="submit" className="b forte" disabled={ocupado}>
          {ocupado ? 'Um momento' : mandado ? 'Entrar' : 'Receber o código'}
        </button>
        {mandado && (
          <button
            type="button"
            className="b"
            onClick={() => {
              setMandado(false);
              setCodigo('');
              setErro('');
            }}
          >
            Usar outro e-mail
          </button>
        )}
        <p role="alert" className="erro">
          {erro}
        </p>
      </form>
      <Guardado />
    </>
  );
}

function Guardado() {
  return (
    <section aria-labelledby="guardado">
      <h2 id="guardado">O que vai para o servidor</h2>
      <ul className="lista curta">
        <li>Seu e-mail, só para entrar.</li>
        <li>Partidas, treinos, revisão, repertório, linhas e as respostas da conversa inicial.</li>
        <li>Onde você parou nos livros e o que marcou, com as suas anotações.</li>
      </ul>
      <p className="suave">
        Não vão: os arquivos que você abriu na biblioteca e as análises do motor. Você pode baixar
        tudo e apagar a conta quando quiser.
      </p>
    </section>
  );
}

const hora = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

function Minha({ eu }: { eu: User }) {
  const conta = useLiveQuery(() => banco.conta.get('eu'), []);
  const [estado, setEstado] = useState<'parado' | 'indo'>('indo');
  const [erro, setErro] = useState('');
  const dialogo = useRef<HTMLDialogElement>(null);
  const agora = async () => {
    setEstado('indo');
    setErro('');
    try {
      await sincronizar();
    } catch (e) {
      setErro(textoDe(e));
    }
    setEstado('parado');
  };
  useEffect(() => {
    sincronizar()
      .catch((e: unknown) => setErro(textoDe(e)))
      .finally(() => setEstado('parado'));
  }, []);
  return (
    <>
      <p>
        Você entrou como <b>{eu.email}</b>.
      </p>
      <p role="status">
        {estado === 'indo'
          ? 'Sincronizando'
          : conta?.quando
            ? `Em dia desde ${hora.format(conta.quando)}.`
            : 'Ainda não sincronizou.'}
      </p>
      {!!conta?.grandes && (
        <p>{conta.grandes} registros são grandes demais e ficam só neste aparelho.</p>
      )}
      <p role="alert" className="erro">
        {erro}
      </p>
      <div className="atalhos">
        <button
          type="button"
          className="b forte"
          disabled={estado === 'indo'}
          onClick={() => void agora()}
        >
          Sincronizar agora
        </button>
        <button type="button" className="b" onClick={() => void sair()}>
          Sair da conta
        </button>
        <button type="button" className="b" onClick={() => dialogo.current?.showModal()}>
          Apagar a conta
        </button>
      </div>
      <p className="suave">
        Sair não apaga nada deste aparelho. Para baixar os seus dados, use{' '}
        <a href="#/perfil">Seus dados</a>, no Perfil.
      </p>
      <Guardado />
      <dialog ref={dialogo} className="menu" aria-labelledby="apagar-conta">
        <form method="dialog">
          <h2 id="apagar-conta">Apagar a conta?</h2>
          <p>
            O servidor apaga o seu e-mail e tudo o que guardou. O que está neste aparelho fica. Nas
            partidas com outras pessoas, elas continuam com os lances, sem o seu nome.
          </p>
          <button className="b">Manter</button>
          <button
            className="b forte"
            onClick={() =>
              void apagarConta()
                .then(() =>
                  banco.transaction('rw', 'conta', 'conhecidos', async () => {
                    // Sem conta, este aparelho pode começar outra do zero.
                    await Promise.all([banco.conta.clear(), banco.conhecidos.clear()]);
                  }),
                )
                .catch((e: unknown) => setErro(textoDe(e)))
            }
          >
            Apagar a conta
          </button>
        </form>
      </dialog>
    </>
  );
}
