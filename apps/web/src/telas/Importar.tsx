import { corDe, lerPgn, nomesEm, type PartidaDeFora } from '@xadrez/core';
import { type FormEvent, useState } from 'react';
import {
  buscarNoChessCom,
  buscarNoLichess,
  ErroDeImportacao,
  type Falha,
  guardarPartidas,
} from '../dados/importar.ts';

type Origem = 'chess.com' | 'lichess' | 'pgn';
const NOMES: Record<Origem, string> = {
  'chess.com': 'Chess.com',
  lichess: 'Lichess',
  pgn: 'Arquivo PGN',
};
const FALHAS: Record<Falha, string> = {
  'nao-existe': 'Esse usuário não existe no site. Confira a escrita.',
  espere: 'O site pediu para esperar. Tente de novo em um minuto.',
  'sem-rede': 'Sem internet. Um arquivo PGN funciona mesmo assim.',
  recusou: 'O site não respondeu. Tente de novo, ou baixe o PGN lá e abra aqui.',
};
const novas = (n: number) =>
  n === 0
    ? 'Nenhuma partida nova. As encontradas já estavam aqui.'
    : n === 1
      ? '1 partida importada.'
      : `${n} partidas importadas.`;

export function Importar() {
  const [origem, setOrigem] = useState<Origem>('chess.com');
  const [nome, setNome] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [recado, setRecado] = useState<{ texto: string; erro: boolean } | null>(null);
  const [arquivo, setArquivo] = useState<PartidaDeFora[] | null>(null);

  const guardar = async (partidas: PartidaDeFora[], quem: string) => {
    const quantas = partidas.filter((p) => corDe(p, quem)).length;
    if (!quantas)
      return setRecado({ texto: 'Nenhuma partida terminada para importar.', erro: true });
    setRecado({ texto: novas(await guardarPartidas(partidas, quem)), erro: false });
    setArquivo(null);
  };
  const buscar = async (evento: FormEvent) => {
    evento.preventDefault();
    const quem = nome.trim();
    if (!/^[\w-]{2,30}$/.test(quem)) {
      return setRecado({ texto: 'Escreva o nome de usuário, sem espaços.', erro: true });
    }
    setBuscando(true);
    setRecado(null);
    try {
      await guardar(await (origem === 'lichess' ? buscarNoLichess : buscarNoChessCom)(quem), quem);
    } catch (e) {
      setRecado({ texto: FALHAS[e instanceof ErroDeImportacao ? e.falha : 'recusou'], erro: true });
    } finally {
      setBuscando(false);
    }
  };
  const abrir = async (escolhido: File | undefined) => {
    if (!escolhido) return;
    const partidas = lerPgn(await escolhido.text());
    setArquivo(partidas.length ? partidas : null);
    setRecado(
      partidas.length ? null : { texto: 'Não achei partida terminada nesse arquivo.', erro: true },
    );
  };

  return (
    <div className="pagina importar">
      <h1>Importar partidas</h1>
      <p>Só partidas terminadas. Elas ficam neste aparelho e alimentam o mapa.</p>
      <fieldset>
        <legend className="titulo">De onde</legend>
        <div className="opcoes">
          {(Object.keys(NOMES) as Origem[]).map((o) => (
            <label key={o} className="opcao">
              <input
                type="radio"
                name="origem"
                checked={o === origem}
                onChange={() => {
                  setOrigem(o);
                  setRecado(null);
                }}
              />
              {NOMES[o]}
            </label>
          ))}
        </div>
      </fieldset>
      {origem === 'pgn' ? (
        <>
          <label className="entrada">
            Arquivo
            <input
              type="file"
              accept=".pgn,application/x-chess-pgn,text/plain"
              onChange={(e) => void abrir(e.target.files?.[0])}
            />
          </label>
          {arquivo && (
            <fieldset>
              <legend className="titulo">Quem é você?</legend>
              <div className="opcoes">
                {nomesEm(arquivo)
                  .slice(0, 6)
                  .map((quem) => (
                    <button
                      key={quem}
                      type="button"
                      className="b"
                      onClick={() => void guardar(arquivo, quem)}
                    >
                      {quem}
                    </button>
                  ))}
              </div>
            </fieldset>
          )}
        </>
      ) : (
        <form onSubmit={(e) => void buscar(e)}>
          <label className="entrada">
            Seu usuário no {NOMES[origem]}
            <input
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoComplete="off"
            />
          </label>
          <p className="suave">
            Busca as 20 últimas, menos bala. O nome vai só para o {NOMES[origem]}. Não peço senha.
          </p>
          <button className="b forte" disabled={buscando}>
            {buscando ? 'Buscando' : 'Buscar partidas'}
          </button>
        </form>
      )}
      <p role="status" className={recado?.erro ? 'aviso-de-erro' : ''}>
        {recado?.texto}
      </p>
      <a className={recado && !recado.erro ? 'b forte' : 'b'} href="#/perfil">
        {recado && !recado.erro ? 'Ver o mapa e analisar' : 'Voltar ao Perfil'}
      </a>
    </div>
  );
}
