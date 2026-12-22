# Boas práticas: documento reutilizável

Este arquivo não é específico de um projeto. É o padrão que vale para **toda aplicação nova**. Copie para o próximo projeto, ajuste o que for de domínio e mantenha o resto. Quando o CLAUDE.md ou o prompt do projeto disser algo diferente, o do projeto vale.

---

## Parte 1: como montar um projeto para trabalhar com agente

### Os quatro arquivos da raiz

Todo projeto começa com quatro documentos antes de qualquer código. Escrever esses quatro leva uma tarde e economiza semanas de retrabalho, porque é neles que as decisões ficam registradas em vez de se perderem no meio da conversa.

| Arquivo | Quem lê | O que define |
|---|---|---|
| `CLAUDE.md` | O agente de código | Como trabalhar: regras, idioma, testes, o que nunca fazer sem perguntar |
| `DESIGN.md` | O agente ao criar interface | Como o produto se parece: cores, tipografia, componentes, o que nunca fazer |
| `docs/PRD.md` | Todo mundo | O que o produto é e para quem |
| `docs/ARQUITETURA.md` | O agente e você daqui a seis meses | As decisões técnicas, com o motivo e a alternativa descartada |

O `DESIGN.md` é um documento em markdown que o agente lê para gerar interface consistente. Markdown é o formato que o modelo lê melhor, e não precisa de ferramenta nenhuma.

### Nove seções do DESIGN.md

1. Tema visual e atmosfera: humor, densidade, filosofia
2. Paleta e papéis: nome semântico, hex, onde usa
3. Tipografia: famílias e hierarquia completa
4. Componentes: botão, cartão, campo, navegação, com estados
5. Layout: escala de espaçamento, grade, respiro
6. Profundidade: sombra e hierarquia de superfície
7. O que fazer e o que nunca fazer
8. Responsivo: pontos de quebra, alvo de toque
9. Guia rápido para o agente: referência de cor e frases prontas

A seção 7 é a que mais trabalha. É lá que você impede o agente de cair no padrão.

### Documentação do projeto

- Contém só o que é do projeto. Assunto que apareceu na conversa não vira seção do documento.
- Sem decisão "registrada na conversa", sem frase do tipo "aprovado pela coordenação", sem suposição não confirmada.
- Sem tique de texto de IA: "regra de ouro", "por que essa ordem", seções que explicam a própria estrutura.
- Em vez de "ver a página X", diga o que a coisa é.

### Regras de conversa

- **Autonomia definida pelo projeto.** Se o prompt do projeto pede execução autônoma, o agente executa e só para no que exige você (login, credencial, decisão de produto, custo). Sem essa definição: proponha, espere, execute.
- **Uma fase por vez.** Termine, mostre, siga.
- **Peça discordância explicitamente.** "Discorde de mim onde fizer sentido" muda a qualidade da resposta.
- **Nunca inventar.** Faltou dado, pergunta. Campo pedagógico, jurídico ou de negócio não é preenchido por invenção: fica marcado `// FALTA CONTEUDO`.
- **Diário de fase.** Ao fechar uma etapa, registrar o que ficou pronto, o que mudou e o que ficou pendurado (em `docs/ESTADO.md` ou `docs/diario/fase-N.md`). A próxima sessão lê isso em vez de reler o código.

### Skills

Uma skill é uma pasta com um `SKILL.md` que ensina o agente a fazer uma tarefa recorrente do seu jeito. Vale a pena quando a tarefa se repete e tem detalhe que você sempre precisa corrigir.

- Frontmatter com `name` e `description`. A descrição é o que decide se a skill é acionada: escreva os gatilhos reais, não uma frase bonita.
- Conteúdo curto. Detalhe longo vai em arquivo separado, referenciado; o agente lê quando precisar.
- Uma skill faz uma coisa.
- Candidatos típicos: criar módulo do domínio, escrever migração no seu padrão, gerar componente seguindo o DESIGN.md, revisar PR pela sua régua.

### Economia de contexto

Projeto longo esbarra em orçamento de token, não em capacidade. O que funciona:

- Ler o arquivo certo, não varrer a pasta.
- `rtk`, um proxy de linha de comando que comprime a saída de `git`, `ls`, testes e build antes de chegar ao agente.
- Fechar fase com resumo escrito.
- Não pedir refatoração ampla no mesmo turno de uma funcionalidade nova.

---

## Parte 2: interface que não parece gerada

Existe um sotaque reconhecível de interface feita por IA. Não é feio; é genérico, e aparece igual em qualquer assunto. Se o seu projeto não escolher, o padrão escolhe por ele.

### Os padrões que denunciam

