# Design

Direção aprovada em 22/12/2026. Os valores estão em `packages/ui/src/temas.css`. `docs/direcoes/app.html` mostra também as telas das próximas fases.

## 1. Atmosfera

Mural de azulejo modernista com regras de xadrez. Cor chapada, forma dura, contorno grosso e um personagem com expressão. Organização familiar para quem vem do Chess.com, aparência que não se confunde com ele.

## 2. Assinaturas

| Elemento | Regra |
|---|---|
| **Peão professor** | É um peão porque também quer chegar à última casa. Cinco expressões, cada uma com função: normal, pensando (perguntou algo), alerta (há ameaça ou erro), contente (passo cumprido) e quieto (silenciado). Sem expressão de decepção com o usuário |
| **Marcha** | O progresso de um plano é um peão andando casa a casa até a promoção. Não usar barra comum |
| **Oito casas** | O domínio de uma habilidade usa oito casas. Cheia é o que já foi provado, riscada é dúvida, vazia é o que falta |
| **Azulejos** | Cada área tem um padrão tirado do movimento de uma peça: torre em segurança das peças, cavalo em tática, peão em aberturas, bispo em planos, rei em finais, dama em uso do tempo e revisão. O padrão identifica a área, não decora qualquer canto |

## 3. Cor e temas

O usuário escolhe tema, claro ou escuro, tabuleiro e peças, cada um em separado.

| Tema | Fundo | Destaque | Segundo tom |
|---|---|---|---|
| Noite (padrão) | Azul-grafite | Âmbar | Azul |
| Azulejo | Azul-cobalto | Amarelo | Azul vivo |
| Barro | Marrom | Laranja | Terracota |
| Ipê | Verde fechado | Rosa | Verde-água |
| Jabuticaba | Roxo escuro | Lima | Violeta |
| Contraste | Preto e branco | Amarelo | Cinza |

Um tema é só um conjunto de valores: `--h` e `--c` (matiz e intensidade do fundo), `--ac` e `--ac-t` (destaque e texto sobre ele), `--se` (segundo tom), `--clara` e `--escura` (casas). O resto sai de fórmula, então tema novo não mexe em componente. Nenhum componente usa cor fixa, fora o contorno `--tn` e o branco das peças.

Certo, atenção e erro (`--boa`, `--ruim`) não mudam com o tema e sempre vêm com símbolo e palavra. Todo tema passa na auditoria de contraste, em claro e escuro, em todas as telas.

## 4. Tipografia

- **Darker Grotesque**, peso 900: títulos, nomes de área e relógio. Nunca abaixo de 23 px.
- **Atkinson Hyperlegible Next**: texto. Foi desenhada para diferenciar letras parecidas.
- **Figtree**: só os algarismos do texto, porque o zero cortado da Atkinson confunde em ratings.

## 5. Componentes

- **Botão:** contorno de 2 px e borda inferior de 6 px. Ao tocar, assenta. O principal usa o destaque do tema.
- **Lista:** linhas separadas por filete de 2 px. Não embrulhar cada item em cartão.
- **Fala do professor:** balão com altura reservada. O tabuleiro nunca se move.
- **Navegação:** cada destino é uma peça. O ativo é um bloco de cor.
- **Peças:** três jogos originais: Bloco (padrão), Clássica e Geométrica.

## 6. Forma e profundidade

Raio de 3 px em controles e zero no tabuleiro, marcha, casas e azulejos. Sem sombra borrada, sem gradiente, sem vidro.

## 7. Nunca

- Azulejo atrás de texto.
- Grade de cartões iguais, ícone de biblioteca, pílula colorida de estado.
- Peão comemorando a cada acerto ou cobrando presença.
- Peça, som, texto ou nome de recurso do Chess.com, do Lichess ou do Chessable. As cores das classes de lance seguem a convenção comum (verde bom, azul único, turquesa genial, marrom teoria, amarelo impreciso, laranja erro, vermelho grave) com tons próprios, definidos em `packages/ui/src/temas.css`. A cor nunca vem sozinha: sempre com símbolo e palavra.
- Cópia de painel de artista. Os padrões são desenhados aqui, a partir do movimento das peças.

## 8. Responsivo

360, 412, 768 e 1280 px. No celular, o objetivo fica acima do tabuleiro, e o tabuleiro ocupa a largura toda. Alvo de toque de 44 px ou mais.
