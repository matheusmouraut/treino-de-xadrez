/** No lugar de qualquer ajuda enquanto há partida contra uma pessoa. */
export function Fechado({ sala }: { sala: string }) {
  return (
    <div className="pagina esperando">
      <h1>Fechado durante a partida</h1>
      <p>
        Você está jogando com uma pessoa. O professor, a análise, os treinos, as aulas e os livros
        voltam quando a partida acabar.
      </p>
      <a className="b forte" href={`#/sala/${sala}`}>
        Voltar ao jogo
      </a>
    </div>
  );
}
