# Fase 8: pessoas

Começou em 23/12/2026. O dono escolheu o Supabase.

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
| Jogar no Lichess de dentro do app | A fazer |

## Custo e limites

Conferido no site do Supabase em 23/12/2026. O plano grátis custa US$ 0 e dá 500 MB de banco, 50 mil usuários por mês, 200 conexões ao vivo e 2 projetos ativos. Ele para depois de uma semana sem uso e não faz cópia de segurança. O pago começa em US$ 25 por mês. O e-mail embutido manda 2 mensagens por hora em qualquer plano: para abrir ao público é preciso um serviço de e-mail próprio.

## Decisões

- **Nada aparece sem servidor.** Sem o endereço do Supabase na configuração, as telas de conta e de partida por link não existem no app.
- **O servidor decide.** O navegador só pede: lance, empate, desistência. Regras, relógio e vez são conferidos em uma função, e ninguém escreve direto na partida.
- **Toda partida entre pessoas tem relógio.** Partida de dias deixaria a ajuda bloqueada por dias.
- **O que a trava garante e o que não garante.** O motor deste app roda no aparelho. O servidor não tem ajuda para dar, e o app fecha as telas de ajuda enquanto a partida corre. Nada impede alguém de abrir outro programa ao lado.
- **Sincronização por registro.** Evento só se soma, nunca se troca. Livros da pessoa e análises do motor não sobem: os primeiros são privados e grandes, e as segundas se refazem.
