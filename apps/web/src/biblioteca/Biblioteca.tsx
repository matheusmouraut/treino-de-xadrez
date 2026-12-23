import { ESTANTE } from '@xadrez/content';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { banco } from '../dados/banco.ts';
import { irPara } from '../rotas.ts';
import { Miniatura } from '../tabuleiro/Tabuleiro.tsx';
import { contar } from '../textos.ts';
import {
  buscarConceitos,
  buscarNosLivros,
  buscarPosicao,
  type PosicaoAchada,
  type TrechoAchado,
} from './busca.ts';
import { enderecoDa, idProprio } from './dados.ts';
import { ErroDeArquivo, lerArquivo } from './importar/index.ts';
import { Trecho } from './Trecho.tsx';

export function Biblioteca({ busca }: { busca: string }) {
  const [pergunta, setPergunta] = useState(busca);
  return (
    <div className="pagina biblioteca">
      <header>
        <p>
          <a href="#/estudar">Estudar</a>
        </p>
        <h1>Biblioteca</h1>
      </header>
      <form
        className="procurar"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          const limpa = pergunta.trim();
          irPara(limpa ? `biblioteca/busca/${encodeURIComponent(limpa)}` : 'biblioteca');
        }}
      >
        <label className="entrada">
          Pergunte aos livros
          <input
            type="search"
            enterKeyHint="search"
            value={pergunta}
            onChange={(e) => setPergunta(e.target.value)}
            placeholder="Por exemplo: como criar um peão passado"
          />
        </label>
        <button className="b forte">Procurar</button>
      </form>
      {busca ? <Resultado key={busca} pergunta={busca} /> : <Estante />}
    </div>
  );
}

