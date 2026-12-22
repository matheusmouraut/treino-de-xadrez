// Direção escolhida: base da D com identidade própria e temas. Partida de exemplo com lances conferidos pelo Stockfish.
(() => {
  const { Chess } = ChessLib, D = window.DADOS;
  const raiz = document.documentElement, ler = (k, d) => { try { return localStorage.getItem(`amostra-${k}`) ?? d; } catch { return d; } }, gravar = (k, v) => { try { localStorage.setItem(`amostra-${k}`, v); } catch { /* sem armazenamento, vale só nesta visita */ } };
  const q = new URLSearchParams(location.search);
  let pecas = q.get('pecas') ?? ler('pecas', 'bloco');
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NOME = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' };
  const pt = (s) => s.replace(/[KQRN]/g, (l) => ({ K: 'R', Q: 'D', R: 'T', N: 'C' })[l]);
  const chance = (cp) => 100 / (1 + Math.exp(-0.00368208 * cp));
  const numero = (n, s) => `${Math.floor(n / 2) + 1}${n % 2 ? '...' : '.'} ${pt(s)}`;
  const CLASSES = [[0, '✓', 'Melhor'], [2, '✓', 'Excelente'], [5, '✓', 'Bom'], [10, '?!', 'Impreciso'], [20, '?', 'Erro'], [Infinity, '??', 'Erro grave']];
  const etiqueta = (p) => { const [, s, n] = CLASSES.find(([l]) => p <= l); return `<span class="classe ${p > 5 ? 'ruim' : 'boa'}"><b aria-hidden="true">${s}</b> ${n}</span>`; };
  const desenho = (t, c, x = '') => `<svg class="peca ${c === 'w' ? 'branca' : 'preta'} ${x}" viewBox="0 0 48 48" aria-hidden="true">${PECAS[pecas][t]}</svg>`;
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
      redesenhar: desenhar,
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
  $('main').innerHTML = `
  <section data-tela="hoje"><div class="hoje">
    <div class="mural">${AZULEJO('rei', 12, 14)}${PEAO('normal')}</div>
    <div class="chamada"><h1>Finais de rei e peão</h1><p>Você joga bem com muitas peças. Quando sobram rei e peões, ainda não sei como você se sai.</p>
      <div class="acoes">${botao('data-ir="treinar"', 'Começar treino', 'forte')}${botao('data-ir="mapa"', 'Por que este tema')}</div></div>
    <ol class="fila" aria-label="Treino de hoje">${[['dama', 'Revisão', 8], ['cavalo', 'Tática misturada', 12], ['rei', 'Rei e peão', 10]].map(([z, n, m]) => `<li><span class="lad">${AZULEJO(z, 2, 2)}</span><b>${n}</b><span>${m} min</span></li>`).join('')}</ol>
    <a class="cont" href="#jogar"><div class="tab estatico" data-n="14"></div><div><h2>Continuar com o professor</h2><p>Lance 8. Hora de escolher um plano.</p></div></a>
    <a class="cont" href="#revisao"><div class="tab estatico" data-n="30"></div><div><h2>Rever a última partida</h2><p>Três momentos para tentar de novo.</p></div></a>
  </div></section>
  <section data-tela="jogar" hidden><h1 class="oculto">Partida com professor</h1>
    <div class="plano" data-plano></div>
    <div class="mesa"><div class="lado"><b>Bot 1200</b><span class="rel">11:08</span></div><div class="tab" data-tab="jogar" role="group" aria-label="Tabuleiro"></div><div class="lado"><b>Você</b><span class="rel meu">12:41</span></div></div>
    <div class="painel"><div class="prof"><span data-peao="jogar"></span><div class="fala" data-fala aria-live="polite"></div></div><ol class="lances" data-lances tabindex="0" aria-label="Lances da partida"></ol>
      <div class="acoes">${botao('data-dica', 'Dica')}${botao('data-mostrar aria-pressed="false"', 'Ver no tabuleiro')}${botao('data-calar aria-pressed="false"', 'Silenciar')}</div></div></section>
  <section data-tela="revisao" hidden>
    <header class="resumo"><h1>Vitória em 41 lances</h1><p>Gambito da Dama Recusado</p></header>
    <div class="grafico" data-graf></div><div class="tab" data-tab="revisao" role="group" aria-label="Tabuleiro"></div>
    <div class="momento"><div class="prof"><span data-peao="revisao"></span><div class="fala" data-mom aria-live="polite"></div></div><div class="acoes">${botao('data-ver', 'Ver resposta')}${botao('data-prox', 'Próximo momento', 'forte')}</div></div>
    <aside class="licao"><h2>O que esta partida mostrou</h2><ul><li><b>Capturas perto do rei</b><span>Uma chance perdida. Entra no treino.</span></li><li><b>Recaptura</b><span>Uma falha isolada. Só observo por enquanto.</span></li><li><b>Finais</b><span>A partida acabou antes. Continuo sem saber.</span></li></ul></aside></section>
  <section data-tela="mapa" hidden><div class="mapa"><header><h1>O que você já sabe</h1><p>Casa cheia é o que suas jogadas já provaram. Casa riscada é dúvida minha, e some conforme você joga.</p>${botao('data-ir="aparencia"', 'Mudar aparência', 'atalho')}</header><div class="areas" data-areas></div></div></section>
  <section data-tela="aparencia" hidden><div class="apar"><header><h1>Aparência</h1></header>
    <div><fieldset><legend>Tema</legend><div class="temas">${Object.entries(TEMAS).map(([k, n]) => `<button type="button" class="tema" data-cor="${k}" data-tema="escuro" data-por="cor:${k}">${AZULEJO(['rei', 'dama', 'bispo', 'cavalo', 'peao', 'torre'][Object.keys(TEMAS).indexOf(k)], 6, 3)}<span>${n}</span></button>`).join('')}</div></fieldset></div>
    <div class="apar-lado"><div class="tab estatico prova" data-n="14"></div></div>
    <fieldset><legend>Claro ou escuro</legend><div class="ops">${[['auto', 'Igual ao aparelho'], ['claro', 'Claro'], ['escuro', 'Escuro']].map(([k, n]) => `<button type="button" class="op" data-por="modo:${k}">${n}</button>`).join('')}</div></fieldset>
    <fieldset><legend>Tabuleiro</legend><div class="ops">${[['tema', 'Do tema'], ['pedra', 'Pedra'], ['madeira', 'Madeira'], ['mar', 'Mar']].map(([k, n]) => `<button type="button" class="op" data-por="casas:${k}"><span class="am" data-tab-cor="${k}" aria-hidden="true"><i></i><i></i><i></i><i></i></span>${n}</button>`).join('')}</div></fieldset>
    <fieldset><legend>Peças</legend><div class="ops">${[['bloco', 'Bloco'], ['torneada', 'Clássica'], ['geometrica', 'Geométrica']].map(([k, n]) => `<button type="button" class="op" data-por="pecas:${k}"><svg class="peca branca" viewBox="0 0 48 48" aria-hidden="true">${PECAS[k].n}</svg>${n}</button>`).join('')}</div></fieldset>
  </div></section>`;

  // Hoje e miniaturas
  const miniaturas = () => $$('.estatico').forEach((e) => { const t = tabuleiro(e, () => {}); t.por(ate(+e.dataset.n), false); $$('.casa', e).forEach((c) => { const x = document.createElement('span'); x.className = c.className; x.innerHTML = c.innerHTML; c.replaceWith(x); }); e.setAttribute('aria-hidden', 'true'); });
  miniaturas();
  $$('[data-ir]').forEach((b) => (b.onclick = () => (location.hash = b.dataset.ir)));

  // Jogar
  let plano = null, no = 0, feitos = 0, dica = 0, lances = [], calado = false, mostrando = false, pend, ultima = '', humorAtual = 'normal';
  const humor = (onde, h) => ($(`[data-peao="${onde}"]`).innerHTML = PEAO(h));
  const falar = (de, corpo, extra = '', h = 'normal') => { humorAtual = h; humor('jogar', calado ? 'quieto' : h); ultima = `<p class="de">${de}</p><p>${corpo}</p>${extra}`; $('[data-fala]').innerHTML = calado ? '<p>Professor em silêncio. O plano continua à mão.</p>' : ultima; };
  const atualNo = () => plano && PLANOS[plano][no], pausa = () => plano && PLANO[plano].nos[no]?.[2];
  function verPlano() {
    const el = $('[data-plano]'), aberto = $('details', el)?.open ?? innerWidth >= 1000;
    if (!plano) { el.innerHTML = `<p class="fase">${FASES[0]}, quase no meio-jogo</p><h2>Escolha um objetivo</h2>`; return; }
    const P = PLANO[plano], fim = feitos >= P.passos.length;
    el.innerHTML = `<p class="fase">${feitos >= 3 ? FASES[1] : `${FASES[0]}, quase no meio-jogo`}</p><h2>${pausa() ? 'Responda à ameaça primeiro' : fim ? 'Plano completo' : P.passos[feitos][0]}</h2>
      <div class="linha-plano"><div class="marcha" role="img" aria-label="${feitos} de ${P.passos.length} passos">${[...P.passos, 0].map((_, i, l) => `<i class="${i < feitos ? 'ok' : ''}${i === l.length - 1 ? ' fim' : ''}">${i === feitos ? desenho(fim ? 'q' : 'p', 'w') : i === l.length - 1 ? desenho('q', 'w') : ''}</i>`).join('')}</div>
      <details${aberto ? ' open' : ''}><summary>${P.nome}</summary><p>${P.porque}</p><ol>${P.passos.map(([t], i) => `<li class="${i < feitos ? 'ok' : i === feitos ? 'vez' : ''}">${i < feitos ? '<span class="oculto">Feito: </span>' : ''}${t}</li>`).join('')}</ol>${botao('data-trocar', 'Mudar de plano')}</details></div>`;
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
    if (!ok) return falar('<b>Plano completo</b>', 'Agora a posição mudou e pede um novo objetivo.', botao('data-recomecar', 'Tentar o outro plano'), 'contente');
    falar(n[2] ? `<b>${n[2]}</b>` : `<b>Bot 1200: ${pt(lances.at(-1) ?? 'O-O')}</b>`, n[0], '', n[2] ? 'alerta' : 'pensando');
  };
  const tj = tabuleiro($('[data-tab="jogar"]'), (san) => {
    clearTimeout(pend); marcar();
    const x = atualNo(), n = PLANO[plano].nos[no], [perda, resp] = x.tab[san] ?? [0, null]; tj.livre(false);
    if (san !== x.passo) {
      falar(`<b>${numero(14 + lances.length, san)}</b> ${etiqueta(perda)}`, perda > 5 ? `As pretas respondem ${pt(resp ?? '')} e sua chance cai ${Math.round(perda)} pontos. ${n[2] ? 'Havia uma ameaça na frente do plano.' : 'Tente de novo.'}` : 'É jogável, mas segue outro caminho. Para esta amostra, volte e procure o passo do plano.', botao('data-desfazer', 'Voltar o lance'), perda > 5 ? 'alerta' : 'pensando');
      return;
    }
    lances.push(san); if (x.doPlano) feitos++;
    falar(`<b>${numero(13 + lances.length, san)}</b> ${etiqueta(perda)}`, n[1], '', 'contente'); listar();
    const anterior = no; no++; const guarda = no; no = anterior; verPlano(); no = guarda;
    pend = setTimeout(() => { tj.lance(x.resposta); lances.push(x.resposta); listar(); pend = setTimeout(() => { verPlano(); perguntar(); tj.livre(!!atualNo()?.passo); }, 1500); }, 900);
  });
  $('[data-fala]').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.escolha) { plano = b.dataset.escolha; verPlano(); perguntar(); tj.livre(true); listar(); }
    else if ('naosei' in b.dataset) falar('<b>Compare antes de escolher</b>', 'Na ala da dama são dois peões seus contra três. No centro, e4 ainda precisa de apoio. As duas ideias funcionam aqui.', opcoes(), 'pensando');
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
    dica = Math.min(dica + 1, 2); falar(`<b>Dica ${dica} de 2</b>`, q[dica], '', 'pensando');
  };
  $('[data-mostrar]').onclick = () => { mostrando = !mostrando; $('[data-mostrar]').setAttribute('aria-pressed', mostrando); tj.setas(mostrando ? (PLANO[plano].passos[feitos]?.[1] ?? []) : []); };
  $('[data-calar]').onclick = (e) => { calado = !calado; e.target.setAttribute('aria-pressed', calado); e.target.textContent = calado ? 'Ouvir' : 'Silenciar'; $('[data-fala]').innerHTML = calado ? '<p>Professor em silêncio. O plano continua à mão.</p>' : ultima; humor('jogar', calado ? 'quieto' : humorAtual); };

  // Revisão
  const MOM = [[30, 'f3 deixou passar uma captura. Quantas peças suas miram g6? Quantas a defendem?', 'Só o peão de f7 defende g6. Se ele tomar o bispo, a dama retoma em g6 com xeque.'], [54, 'O xeque em g8 adiou a recaptura em d4. O que vem antes do xeque?', 'Tomar o bispo em d4 recupera material na hora.'], [60, 'Tg7 tirou a torre do ataque. O que ela podia capturar antes de fugir?', 'A torre atacada sai do tabuleiro levando outra torre.']];
  const larg = 100 / D.cp.length;
  $('[data-graf]').innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Chance de vitória das brancas ao longo da partida"><path class="area" d="${D.cp.map((cp, i) => `M${(i * larg).toFixed(2)} 100V${(100 - chance(cp)).toFixed(1)}h${(larg * 1.03).toFixed(2)}V100Z`).join('')}"/><path class="meio" d="M0 50H100"/></svg>` + MOM.map(([n], i) => `<button type="button" class="marca" data-m="${i}" style="left:${(n / (D.cp.length - 1)) * 100}%" aria-label="Momento ${i + 1}, lance ${n / 2 + 1}"><span>${n / 2 + 1}</span></button>`).join('');
  let at = 0; const dizer = (a, b, h = 'pensando') => { humor('revisao', h); $('[data-mom]').innerHTML = `<p class="de">${a}</p><p>${b}</p>`; }, melhor = (n) => Object.keys(D.posicoes[n])[0];
  const rotulo = (t, a) => { $('[data-ver]').textContent = t; $('[data-ver]').dataset.a = a; };
  const tr = tabuleiro($('[data-tab="revisao"]'), (san) => { const [n, , certo] = MOM[at], d = D.posicoes[n][san] ?? { perda: 0, pv: [] }; tr.livre(false); dizer(`<b>${numero(n, san)}</b> ${etiqueta(d.perda)}`, san === melhor(n) ? certo : d.perda <= 5 ? 'Também mantém a vantagem.' : `Depois de ${pt(d.pv[0] ?? '')}, sua chance fica ${Math.round(d.perda)} pontos abaixo do melhor lance.`, d.perda > 5 ? 'alerta' : 'contente'); rotulo('Tentar de novo', 'r'); });
  function momento(i) { at = i; const [n, t] = MOM[i], c = ate(n), u = c.history({ verbose: true }).at(-1); tr.por(c, true, [u.from, u.to]); dizer(`<b>Você jogou ${numero(n, D.lances[n])}</b> ${etiqueta(D.perda[n])}`, t); rotulo('Ver resposta', 'v'); $('[data-prox]').textContent = i === 2 ? 'Voltar ao primeiro' : 'Próximo momento'; $$('.marca').forEach((b, k) => b.setAttribute('aria-pressed', k === i)); }
  $('[data-ver]').onclick = (e) => { if (e.target.dataset.a === 'r') return momento(at); const [n, , c] = MOM[at]; tr.livre(false); tr.lance(melhor(n)); dizer(`<b>${numero(n, melhor(n))}</b> ${etiqueta(0)}`, c, 'normal'); rotulo('Tentar de novo', 'r'); };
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
  $('[data-areas]').innerHTML = AREAS.map(([n, a, b, e, t, s], i) => `<details${i === 4 ? ' open' : ''}><summary><span class="lad">${AZULEJO(['torre', 'cavalo', 'peao', 'bispo', 'rei', 'dama'][i], 2, 2)}</span><span class="nome">${n}</span><span class="est">${e}</span><span class="casas" aria-hidden="true">${Array.from({ length: 8 }, (_, k) => `<i class="${(k + 1) * 12.5 <= a + 4 ? 'cheia' : k * 12.5 < b - 4 ? 'duvida' : ''}"></i>`).join('')}</span></summary><div class="det"><p>${t}</p><ul>${s.map(([x, y]) => `<li><span>${x}</span><span>${y}</span></li>`).join('')}</ul>${botao('data-sei', 'Já sei isso')}</div></details>`).join('')
    + `<section class="conta"><h2>O que muda o seu mapa</h2><ul><li><b>Ler uma aula</b><span>Não muda</span></li><li><b>Acertar com dica</b><span>Muda pouco</span></li><li><b>Acertar sozinho, dias depois</b><span>Muda muito</span></li><li><b>Usar numa partida</b><span>É a melhor prova</span></li></ul></section>`;
  $$('[data-sei]').forEach((b) => (b.onclick = () => { b.textContent = 'O próximo treino traz três posições para confirmar'; b.disabled = true; }));

  // Navegação e faixa da amostra
  const DEST = [['hoje', 'Hoje', 'p'], ['jogar', 'Jogar', 'n'], ['treinar', 'Treinar', 'r'], ['estudar', 'Estudar', 'b'], ['mapa', 'Perfil', 'k']];
  $('nav.destinos').innerHTML = DEST.map(([k, n, p]) => `<a href="#${k}"><svg class="peca" style="--p:currentColor;--t:none" viewBox="0 0 48 48" aria-hidden="true">${PECAS.bloco[p]}</svg><span>${n}</span></a>`).join('');
  document.body.insertAdjacentHTML('afterbegin', `<div class="amostra" role="region" aria-label="Controles da amostra"><a href="index.html">Amostra</a><a href="#aparencia">Temas</a><span class="aviso" data-aviso role="status"></span></div>`);
  const escolha = { cor: q.get('cor') ?? ler('cor', 'noite'), modo: q.get('tema') ?? ler('modo', 'escuro'), casas: q.get('casas') ?? ler('casas', 'tema'), pecas };
  const escuro = matchMedia('(prefers-color-scheme: dark)');
  function vestir() {
    raiz.dataset.cor = escolha.cor; raiz.dataset.tema = escolha.modo === 'auto' ? (escuro.matches ? 'escuro' : 'claro') : escolha.modo; raiz.dataset.tabCor = escolha.casas;
    if (pecas !== escolha.pecas) { pecas = escolha.pecas; tj.redesenhar(); tr.redesenhar(); miniaturas(); verPlano(); }
    $$('[data-por]').forEach((b) => { const [k, v] = b.dataset.por.split(':'); b.setAttribute('aria-pressed', escolha[k] === v); if (k === 'cor') b.dataset.tema = raiz.dataset.tema; });
  }
  $$('[data-por]').forEach((b) => (b.onclick = () => { const [k, v] = b.dataset.por.split(':'); escolha[k] = v; gravar(k, v); vestir(); }));
  escuro.addEventListener('change', vestir);
  let tela = 'hoje';
  function ir() {
    const alvo = location.hash.slice(1) || 'hoje', s = $(`[data-tela="${alvo}"]`);
    if (!s) { $('[data-aviso]').textContent = `${DEST.find(([k]) => k === alvo)?.[1] ?? 'Esta tela'} fica fora da amostra`; return history.replaceState(null, '', `#${tela}`); }
    $('[data-aviso]').textContent = 'Dados de exemplo'; tela = alvo; document.body.dataset.atual = tela;
    $$('[data-tela]').forEach((x) => (x.hidden = x !== s)); $$('nav.destinos a').forEach((a) => (a.hash === `#${tela === 'aparencia' ? 'mapa' : tela}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    scrollTo(0, 0); listar();
  }
  addEventListener('hashchange', ir); document.fonts.ready.then(listar);
  comecar(); momento(0); vestir(); ir();
})();