1. Fundo creme quente com serifada de alto contraste e acento terracota ou laranja.
2. Fundo quase preto com um único acento verde-ácido ou vermelhão.
3. Layout de jornal: filete fino, raio zero, colunas densas.
4. Kit de cartões SaaS: tudo picado em cartões idênticos, um raio só para tudo, a mesma sombra cinza embaixo de cada um, gradiente como enfeite, grade de cartões com ícone + título + frase.
5. Cromo de template que aparece em qualquer assunto: rótulo em caixa alta espaçada acima de todo título, metadados unidos por ponto do meio, "PALAVRA, fragmento" com travessão, preto falso `#0B0B0B`, monoespaçada em rótulo pequeno, seta `→` no fim de texto de botão.
6. Badge com fundo e texto da mesma cor em tons diferentes (verde claro com texto verde escuro, e assim por diante).

Qualquer um desses é legítimo se o projeto pedir. O problema é usá-los por inércia.

### Estados

Estado (ativo, pausado, erro, enviado) se mostra com ponto colorido e texto neutro, ou com ícone que tem significado. Não com pílula colorida.

### Ícones

**Não use biblioteca de ícones genérica.** Lucide, Feather, Heroicons e companhia são o sotaque padrão (o shadcn/ui vem com Lucide: troque). Três caminhos melhores:

1. **Conjunto próprio.** Grade de 24, traço definido, pontas arredondadas ou retas conforme a marca, variante preenchida para ativo. Trinta ícones cobrem um produto inteiro.
2. **Família com personalidade forte**, se não houver tempo para desenhar: Phosphor nos pesos fill ou duotone, Material Symbols Rounded. Escolha um peso e não misture.
3. **Ícone que é o objeto.** Em produto de domínio físico ou com marcas conhecidas, o ícone é a silhueta do objeto ou o logo oficial, não um símbolo abstrato.

Ícone sozinho só em ação universal e sempre no mesmo lugar. O resto leva rótulo.

### Tipografia

- Uma ou duas famílias. Se duas, claramente distintas.
- Escala explícita, com peso e entrelinha decididos.
- Sentence case. Caixa alta espaçada em rótulo é tique.
- Não destaque uma palavra do título em outra cor ou em itálico serifado.
- Linha abaixo de 80 caracteres.
- Números tabulares onde há valores lado a lado.
- Escolha deliberada, não a fonte que você usaria em qualquer projeto.

### Profundidade

Sombra cinza borrada em tudo é preguiça. Alternativas com significado:

- **Borda inferior sólida**, para produto tátil ou infantil. Parece plástico, afunda ao clicar.
- **Borda de 1px e nada mais**, para ferramenta densa.
- **Superfície mais clara sobre fundo escuro**, sem sombra nenhuma.
- Sombra só no que está de fato flutuando: modal, menu aberto, item sendo arrastado.

### Estrutura

Filete, borda, numeração e rótulo codificam informação. `01 / 02 / 03` só se for sequência de verdade. Raio diferente por hierarquia, não um raio para tudo.

### Movimento

Movimento responde a ação. Entrada por fade-and-slide ao rolar e hover que cresce em cada cartão são o padrão genérico. Um momento orquestrado vale mais que efeito espalhado. Respeite `prefers-reduced-motion`.

### Gaste a ousadia num lugar só

Um elemento é o memorável; o resto fica quieto. Antes de entregar, tire um acessório.

---

## Parte 3: escrita

Palavra em interface existe para facilitar o uso, não para enfeitar.

- **Voz ativa.** O botão diz o que acontece: "Salvar alterações", não "Enviar".
- **Nome constante.** Se o botão diz "Publicar", o aviso depois diz "Publicado".
- **Linguagem do usuário, não do sistema.** Ele gerencia notificações, não configura webhook.
- **Erro explica e resolve.** Nunca pede desculpa, nunca é vago.
- **Tela vazia é convite**, não lamento.
- **Cada elemento faz um trabalho.** Se o subtítulo repete o título, corte o subtítulo. Texto que explica a própria tela ("Aqui você pode ver...") sai.
- **Sem travessão** em texto de interface.
- Sentence case, sem enchimento, tom combinando com quem lê.

### Vícios de linguagem a evitar em texto e documentação

- Aposto entre travessões no meio da frase.
- "Não é X, é Y" como estrutura recorrente.
- Dois-pontos seguido de revelação.
- Aspas em volta de termo inventado.
- "Vale notar", "é importante ressaltar", "em suma".
- Advérbio que não acrescenta: "simplesmente", "basicamente", "literalmente".
- Frase que anuncia o que vai dizer em vez de dizer.

---

## Parte 4: código

### Estrutura

