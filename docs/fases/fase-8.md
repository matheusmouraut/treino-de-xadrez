# Fase 8: pessoas

Começou em 23/12/2026. O código terminou no mesmo dia. Falta ligar o servidor na nuvem. O dono escolheu o Supabase.

## Pronto quando

1. Duas pessoas jogam por link, com relógio no servidor, e quem cai volta para a mesma posição e o mesmo tempo.
2. Durante a partida contra uma pessoa, a ajuda do app fica bloqueada.
3. Quem cria conta leva o que já tem no aparelho e continua em outro.

## Entregas

| Entrega | Situação |
|---|---|
| Regras da sala: lances, relógio, empate, desistência e revanche decididos no servidor | Pronta |
| Partida por link, sem cadastro, com volta depois de cair | Pronta |
| Ajuda bloqueada enquanto há partida contra pessoa | Pronta |
| Conta por e-mail e sincronização entre aparelhos | Pronta |
| Baixar os dados e apagar a conta | Pronta |
| Jogar no Lichess de dentro do app | Pronta, testada contra um Lichess de mentira |

## Custo e limites

Conferido no site do Supabase em 23/12/2026. O plano grátis custa US$ 0 e dá 500 MB de banco, 50 mil usuários por mês, 200 conexões ao vivo e 2 projetos ativos. Ele para depois de uma semana sem uso e não faz cópia de segurança. O pago começa em US$ 25 por mês. O e-mail embutido manda 2 mensagens por hora em qualquer plano: para abrir ao público é preciso um serviço de e-mail próprio.

## Decisões

- **Nada aparece sem servidor.** Sem o endereço do Supabase na configuração, as telas de conta e de partida por link não existem no app.
- **O servidor decide.** O navegador só pede: lance, empate, desistência. Regras, relógio e vez são conferidos em uma função, e ninguém escreve direto na partida.
- **Toda partida entre pessoas tem relógio.** Partida de dias deixaria a ajuda bloqueada por dias.
- **O que a trava garante e o que não garante.** O motor deste app roda no aparelho. O servidor não tem ajuda para dar, e o app fecha as telas de ajuda enquanto a partida corre. Nada impede alguém de abrir outro programa ao lado.
- **Sincronização por registro.** Evento só se soma, nunca se troca. Livros da pessoa e análises do motor não sobem: os primeiros são privados e grandes, e as segundas se refazem.
- **No Lichess, só de rápida para cima.** É a regra da Board API para quem joga por outro app. A autorização pede só a permissão de jogar, e a chave fica no aparelho. Conferido na documentação em 23/12/2026.
- **O mesmo tabuleiro para as duas.** A partida do Lichess vira uma sala nossa ao chegar, e a trava, a volta depois de cair e a gravação valem igual.

## Resumo

1. **Partida por link: cumprido no servidor local.** Dois navegadores jogam até o mate, um deles cai e volta, os lados trocam na revanche.
2. **Ajuda bloqueada: cumprido.** Só continuam abertas as telas de jogar, perfil, aparência e conta, também depois de recarregar.
3. **Conta: cumprido no servidor local.** O que estava em um aparelho apareceu no outro, e apagar a conta apagou.

`pnpm test:servidor` repete tudo isso, aqui e no GitHub, contra um Supabase local.

## Para ligar na nuvem

1. Criar o projeto no Supabase, em São Paulo. A região não muda depois.
2. Aplicar a configuração, a migração e a função que estão em `supabase/`.
3. Pôr `SUPABASE_URL` e `SUPABASE_CHAVE`, a chave pública, nas variáveis do repositório no GitHub. A publicação seguinte mostra as telas.
4. Antes de divulgar as contas, contratar um serviço de e-mail. A partida por link não depende dele.

## Fora desta fase

- Clubes, torneios e turmas.
- Achar rival sozinho nas partidas do app: com pouca gente, a fila ficaria vazia. Para isso existe o Lichess.
- Registro com mais de 60 mil caracteres não sobe para a conta. A tela da conta avisa quantos são.