function Resultado({ pergunta }: { pergunta: string }) {
  const [trechos, setTrechos] = useState<TrechoAchado[] | null>(null);
  const [falhou, setFalhou] = useState(false);
  useEffect(() => {
    let vale = true;
    buscarNosLivros(pergunta).then(
      (t) => vale && setTrechos(t),
      () => vale && setFalhou(true),
    );
    return () => {
      vale = false;
    };
  }, [pergunta]);
  const conceitos = buscarConceitos(pergunta);
  return (
    <>
      <section aria-labelledby="nos-livros">
        <h2 id="nos-livros">Nos livros</h2>
        {falhou ? (
          <p role="alert">Não consegui abrir os livros. Confira a internet.</p>
        ) : !trechos ? (
          <p>Procurando</p>
        ) : trechos.length ? (
          <ul className="trechos">
            {trechos.map((t) => (
              <Trecho key={t.id} trecho={t} pergunta={pergunta} />
            ))}
          </ul>
        ) : (
          <p>Não achei nenhum trecho sobre isso. Tente outras palavras.</p>
        )}
      </section>
      {conceitos.length > 0 && (
        <section aria-labelledby="na-enciclopedia">
          <h2 id="na-enciclopedia">Na enciclopédia</h2>
          <ul className="lista curta">
            {conceitos.map((c) => (
              <li key={c.id}>
                <a href={`#/biblioteca/conceito/${c.id}`}>
                  <span>
                    <b>{c.nome}</b>
                    <span className="suave">{c.definicao}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <a className="b" href="#/biblioteca">
        Voltar para a estante
      </a>
    </>
  );
}

function Estante() {
  const dados = useLiveQuery(async () => {
    const [leituras, marcas, meus] = await Promise.all([
      banco.leituras.toArray(),
      banco.marcas.toArray(),
      banco.meusLivros.toArray(),
    ]);
    return {
      leituras: new Map(leituras.map((l) => [l.livro, l])),
      ultima: leituras.sort((a, b) => b.quando - a.quando)[0],
      marcas: marcas.sort((a, b) => b.criada - a.criada),
      meus: meus.sort((a, b) => b.criado - a.criado),
    };
  }, []);
  if (!dados) return <p>Abrindo</p>;
  const { leituras, ultima, marcas, meus } = dados;
  const livros = [
    ...ESTANTE.map(({ ficha, secoes }) => ({
      id: ficha.id,
      titulo: ficha.titulo,
      frase: `${ficha.autor}, ${ficha.ano}. Para quem vai ${ficha.nivel}.`,
      secoes,
    })),
    ...meus.map((m) => ({
      id: m.id,
      titulo: m.titulo,
      frase: `Seu arquivo, ${m.formato.toUpperCase()}`,
      secoes: m.conteudo.secoes,
    })),
  ];
  const tituloDe = (id: string) => livros.find((l) => l.id === id);
  const parado = ultima && tituloDe(ultima.livro);
  const secaoParada = parado?.secoes.find((s) => s.id === ultima?.secao);
  return (
    <>
      {ultima && parado && secaoParada && (
        <a className="porta" href={enderecoDa(ultima.livro, ultima.secao, ultima.bloco)}>
          <span>
            <b>{secaoParada.titulo}</b>
            <span>{parado.titulo}. Você parou aqui.</span>
          </span>
          <span className="b forte">Continuar</span>
        </a>
      )}
      <section aria-labelledby="estante">
        <h2 id="estante">Livros</h2>
        <ul className="lista curta">
          {livros.map((l) => {
            const lidas = leituras.get(l.id)?.lidas.length ?? 0;
            return (
              <li key={l.id}>
                <a href={`#/biblioteca/livro/${l.id}`}>
                  <span>
                    <b>{l.titulo}</b>
                    <span className="suave">{l.frase}</span>
                    <span className="progresso">
                      {lidas > 0 && `${lidas} de `}
                      {contar(l.secoes.length, 'seção', 'seções')}
                      {lidas > 0 && ' lidas'}
                    </span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </section>
      <a className="porta" href="#/biblioteca/conceitos">
        <span>
          <b>Enciclopédia</b>
          <span>Táticas, mates, planos e finais, com aula, treino e trechos dos livros.</span>
        </span>
        <span className="b">Abrir</span>
      </a>
      <AbrirArquivo />
      {marcas.length > 0 && (
        <section aria-labelledby="marcados">
          <h2 id="marcados">O que você marcou</h2>
          <ul className="trechos">
            {marcas.map((m) => (
              <li key={m.id}>
                <a href={enderecoDa(m.livro, m.secao, m.bloco)}>
                  <span className="citado">
                    {m.texto.length > 220 ? `${m.texto.slice(0, 220)}…` : m.texto}
                  </span>
                  {m.nota && <span className="anotacao">{m.nota}</span>}
                  <span className="suave">
                    {tituloDe(m.livro)?.titulo},{' '}
                    {tituloDe(m.livro)?.secoes.find((s) => s.id === m.secao)?.titulo}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function AbrirArquivo() {
  const [estado, setEstado] = useState<{ texto: string; erro?: boolean } | null>(null);
  const abrir = async (arquivo: File | undefined) => {
    if (!arquivo) return;
    setEstado({ texto: 'Lendo o arquivo' });
    try {
      const livro = await lerArquivo(arquivo);
      const id = idProprio();
      await banco.meusLivros.add({ ...livro, id, criado: Date.now() });
      irPara(`biblioteca/livro/${id}`);
    } catch (e) {
      setEstado({
        texto:
          e instanceof ErroDeArquivo
            ? e.message
            : 'Não consegui ler. O arquivo pode estar com defeito.',
        erro: true,
      });
    }
  };
  return (
    <section aria-labelledby="meus">
      <h2 id="meus">Seus arquivos</h2>
      <p className="texto">
        Abra um PGN, EPUB ou PDF que você já tem. Ele fica só neste aparelho. No PGN, os lances e as
        variantes vão para o tabuleiro. No EPUB e no PDF, vem o texto, sem as figuras.
      </p>
      <label className="b arquivo">
        Escolher arquivo
        <input
          type="file"
          accept=".pgn,.epub,.pdf"
          onChange={(e) => {
            void abrir(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </label>
      {estado && (
        <p role={estado.erro ? 'alert' : 'status'} className={estado.erro ? 'erro' : undefined}>
          {estado.texto}
        </p>
      )}
    </section>
  );
}

export function BuscaPorPosicao({ fen }: { fen: string }) {
  const [achadas, setAchadas] = useState<PosicaoAchada[] | null>(null);
  const [falhou, setFalhou] = useState(false);
  useEffect(() => {
    let vale = true;
    buscarPosicao(fen).then(
      (a) => vale && setAchadas(a),
      () => vale && setFalhou(true),
    );
    return () => {
      vale = false;
    };
  }, [fen]);
  return (
    <div className="pagina">
      <header>
        <p>
          <a href="#/biblioteca">Biblioteca</a>
        </p>
        <h1>Posição nos livros</h1>
        <p>Procuro a mesma posição e outras com peões e peças parecidos.</p>
      </header>
      {falhou ? (
        <p role="alert">Não consegui procurar. Confira a posição e a internet.</p>
      ) : !achadas ? (
        <p>Procurando</p>
      ) : achadas.length ? (
        <ul className="lista">
          {achadas.map((p) => (
            <li key={`${p.obra.id}/${p.bloco}`}>
              <a href={enderecoDa(p.obra.id, p.secao, p.bloco)}>
                <Miniatura fen={p.fen} />
                <span>
                  <b>{p.titulo}</b>
                  <span className="suave">
                    {p.obra.titulo}, página {p.pagina}
                  </span>
                  <span className="progresso">
                    {p.igual ? 'A mesma posição' : 'Posição parecida'}
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p>Nenhum livro da estante tem esta posição nem uma parecida.</p>
      )}
      <a className="b" href={`#/analise/fen/${encodeURIComponent(fen)}`}>
        Voltar para a análise
      </a>
    </div>
  );
}