- **Núcleo sem framework.** A lógica de domínio numa pasta que não importa React, não importa Next, não conhece banco. É isso que deixa testar barato e trocar de interface depois.
- **Uma coisa nova = um arquivo novo.** Se adicionar um item do catálogo exigiu mexer no motor, falta campo no schema. Conserte o schema.
- **Fronteira validada.** Dado que vem de fora (banco, arquivo, URL, API) passa por validação de schema na entrada. Depois disso, confie no tipo.
- Arquivo passando de 300 linhas costuma ser dois conceitos.

### TypeScript

`strict: true`. Sem `any`, sem `@ts-ignore`. Tipo de domínio mora junto do domínio.

### Testes

Teste o que quebra em silêncio: invariantes, conversões de ida e volta, regras de negócio, geração de artefato, isolamento entre usuários. Não teste renderização de componente sem lógica. Nome do teste descreve o comportamento em português.

### Nomes

Escolha um idioma para o domínio e não misture. Português no domínio funciona bem quando o produto é em português, desde que as convenções de framework fiquem como são. Mantenha um glossário e atualize antes de usar termo novo.

### Integrações externas

Nenhum endpoint, parâmetro ou assinatura escrito de memória. Confirme na documentação oficial e registre o que foi confirmado, com link e data. Toda chamada externa tem timeout, retry só para erro transitório e erro tipado.

### Banco

Padrões que já se provaram e não se negocia:

1. `GRANT` antes de `RLS`. Grant por coluna quando o usuário não pode escrever tudo.
2. Soft delete com coluna de data de exclusão (`deletado_em` ou `deleted_at`, conforme o idioma do projeto), nunca `DELETE` em dado de usuário.
3. `security definer` sempre com `set search_path = ''` e schema explícito.
4. Índice em toda chave estrangeira.
5. Migração versionada, nome com data ou número e verbo.
6. Chave de serviço nunca no cliente.
7. Sistema multiusuário: FK composta com o id do dono (workspace, organização) para impedir referência cruzada, e teste automatizado com dois usuários para cada tabela nova.
8. Segredo de usuário (chave de API, token) em cofre (Supabase Vault ou equivalente), nunca em coluna de texto.

### Git

Branch por fase. Commit pequeno, mensagem no imperativo. Commit e push automáticos só quando o prompt do projeto autorizar; sem essa autorização, quem decide é você.

---

## Parte 5: checagem antes de entregar

- A interface poderia ser de outro produto? Se sim, falta escolha.
- Tem biblioteca de ícone genérica? Tire.
- Tem badge de fundo e texto da mesma cor? Tire.
- Tem a mesma sombra cinza em tudo? Tire.
- Tem rótulo em caixa alta espaçada? Tire.
- Tem travessão ou texto explicando a própria tela? Tire.
- Algum texto pede desculpa ou não diz o que fazer?
- Funciona no teclado? O foco aparece?
- Funciona em 360px de largura?
- Alguém de fora entende o que a tela faz em cinco segundos?
- A decisão técnica está registrada com o motivo, ou só está no código?

---

## Parte 6: acréscimos deste projeto

Só o que a especificação pede e as partes anteriores não cobrem.

### Trabalho por fase

- Cada fase começa com o plano em `docs/fases/fase-N.md` e termina com o que funciona, como testar e o que ficou pendente.
- Botão, aba ou tela que ainda não funciona não aparece no app.
- Rating, estatística, biografia, citação, partida e trecho de livro têm fonte registrada.
- Antes de instalar uma dependência, conferir versão e licença e atualizar `LICENSES.md`.
- Decisão tomada vai para `docs/decisoes.md`. Decisão cara de desfazer é perguntada antes.
- Commits pequenos, com mensagem em português.

### Interface

- O tabuleiro fica fixo na largura total do celular. Nada muda de lugar quando o texto chega.
- Classe do lance com símbolo e palavra, nunca só por cor.
- Contraste AA, alvo de toque de 44 px, claro e escuro com o mesmo cuidado.
- Toda tela tem os estados vazio, carregando, sem internet, erro e muito conteúdo, e funciona em 360 px.
- Sem elogio automático, confete, ofensiva diária ou notificação insistente.
- Não copiar marca, cores, peças, sons, textos ou nomes de recursos do Chess.com, do Lichess ou do Chessable.

### Testes

- Perft até profundidade 4 nas posições conhecidas.
- Exercício, linha de abertura e final validados por código na importação.
- Cada detector de fatos com casos positivos e negativos.
- Testes de tela em jogar, revisar partida, revisar cartões e repertório.
- Capturas em 360, 412, 768 e 1280 px, clara e escura, conferidas a cada fase.

### Uso do Claude Code

- `packages/core` não importa React, rede nem navegador. O lint barra.
- Rodar `pnpm verificar` e `pnpm test:tela` antes de fechar uma fase.
