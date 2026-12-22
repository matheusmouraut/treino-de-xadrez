// Direções D e E: mesma lógica, composições diferentes. Partida de exemplo com lances conferidos pelo Stockfish.
(() => {
  const { Chess } = ChessLib, D = window.DADOS, V = document.documentElement.dataset.v, JOGO_PECAS = V === 'd' ? 'torneada' : 'geometrica';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NOME = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' };
  const pt = (s) => s.replace(/[KQRN]/g, (l) => ({ K: 'R', Q: 'D', R: 'T', N: 'C' })[l]);
  const chance = (cp) => 100 / (1 + Math.exp(-0.00368208 * cp));
  const numero = (n, s) => `${Math.floor(n / 2) + 1}${n % 2 ? '...' : '.'} ${pt(s)}`;
  const CLASSES = [[0, '✓', 'Melhor'], [2, '✓', 'Excelente'], [5, '✓', 'Bom'], [10, '?!', 'Impreciso'], [20, '?', 'Erro'], [Infinity, '??', 'Erro grave']];
  const etiqueta = (p) => { const [, s, n] = CLASSES.find(([l]) => p <= l); return `<span class="classe ${p > 5 ? 'ruim' : 'boa'}"><b aria-hidden="true">${s}</b> ${n}</span>`; };
  const desenho = (t, c, x = '') => `<svg class="peca ${c === 'w' ? 'branca' : 'preta'} ${x}" viewBox="0 0 48 48" aria-hidden="true">${PECAS[JOGO_PECAS][t]}</svg>`;
  const ate = (n) => { const c = new Chess(); for (const m of D.lances.slice(0, n)) c.move(m); return c; };
  const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function tabuleiro(el, aoJogar) {
    let jogo = new Chess(), ultimo = [], sel = null, livre = false, foco = 'e2', arrasto = null, ignorar = false;
    el.innerHTML = Array.from({ length: 64 }, (_, i) => `<button type="button" class="casa${(i + (i >> 3)) & 1 ? ' escura' : ''}" data-c="${'abcdefgh'[i & 7]}${8 - (i >> 3)}"></button>`).join('') + '<svg class="setas" viewBox="0 0 8 8" aria-hidden="true"></svg>';
    const casas = $$('.casa', el), da = (c) => casas.find((b) => b.dataset.c === c);
    function desenhar() {
      const dest = sel ? jogo.moves({ square: sel, verbose: true }).map((m) => m.to) : [];
      for (const b of casas) {
        const c = b.dataset.c, p = jogo.get(c), k = p?.type === 'k' && p.color === jogo.turn() && jogo.inCheck();
        for (const [n, v] of [['ultimo', ultimo.includes(c)], ['sel', sel === c], ['pode', dest.includes(c)], ['toma', dest.includes(c) && !!p], ['xeque', k], ['minha', livre && p?.color === jogo.turn()]]) b.classList.toggle(n, v);
        b.tabIndex = c === foco ? 0 : -1;
        b.setAttribute('aria-label', c + (p ? `, ${NOME[p.type]} ${p.color === 'w' ? 'branc' : 'pret'}${'rq'.includes(p.type) ? 'a' : 'o'}` : ', vazia') + (dest.includes(c) ? ', lance possível' : ''));
        b.innerHTML = (p ? desenho(p.type, p.color) : '') + (c[0] === 'a' ? `<i class="fil" data-t="${c[1]}"></i>` : '') + (c[1] === '1' ? `<i class="col" data-t="${c[0]}"></i>` : '');
      }
    }
    function deslizar([a, b]) {
      const v = $('.peca', da(b)); if (!v || parado) return;
      const x = da(a).getBoundingClientRect(), y = da(b).getBoundingClientRect();
      v.animate([{ transform: `translate(${x.x - y.x}px,${x.y - y.y}px)` }, { transform: 'none' }], { duration: 170, easing: 'ease-out' });
    }
    function tocar(c, solto) {
      foco = c; if (!livre) return;
      if (sel && sel !== c) {
        const ms = jogo.moves({ square: sel, verbose: true }).filter((m) => m.to === c);
        if (ms.length) { const m = jogo.move(ms.find((x) => x.promotion === 'q') ?? ms[0]); sel = null; ultimo = [m.from, m.to]; setas([]); desenhar(); if (!solto) deslizar(ultimo); return aoJogar(m.san); }
      }
      sel = jogo.get(c)?.color === jogo.turn() && (sel !== c || solto) ? c : null; desenhar();
    }
    const setas = (l) => {
      const xy = (c) => ['abcdefgh'.indexOf(c[0]) + 0.5, 8.5 - c[1]];
      $('.setas', el).innerHTML = l.map(([a, b]) => { const [x, y] = xy(a), [u, v] = xy(b), t = Math.hypot(u - x, v - y), g = (Math.atan2(v - y, u - x) * 180) / Math.PI; return `<g transform="translate(${x} ${y}) rotate(${g})"><path d="M.25-.09H${t - 0.45}V-.26L${t - 0.05} 0 ${t - 0.45} .26V.09H.25Z"/></g>`; }).join('');
    };
    el.addEventListener('pointerdown', (e) => { const b = e.target.closest('.casa.minha'); ignorar = false; if (b) arrasto = { b, x: e.clientX, y: e.clientY, peca: null }; });
    el.addEventListener('pointermove', (e) => {
      if (!arrasto) return; const dx = e.clientX - arrasto.x, dy = e.clientY - arrasto.y;
      if (!arrasto.peca) { if (Math.hypot(dx, dy) < 6) return; sel = null; tocar(arrasto.b.dataset.c, true); arrasto.peca = $('.peca', arrasto.b); arrasto.b.style.zIndex = 6; }
      arrasto.peca.style.transform = `translate(${dx}px,${dy}px) scale(1.25)`;
    });
    addEventListener('pointerup', (e) => {
      if (!arrasto) return; const a = arrasto; arrasto = null; a.b.style.zIndex = ''; if (!a.peca) return;
      ignorar = true; const alvo = document.elementFromPoint(e.clientX, e.clientY)?.closest('.casa');
      if (alvo && el.contains(alvo) && alvo !== a.b) tocar(alvo.dataset.c, true); else desenhar();
    });
    addEventListener('pointercancel', () => { if (arrasto) { arrasto.b.style.zIndex = ''; arrasto = null; desenhar(); } });
    el.addEventListener('click', (e) => { if (ignorar) { ignorar = false; return; } const b = e.target.closest('.casa'); if (b) tocar(b.dataset.c); });
    el.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[e.key]; if (!d) return; e.preventDefault();
      const i = casas.indexOf(document.activeElement), k = i + d; if (k < 0 || k > 63 || (Math.abs(d) === 1 && k >> 3 !== i >> 3)) return;
      foco = casas[k].dataset.c; casas.forEach((b) => (b.tabIndex = b.dataset.c === foco ? 0 : -1)); casas[k].focus();
    });
    return {
      por(j, pode, u) { jogo = j; ultimo = u ?? []; sel = null; livre = pode; setas([]); desenhar(); },
      lance(s) { const m = jogo.move(s); ultimo = [m.from, m.to]; sel = null; desenhar(); deslizar(ultimo); },
      livre(v) { livre = v; desenhar(); }, setas,
    };
  }

  // Conteúdo da partida guiada. Cada texto descreve fatos da posição correspondente.
  const PLANO = {
    dama: { nome: 'Atacar a ala da dama', porque: 'Você tem dois peões ali e as pretas têm três. Levar o peão b até b5 obriga a cadeia preta a deixar um alvo.', passos: [
      ['Traga o cavalo de g1', [['g1', 'f3']]], ['Ponha o rei em segurança', [['e1', 'g1']]], ['Dê um posto à dama', [['d1', 'c2']]], ['Apoie o avanço do peão b', [['a1', 'b1']]], ['Avance o peão b', [['b2', 'b4']]], ['Ataque a cadeia preta', [['b4', 'b5'], ['b5', 'c6']]]],
      nos: [
        ['Qual peça leve ainda está na casa inicial?', 'O cavalo entra no jogo e passa a controlar e5.'],
        ['O que falta para o seu rei sair do centro?', 'Rei seguro. A torre também entrou no jogo.'],
        ['O que o peão de h6 ataca agora?', 'O bispo saiu do ataque e continua ativo. O plano pode seguir.', 'h6 ataca o seu bispo. O plano espera um lance.'],
        ['O bispo de g4 prende o cavalo à dama. Que lance ajuda a dama e o plano?', 'A dama saiu da cravada e se alinhou com o bispo na direção de h7.'],
        ['Que peça pode ficar atrás do peão b?', 'A torre apoia o avanço do peão b.'],
        ['O cavalo de h5 ataca o seu bispo. Você pode responder criando outra ameaça?', 'O cavalo ocupa e5 e ataca o bispo de g4.', 'O cavalo de h5 ataca o seu bispo. O plano espera um lance.'],
        ['O bispo recuou. Qual é o próximo passo do plano?', 'O avanço começou. A próxima meta é b5.'],
        ['O bispo de f4 está atacado. Quem mais pode defendê-lo?', 'O cavalo dá mais uma defesa ao bispo de f4.', 'Antes do último avanço, reforce o bispo de f4.'],
        ['A ruptura está pronta?', 'O peão de b5 ataca c6. Se as pretas trocarem ou deixarem trocar, a cadeia delas se desfaz.']] },
    centro: { nome: 'Abrir o centro', porque: 'Seu rei ficará seguro antes do rei preto ter jogo. Com f3 e e4, suas peças ganham linhas abertas.', passos: [
      ['Libere o roque com o cavalo', [['g1', 'e2']]], ['Dê um posto à dama', [['d1', 'c2']]], ['Ponha o rei em segurança', [['e1', 'g1']]], ['Apoie a casa e4', [['f2', 'f3'], ['f3', 'e4']]], ['Faça a ruptura', [['e3', 'e4']]]],
      nos: [
        ['O plano usa o peão f. Para onde o cavalo vai sem tapar esse peão?', 'O cavalo entra no jogo e deixa o peão f livre.'],
        ['Que peça pode se alinhar com o bispo de d3?', 'A dama e o bispo miram a mesma diagonal, até h7.'],
        ['O centro vai abrir. Onde o rei deve estar?', 'Rei seguro antes de abrir o centro.'],
        ['O que o peão de h6 ataca agora?', 'O bispo saiu do ataque. O plano pode seguir.', 'h6 ataca o seu bispo. O plano espera um lance.'],
        ['Como dar apoio de peão à casa e4?', 'O peão de f3 apoia o avanço para e4.'],
        ['Tudo pronto. Qual é a ruptura?', 'O centro começou a abrir. Conte as capturas em e4 e d5 antes do próximo lance.']] },
  };
  const FASES = ['Abertura', 'Meio-jogo', 'Final'];

  const botao = (a, t, c = '') => `<button type="button" class="b ${c}" ${a}>${t}</button>`;
  const avatar = `<span class="avatar" aria-hidden="true"><svg viewBox="0 0 48 48">${PECAS[JOGO_PECAS].n}</svg></span>`;
  $('main').innerHTML = `
  <section data-tela="hoje"><div class="hoje">
    <article class="agora"><div class="tab estatico" data-fen="4k3/8/4K3/4P3/8/8/8/8 w - - 0 1"></div>
      <div class="txt"><p class="sobre">Próximo treino</p><h1>Finais de rei e peão</h1><p>Você joga bem com muitas peças. Quando sobram rei e peões, ainda não sei como você se sai.</p>
      <div class="acoes">${botao('data-ir="treinar"', 'Começar treino', 'forte')}${botao('data-ir="mapa"', 'Por que este tema')}</div></div></article>
    <ol class="fila" aria-label="Resto do treino de hoje"><li><b>Revisão</b><span>8 min</span></li><li><b>Tática misturada</b><span>12 min</span></li><li><b>Rei e peão</b><span>10 min</span></li></ol>
    <a class="cont" href="#jogar"><div class="tab estatico" data-n="14"></div><div><h2>Continuar com o professor</h2><p>Lance 8. Hora de escolher um plano.</p></div></a>
    <a class="cont" href="#revisao"><div class="tab estatico" data-n="30"></div><div><h2>Rever a última partida</h2><p>Três momentos para tentar de novo.</p></div></a>
  </div></section>
  <section data-tela="jogar" hidden><h1 class="oculto">Partida com professor</h1>
    <div class="plano" data-plano></div>
    <div class="mesa"><div class="lado"><b>Bot 1200</b><span class="rel">11:08</span></div><div class="tab" data-tab="jogar" role="group" aria-label="Tabuleiro"></div><div class="lado"><b>Você</b><span class="rel meu">12:41</span></div></div>
    <div class="painel"><div class="prof">${avatar}<div class="fala" data-fala aria-live="polite"></div></div><ol class="lances" data-lances tabindex="0" aria-label="Lances da partida"></ol>
      <div class="acoes">${botao('data-dica', 'Dica')}${botao('data-mostrar aria-pressed="false"', 'Ver no tabuleiro')}${botao('data-calar aria-pressed="false"', 'Silenciar')}</div></div></section>
  <section data-tela="revisao" hidden>
    <header class="resumo"><h1>Vitória em 41 lances</h1><p>Gambito da Dama Recusado</p></header>
    <div class="grafico" data-graf></div><div class="tab" data-tab="revisao" role="group" aria-label="Tabuleiro"></div>
    <div class="momento"><div class="prof">${avatar}<div class="fala" data-mom aria-live="polite"></div></div><div class="acoes">${botao('data-ver', 'Ver resposta')}${botao('data-prox', 'Próximo momento', 'forte')}</div></div>
    <aside class="licao"><h2>O que esta partida mostrou</h2><ul><li><b>Capturas perto do rei</b><span>Uma chance perdida. Entra no treino.</span></li><li><b>Recaptura</b><span>Uma falha isolada. Só observo por enquanto.</span></li><li><b>Finais</b><span>A partida acabou antes. Continuo sem saber.</span></li></ul></aside></section>
  <section data-tela="mapa" hidden><div class="mapa"><header><h1>O que você já sabe</h1><p>A barra larga indica que ainda tenho poucas provas. Ela estreita conforme você joga e treina.</p></header><div class="areas" data-areas></div></div></section>`;

  // Hoje e miniaturas
  $$('.estatico').forEach((e) => { const t = tabuleiro(e, () => {}); t.por(e.dataset.fen ? new Chess(e.dataset.fen) : ate(+e.dataset.n), false); $$('.casa', e).forEach((c) => { const s = document.createElement('span'); s.className = c.className; s.innerHTML = c.innerHTML; c.replaceWith(s); }); e.setAttribute('aria-hidden', 'true'); });
  $$('[data-ir]').forEach((b) => (b.onclick = () => (location.hash = b.dataset.ir)));

  // Jogar
  let plano = null, no = 0, feitos = 0, dica = 0, lances = [], calado = false, mostrando = false, pend, ultima = '';
  const falar = (de, corpo, extra = '') => { ultima = `<p class="de">${de}</p><p>${corpo}</p>${extra}`; $('[data-fala]').innerHTML = calado ? '<p>Professor em silêncio. O plano continua à mão.</p>' : ultima; };
  const atualNo = () => plano && PLANOS[plano][no], pausa = () => plano && PLANO[plano].nos[no]?.[2];
  function verPlano() {
    const el = $('[data-plano]'), aberto = $('details', el)?.open ?? innerWidth >= 900;
    if (!plano) { el.innerHTML = `<p class="fase">${FASES[0]}, quase no meio-jogo</p><h2>Escolha um objetivo</h2>`; return; }
    const P = PLANO[plano], fim = feitos >= P.passos.length;
    el.innerHTML = `<p class="fase">${feitos >= 3 ? FASES[1] : `${FASES[0]}, quase no meio-jogo`}</p><h2>${pausa() ? 'Responda à ameaça primeiro' : fim ? 'Plano completo' : P.passos[feitos][0]}</h2>
      <div class="trilha" role="img" aria-label="${feitos} de ${P.passos.length} passos">${P.passos.map((_, i) => `<i class="${i < feitos ? 'ok' : i === feitos ? (pausa() ? 'espera' : 'vez') : ''}"></i>`).join('')}</div>
      <details${aberto ? ' open' : ''}><summary>${P.nome}</summary><p>${P.porque}</p><ol>${P.passos.map(([t], i) => `<li class="${i < feitos ? 'ok' : i === feitos ? 'vez' : ''}">${i < feitos ? '<span class="oculto">Feito: </span>' : ''}${t}</li>`).join('')}</ol>${botao('data-trocar', 'Mudar de plano')}</details>`;
    $('[data-trocar]').onclick = comecar;
  }
  const listar = () => {
    const l = [...D.lances.slice(0, 14), ...lances], el = $('[data-lances]');
    el.innerHTML = Array.from({ length: Math.ceil(l.length / 2) }, (_, i) => `<li><span class="num">${i + 1}</span>${[0, 1].map((k) => `<span class="${2 * i + k === l.length - 1 ? 'atual' : ''}">${l[2 * i + k] ? pt(l[2 * i + k]) : ''}</span>`).join('')}</li>`).join('');
    requestAnimationFrame(() => { el.scrollLeft = el.scrollWidth; el.scrollTop = el.scrollHeight; });
  };
  const partida = () => { const c = ate(14); for (const m of lances) c.move(m); return c; };
  const repor = (pode) => { const c = partida(), u = c.history({ verbose: true }).at(-1); tj.por(c, pode, [u.from, u.to]); };
  const marcar = () => { mostrando = false; $('[data-mostrar]').setAttribute('aria-pressed', false); };
  const perguntar = () => {
    dica = 0; const n = PLANO[plano].nos[no], ok = !!n;
    for (const s of ['[data-dica]', '[data-mostrar]']) $(s).disabled = !ok;
    if (!ok) return falar('<b>Plano completo</b>', 'Agora a posição mudou e pede um novo objetivo.', botao('data-recomecar', 'Tentar o outro plano'));
    falar(n[2] ? `<b>${n[2]}</b>` : `<b>Bot 1200: ${pt(lances.at(-1) ?? 'O-O')}</b>`, n[0]);
  };
  const tj = tabuleiro($('[data-tab="jogar"]'), (san) => {
    clearTimeout(pend); marcar();
    const x = atualNo(), n = PLANO[plano].nos[no], [perda, resp] = x.tab[san] ?? [0, null]; tj.livre(false);
    if (san !== x.passo) {
      falar(`<b>${numero(14 + lances.length, san)}</b> ${etiqueta(perda)}`, perda > 5 ? `As pretas respondem ${pt(resp ?? '')} e sua chance cai ${Math.round(perda)} pontos. ${n[2] ? 'Havia uma ameaça na frente do plano.' : 'Tente de novo.'}` : 'É jogável, mas segue outro caminho. Para esta amostra, volte e procure o passo do plano.', botao('data-desfazer', 'Voltar o lance'));
      return;
    }
    lances.push(san); if (x.doPlano) feitos++;
    falar(`<b>${numero(13 + lances.length, san)}</b> ${etiqueta(perda)}`, n[1]); listar();
    const anterior = no; no++; const guarda = no; no = anterior; verPlano(); no = guarda;
    pend = setTimeout(() => { tj.lance(x.resposta); lances.push(x.resposta); listar(); pend = setTimeout(() => { verPlano(); perguntar(); tj.livre(!!atualNo()?.passo); }, 1500); }, 900);
  });
  $('[data-fala]').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.escolha) { plano = b.dataset.escolha; verPlano(); perguntar(); tj.livre(true); listar(); }
    else if ('naosei' in b.dataset) falar('<b>Compare antes de escolher</b>', 'Na ala da dama são dois peões seus contra três. No centro, e4 ainda precisa de apoio. As duas ideias funcionam aqui.', opcoes());
    else if ('desfazer' in b.dataset) { repor(true); perguntar(); }
    else comecar();
  };
  const opcoes = (naosei) => `<div class="opcoes">${botao('data-escolha="dama"', PLANO.dama.nome)}${botao('data-escolha="centro"', PLANO.centro.nome)}${naosei ? botao('data-naosei', 'Ainda não sei') : ''}</div>`;
  function comecar() {
    clearTimeout(pend); plano = null; no = feitos = 0; lances = []; marcar(); repor(false); listar(); verPlano();
    $('[data-dica]').disabled = $('[data-mostrar]').disabled = true;
    falar('<b>Onde você quer jogar?</b>', 'A abertura está acabando. Escolha uma ideia para os próximos lances.', opcoes(true));
  }
  $('[data-dica]').onclick = () => {
    const x = atualNo(), m = new Chess(x.fen).moves({ verbose: true }).find((y) => y.san === x.passo), q = [PLANO[plano].nos[no][0], `Olhe para ${{ r: 'a torre', q: 'a dama' }[m.piece] ?? `o ${NOME[m.piece]}`} de ${m.from}.`, `O lance é ${pt(x.passo)}.`];
    dica = Math.min(dica + 1, 2); falar(`<b>Dica ${dica} de 2</b>`, q[dica]);
  };
  $('[data-mostrar]').onclick = () => { mostrando = !mostrando; $('[data-mostrar]').setAttribute('aria-pressed', mostrando); tj.setas(mostrando ? (PLANO[plano].passos[feitos]?.[1] ?? []) : []); };
  $('[data-calar]').onclick = (e) => { calado = !calado; e.target.setAttribute('aria-pressed', calado); e.target.textContent = calado ? 'Ouvir' : 'Silenciar'; $('[data-fala]').innerHTML = calado ? '<p>Professor em silêncio. O plano continua à mão.</p>' : ultima; };

  // Revisão
  const MOM = [[30, 'f3 deixou passar uma captura. Quantas peças suas miram g6? Quantas a defendem?', 'Só o peão de f7 defende g6. Se ele tomar o bispo, a dama retoma em g6 com xeque.'], [54, 'O xeque em g8 adiou a recaptura em d4. O que vem antes do xeque?', 'Tomar o bispo em d4 recupera material na hora.'], [60, 'Tg7 tirou a torre do ataque. O que ela podia capturar antes de fugir?', 'A torre atacada sai do tabuleiro levando outra torre.']];
  const pts = D.cp.map((cp, i) => [(i / (D.cp.length - 1)) * 100, 100 - chance(cp)]);
  $('[data-graf]').innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Chance de vitória das brancas ao longo da partida"><path class="area" d="M0 100L${pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(1)}`).join('L')}L100 100Z"/><path class="meio" d="M0 50H100"/></svg>` + MOM.map(([n], i) => `<button type="button" class="marca" data-m="${i}" style="left:${(n / (D.cp.length - 1)) * 100}%" aria-label="Momento ${i + 1}, lance ${n / 2 + 1}"><span>${n / 2 + 1}</span></button>`).join('');
  let at = 0; const dizer = (a, b) => ($('[data-mom]').innerHTML = `<p class="de">${a}</p><p>${b}</p>`), melhor = (n) => Object.keys(D.posicoes[n])[0];
  const rotulo = (t, a) => { $('[data-ver]').textContent = t; $('[data-ver]').dataset.a = a; };
  const tr = tabuleiro($('[data-tab="revisao"]'), (san) => { const [n, , certo] = MOM[at], d = D.posicoes[n][san] ?? { perda: 0, pv: [] }; tr.livre(false); dizer(`<b>${numero(n, san)}</b> ${etiqueta(d.perda)}`, san === melhor(n) ? certo : d.perda <= 5 ? 'Também mantém a vantagem.' : `Depois de ${pt(d.pv[0] ?? '')}, sua chance fica ${Math.round(d.perda)} pontos abaixo do melhor lance.`); rotulo('Tentar de novo', 'r'); });
  function momento(i) { at = i; const [n, t] = MOM[i], c = ate(n), u = c.history({ verbose: true }).at(-1); tr.por(c, true, [u.from, u.to]); dizer(`<b>Você jogou ${numero(n, D.lances[n])}</b> ${etiqueta(D.perda[n])}`, t); rotulo('Ver resposta', 'v'); $('[data-prox]').textContent = i === 2 ? 'Voltar ao primeiro' : 'Próximo momento'; $$('.marca').forEach((b, k) => b.setAttribute('aria-pressed', k === i)); }
  $('[data-ver]').onclick = (e) => { if (e.target.dataset.a === 'r') return momento(at); const [n, , c] = MOM[at]; tr.livre(false); tr.lance(melhor(n)); dizer(`<b>${numero(n, melhor(n))}</b> ${etiqueta(0)}`, c); rotulo('Tentar de novo', 'r'); };
  $('[data-prox]').onclick = () => momento((at + 1) % 3);
  $('[data-graf]').onclick = (e) => { const b = e.target.closest('[data-m]'); if (b) momento(+b.dataset.m); };

  // Mapa: faixa provável por área, com as provas que contam
  const AREAS = [
    ['Segurança das peças', 62, 74, 'Firme', 'Você viu a ameaça em 41 de 48 chances.', [['Ver a ameaça do adversário', 'Firme'], ['Contar atacantes e defensores', 'Em construção']]],
    ['Tática', 52, 64, 'Em construção', 'Acerta garfos sem ajuda. Ainda perde ataques descobertos.', [['Garfo', 'Firme'], ['Cravada', 'Em construção'], ['Ataque descoberto', 'Precisa de base']]],
    ['Aberturas', 34, 58, 'Em construção', 'Lembra a Caro-Kann depois de uma semana. O resto foi pouco testado.', [['Caro-Kann', 'Firme'], ['Gambito da Dama', 'Em construção'], ['Contra a Inglesa', 'Ainda não sei']]],
    ['Planos de meio-jogo', 18, 44, 'Precisa de base', 'Em 6 de 9 partidas, o plano mudou sem a posição pedir.', [['Escolher um alvo', 'Precisa de base'], ['Melhorar a pior peça', 'Em construção'], ['Rupturas de peões', 'Precisa de base']]],
    ['Finais', 8, 72, 'Ainda não sei', 'Só duas partidas chegaram ao final. Preciso ver você jogar algumas posições.', [['Rei e peão', 'Ainda não sei'], ['Torre e peão', 'Ainda não sei'], ['Mates básicos', 'Em construção']]],
    ['Uso do tempo', 40, 60, 'Em construção', 'Gasta metade do relógio antes do lance 15.', [['Tempo em posições críticas', 'Em construção']]]];
  $('[data-areas]').innerHTML = AREAS.map(([n, a, b, e, t, s], i) => `<details${i === 4 ? ' open' : ''}><summary><span class="nome">${n}</span><span class="est">${e}</span><span class="faixa" aria-hidden="true"><i style="left:${a}%;width:${b - a}%"${b - a > 40 ? ' class="larga"' : ''}></i></span></summary><div class="det"><p>${t}</p><ul>${s.map(([x, y]) => `<li><span>${x}</span><span>${y}</span></li>`).join('')}</ul>${botao('data-sei', 'Já sei isso')}</div></details>`).join('')
    + `<section class="conta"><h2>O que muda o seu mapa</h2><ul><li><b>Ler uma aula</b><span>Não muda</span></li><li><b>Acertar com dica</b><span>Muda pouco</span></li><li><b>Acertar sozinho, dias depois</b><span>Muda muito</span></li><li><b>Usar numa partida</b><span>É a melhor prova</span></li></ul></section>`;
  $$('[data-sei]').forEach((b) => (b.onclick = () => { b.textContent = 'O próximo treino traz três posições para confirmar'; b.disabled = true; }));

  // Navegação e faixa da amostra
  const IC = { hoje: 'M4 5h16v3H4Zm0 5h10v3H4Zm0 5h13v3H4Z', jogar: 'M6 21v-2.200c2.700-1.300 4-3.700 4.200-7H8.500V9.700h1.400a4 4 0 1 1 4.200 0h1.400v2.100h-1.700c.2 3.300 1.500 5.700 4.200 7V21Z', treinar: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 3a6 6 0 1 1 0 12 6 6 0 0 1 0-12Zm0 3.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5Z', estudar: 'M3 5c3.500-.8 6.500-.3 8.200 1.200V20C9.500 18.700 6.500 18.200 3 19Zm18 0c-3.500-.8-6.500-.3-8.200 1.200V20c1.700-1.300 4.700-1.800 8.200-1Z', mapa: 'M4 20v-6h4v6Zm6 0V9h4v11Zm6 0V4h4v16Z' };
  const DEST = [['hoje', 'Hoje'], ['jogar', 'Jogar'], ['treinar', 'Treinar'], ['estudar', 'Estudar'], ['mapa', 'Perfil']];
  $('nav.destinos').innerHTML = DEST.map(([k, n]) => `<a href="#${k}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg><span>${n}</span></a>`).join('');
  const q = new URLSearchParams(location.search), raiz = document.documentElement;
  document.body.insertAdjacentHTML('afterbegin', `<div class="amostra" role="region" aria-label="Controles da amostra"><a href="index.html">Amostra</a>${[['d-familiar', 'D'], ['e-moderna', 'E']].map(([f, l]) => `<a data-dir="${f}"${l.toLowerCase() === V ? ' aria-current="page"' : ''} aria-label="Direção ${l}">${l}</a>`).join('')}<span class="aviso" data-aviso role="status"></span><button type="button" data-tema-b></button></div>`);
  const ligar = () => $$('[data-dir]').forEach((a) => (a.href = `${a.dataset.dir}.html?tema=${raiz.dataset.tema}${location.hash}`));
  const tema = (t) => { raiz.dataset.tema = t; $('[data-tema-b]').textContent = t === 'claro' ? 'Escuro' : 'Claro'; ligar(); };
  $('[data-tema-b]').onclick = () => tema(raiz.dataset.tema === 'claro' ? 'escuro' : 'claro');
  let tela = 'hoje';
  function ir() {
    const alvo = location.hash.slice(1) || 'hoje', s = $(`[data-tela="${alvo}"]`);
    if (!s) { $('[data-aviso]').textContent = `${DEST.find(([k]) => k === alvo)?.[1] ?? 'Esta tela'} fica fora da amostra`; return history.replaceState(null, '', `#${tela}`); }
    $('[data-aviso]').textContent = 'Dados de exemplo'; tela = alvo; document.body.dataset.atual = tela;
    $$('[data-tela]').forEach((x) => (x.hidden = x !== s)); $$('nav.destinos a').forEach((a) => (a.hash === `#${tela}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    scrollTo(0, 0); ligar(); listar();
  }
  addEventListener('hashchange', ir); document.fonts.ready.then(listar);
  comecar(); momento(0); tema(q.get('tema') ?? (V === 'd' ? 'escuro' : 'claro')); ir();
})();
