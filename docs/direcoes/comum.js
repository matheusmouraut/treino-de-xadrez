// Comportamento comum às três direções: tabuleiro, comentário, dica, revisão, navegação e tema.
(() => {
  const { Chess } = ChessLib;
  const D = window.DADOS;
  const DIR = window.DIRECAO;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NOME = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' };
  const pt = (san) => san.replace(/[KQRN]/g, (l) => ({ K: 'R', Q: 'D', R: 'T', N: 'C' })[l]);
  const chance = (cp) => 100 / (1 + Math.exp(-0.00368208 * cp));
  const numero = (n, san) => `${Math.floor(n / 2) + 1}${n % 2 ? '...' : '.'} ${pt(san)}`;
  const CLASSES = [[0, '✓', 'Melhor'], [2, '✓', 'Excelente'], [5, '✓', 'Bom'], [10, '?!', 'Impreciso'], [20, '?', 'Erro'], [Infinity, '??', 'Erro grave']];
  const classe = (perda) => CLASSES.find(([limite]) => perda <= limite);
  const etiqueta = (perda) => { const [, s, n] = classe(perda); return `<span class="classe ${perda > 5 ? 'ruim' : 'boa'}"><b aria-hidden="true">${s}</b> ${n}</span>`; };
  const posicao = (n) => { const c = new Chess(); for (const m of D.lances.slice(0, n)) c.move(m); return c; };

  const MOMENTOS = [
    { n: 30, fez: 'f3 defendeu g4 e deixou passar uma captura.', pergunta: 'Quantas peças suas miram g6? Quantas a defendem?', tema: 'Tema: contar atacantes e defensores.', peca: 'A peça é o bispo de d3.', certo: 'Só o peão de f7 defende g6. Se ele tomar o bispo, a dama retoma em g6 com xeque.' },
    { n: 54, fez: 'O xeque em g8 adiou a recaptura em d4.', pergunta: 'O que vem antes do xeque?', tema: 'Tema: recaptura.', peca: 'A peça é o peão de e3.', certo: 'Tomar o bispo em d4 recupera material na hora.' },
    { n: 60, fez: 'Tg7 tirou a torre do ataque e deixou a torre preta em c8.', pergunta: 'Sua torre está atacada. O que ela pode capturar antes de fugir?', tema: 'Tema: trocar a peça atacada.', peca: 'A peça é a torre de g8.', certo: 'A torre atacada sai do tabuleiro levando outra torre.' },
  ];
  const melhorDe = (n) => Object.keys(D.posicoes[n])[0];

  function avaliar(n, san, textoCerto) {
    const dado = D.posicoes[n][san];
    const melhor = melhorDe(n);
    if (!dado) return { titulo: pt(san), perda: 0, texto: '', resposta: null };
    const texto = san === melhor ? textoCerto
      : dado.perda <= 5 ? 'Mantém a vantagem que o adversário deixou.'
      : `Depois de ${pt(dado.pv[0] ?? '')}, sua chance de vitória fica ${Math.round(dado.perda)} pontos abaixo do melhor lance.`;
    return { titulo: numero(n, san), perda: dado.perda, texto, resposta: dado.pv[0] };
  }

  // Tabuleiro
  function tabuleiro(el, aoJogar) {
    let jogo = new Chess(), ultimo = [], sel = null, livre = false, foco = 'e2';
    el.innerHTML = Array.from({ length: 64 }, (_, i) => `<button type="button" class="casa${(i + (i >> 3)) & 1 ? ' escura' : ''}" data-c="${'abcdefgh'[i & 7]}${8 - (i >> 3)}"></button>`).join('');
    const casas = $$('.casa', el);
    function desenhar() {
      const destinos = sel ? jogo.moves({ square: sel, verbose: true }).map((m) => m.to) : [];
      for (const b of casas) {
        const c = b.dataset.c, p = jogo.get(c);
        b.classList.toggle('ultimo', ultimo.includes(c));
        b.classList.toggle('sel', sel === c);
        b.classList.toggle('pode', destinos.includes(c));
        b.classList.toggle('toma', destinos.includes(c) && !!p);
        b.tabIndex = c === foco ? 0 : -1;
        b.setAttribute('aria-label', c + (p ? `, ${NOME[p.type]} ${p.color === 'w' ? 'branc' : 'pret'}${'rq'.includes(p.type) ? 'a' : 'o'}` : ', vazia') + (destinos.includes(c) ? ', lance possível' : ''));
        b.innerHTML = (p ? `<svg class="peca ${p.color === 'w' ? 'branca' : 'preta'}" viewBox="0 0 48 48" aria-hidden="true">${PECAS[DIR.pecas][p.type]}</svg>` : '')
          + (c[0] === 'a' ? `<i class="fil" data-t="${c[1]}"></i>` : '') + (c[1] === '1' ? `<i class="col" data-t="${c[0]}"></i>` : '');
      }
    }
    function tocar(c) {
      foco = c;
      if (!livre) return desenhar();
      if (sel && sel !== c) {
        const m = jogo.moves({ square: sel, verbose: true }).filter((x) => x.to === c);
        if (m.length) { sel = null; const feito = jogo.move(m.find((x) => x.promotion === 'q') ?? m[0]); ultimo = [feito.from, feito.to]; desenhar(); return aoJogar(feito.san); }
      }
      sel = jogo.get(c)?.color === jogo.turn() && sel !== c ? c : null;
      desenhar();
    }
    el.addEventListener('click', (e) => { const b = e.target.closest('.casa'); if (b) tocar(b.dataset.c); });
    el.addEventListener('keydown', (e) => {
      const passo = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[e.key];
      if (e.key === 'Escape') { sel = null; return desenhar(); }
      if (!passo) return;
      e.preventDefault();
      const i = casas.indexOf(document.activeElement), k = i + passo;
      if (k < 0 || k > 63 || (Math.abs(passo) === 1 && k >> 3 !== i >> 3)) return;
      foco = casas[k].dataset.c; casas.forEach((b) => (b.tabIndex = b.dataset.c === foco ? 0 : -1)); casas[k].focus();
    });
    return {
      por(n, podeJogar) { jogo = posicao(n); const u = jogo.history({ verbose: true }).at(-1); ultimo = u ? [u.from, u.to] : []; sel = null; livre = podeJogar; desenhar(); },
      responder(san) { const m = jogo.move(san); ultimo = [m.from, m.to]; desenhar(); },
      travar() { livre = false; sel = null; desenhar(); },
      mostrar(san) { jogo.move(san); const m = jogo.history({ verbose: true }).at(-1); ultimo = [m.from, m.to]; livre = false; desenhar(); },
    };
  }

  const capturadas = (n, cor) => {
    const l = posicao(n).history({ verbose: true }).filter((m) => m.captured && m.color !== cor).map((m) => m.captured);
    return l.map((t) => `<svg class="peca mini ${cor === 'w' ? 'branca' : 'preta'}" viewBox="0 0 48 48" aria-hidden="true">${PECAS[DIR.pecas][t]}</svg>`).join('');
  };

  // Tela Jogar
  $('[data-tela="jogar"]').innerHTML = `
    <h1 class="oculto">Partida contra o bot</h1>
    <div class="lado adv"><div class="quem"><b>Bot 1200</b><span class="cap" role="img" aria-label="Peças capturadas por ele: 1 peão">${capturadas(30, 'w')}</span></div><div class="rel" data-rel="p"></div></div>
    <div class="tab" data-tab="jogar" role="group" aria-label="Tabuleiro"></div>
    <div class="lado eu"><div class="quem"><b>Você</b><span class="cap" role="img" aria-label="Peças capturadas por você: 1 peão">${capturadas(30, 'b')}</span></div><div class="rel" data-rel="b"></div></div>
    <div class="painel">
      <div class="comentario" data-com aria-live="polite"></div>
      <ol class="lances" data-lances tabindex="0" aria-label="Lances da partida"></ol>
      <div class="acoes"><button type="button" class="b" data-dica>Dica</button><button type="button" class="b" data-voltar>Voltar lance</button></div>
    </div>`;

  const INICIO = 30;
  const rel = { b: 761, p: 668, vez: 'b' };
  const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const desenharRelogios = () => { for (const c of ['b', 'p']) { const e = $(`[data-rel="${c}"]`); e.classList.toggle('ativo', rel.vez === c); e.innerHTML = (DIR.relogio?.(rel[c], rel.vez === c) ?? '') + `<span class="dig">${mmss(rel[c])}</span>`; } };
  let passoDica = 0, jogada = [], espera;
  const comentar = (quem, corpo, mais) => { $('[data-com]').innerHTML = `<p class="de">${quem}</p><p class="corpo">${corpo}</p>${mais ? `<details><summary>Ver mais</summary><p>${mais}</p></details>` : ''}`; };
  const listar = () => {
    const l = [...D.lances.slice(0, INICIO), ...jogada], el = $('[data-lances]');
    el.innerHTML = Array.from({ length: Math.ceil(l.length / 2) }, (_, i) => `<li><span class="num">${i + 1}</span>${[l[2 * i], l[2 * i + 1]].map((s, k) => (s ? `<span class="lan ${k ? 'dele' : 'meu'}${2 * i + k === l.length - 1 ? ' atual' : ''}">${pt(s)}</span>` : '<span class="lan"></span>')).join('')}</li>`).join('');
    requestAnimationFrame(() => { el.scrollLeft = el.scrollWidth; el.scrollTop = el.scrollHeight; });
  };
  const tj = tabuleiro($('[data-tab="jogar"]'), (san) => {
    const r = avaliar(INICIO, san, MOMENTOS[0].certo);
    jogada = [san]; rel.vez = 'p'; tj.travar(); listar(); desenharRelogios();
    comentar(`<b>Você: ${r.titulo}</b> ${etiqueta(r.perda)}`, r.texto);
    $('[data-dica]').disabled = true;
    espera = setTimeout(() => { if (r.resposta) { tj.responder(r.resposta); jogada.push(r.resposta); listar(); } rel.vez = 'b'; desenharRelogios(); }, 1100);
  });
  function comecar() {
    clearTimeout(espera); passoDica = 0; jogada = []; rel.vez = 'b'; tj.por(INICIO, true); listar(); desenharRelogios(); $('[data-dica]').disabled = false; $('[data-dica]').textContent = 'Dica';
    comentar('<b>Bot 1200: 15... g6</b>', 'Tira h7 do alcance do seu bispo e da sua dama. O lance deixou uma chance para você.', 'Antes dele a posição estava equilibrada. Compare quantas peças atacam e quantas defendem as casas em volta do rei preto.');
  }
  $('[data-dica]').onclick = (e) => {
    const m = MOMENTOS[0], passos = [m.pergunta, m.tema, m.peca, `O lance é ${numero(INICIO, melhorDe(INICIO))}.`];
    comentar(`<b>Dica ${passoDica + 1} de 4</b>`, passos[passoDica]);
    passoDica = Math.min(passoDica + 1, 3); e.target.textContent = 'Mais uma dica';
  };
  $('[data-voltar]').onclick = comecar;
  setInterval(() => { if (location.hash === '#jogar' && !document.hidden && rel[rel.vez] > 0) { rel[rel.vez]--; desenharRelogios(); } }, 1000);

  // Tela Revisão
  const perdas = D.perda.filter((_, i) => i % 2 === 0);
  const precisao = Math.round(perdas.reduce((s, l) => s + Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * l) - 3.1669)), 0) / perdas.length);
  $('[data-tela="revisao"]').innerHTML = `
    <header class="resumo"><h1>Vitória em 41 lances</h1><p>Gambito da Dama Recusado, variante das trocas. Precisão de ${precisao}%.</p></header>
    <div class="grafico" data-graf></div>
    <div class="tab" data-tab="revisao" role="group" aria-label="Tabuleiro"></div>
    <div class="momento"><div data-mom aria-live="polite"></div>
      <div class="acoes"><button type="button" class="b" data-ver>Ver resposta</button><button type="button" class="b forte" data-prox>Próximo momento</button></div></div>
    <aside class="licao"><h2>Lição desta partida</h2><p>Antes de cada lance, olhe todas as capturas, também as que parecem perder uma peça.</p><button type="button" class="b" data-cartao aria-pressed="false">Guardar como cartão</button></aside>`;
  const pontos = D.cp.map((cp, i) => [(i / (D.cp.length - 1)) * 100, 100 - chance(cp)]);
  $('[data-graf]').innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Chance de vitória das brancas ao longo da partida">${DIR.grafico(pontos)}</svg>`
    + MOMENTOS.map((m, i) => `<button type="button" class="marca" data-m="${i}" style="left:${(m.n / (D.cp.length - 1)) * 100}%" aria-label="Momento ${i + 1}, lance ${m.n / 2 + 1}"><span>${m.n / 2 + 1}</span></button>`).join('');
  let atual = 0;
  const falar = (de, corpo) => { $('[data-mom]').innerHTML = `<p class="de">${de}</p><p class="corpo">${corpo}</p>`; };
  const tr = tabuleiro($('[data-tab="revisao"]'), (san) => {
    const m = MOMENTOS[atual], r = avaliar(m.n, san, m.certo);
    tr.travar();
    falar(`<b>${r.titulo}</b> ${etiqueta(r.perda)}`, r.texto);
    $('[data-ver]').textContent = r.perda > 5 ? 'Tentar de novo' : 'Repetir';
    $('[data-ver]').dataset.acao = 'repetir';
  });
  function momento(i) {
    atual = i; const m = MOMENTOS[i];
    tr.por(m.n, true);
    falar(`<b>Você jogou ${numero(m.n, D.lances[m.n])}</b> ${etiqueta(D.perda[m.n])}`, `${m.fez} ${m.pergunta}`);
    $('[data-ver]').textContent = 'Ver resposta'; $('[data-ver]').dataset.acao = 'ver';
    $('[data-prox]').textContent = i === MOMENTOS.length - 1 ? 'Voltar ao primeiro' : 'Próximo momento';
    $$('.marca').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  }
  $('[data-ver]').onclick = (e) => {
    if (e.target.dataset.acao === 'repetir') return momento(atual);
    const m = MOMENTOS[atual], s = melhorDe(m.n);
    tr.por(m.n, false); tr.mostrar(s); falar(`<b>${numero(m.n, s)}</b> ${etiqueta(0)}`, m.certo);
    e.target.textContent = 'Tentar de novo'; e.target.dataset.acao = 'repetir';
  };
  $('[data-prox]').onclick = () => momento((atual + 1) % MOMENTOS.length);
  $('[data-graf]').onclick = (e) => { const b = e.target.closest('[data-m]'); if (b) momento(+b.dataset.m); };
  $('[data-cartao]').onclick = (e) => { const on = e.target.getAttribute('aria-pressed') !== 'true'; e.target.setAttribute('aria-pressed', on); e.target.textContent = on ? '✓ Cartão guardado' : 'Guardar como cartão'; };

  // Plano do dia: proporção da especificação para 30 minutos (8, 12, 10)
  const PLANOS = { 15: [4, 6, 5], 30: [8, 12, 10], 60: [16, 24, 20] };
  const planejar = (t) => {
    $$('[data-tempo]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.tempo === t));
    $$('[data-min]').forEach((e) => (e.textContent = `${PLANOS[t][+e.dataset.min]} min`));
    DIR.plano?.(PLANOS[t], t);
  };
  $$('[data-tempo]').forEach((b) => (b.onclick = () => planejar(+b.dataset.tempo)));
  $$('[data-mini]').forEach((e) => { tabuleiro(e, () => {}).por(+e.dataset.mini, false); $$('.casa', e).forEach((c) => { const s = document.createElement('span'); s.className = c.className; s.innerHTML = c.innerHTML; c.replaceWith(s); }); e.setAttribute('aria-hidden', 'true'); });

  // Navegação, tema e faixa da amostra
  const q = new URLSearchParams(location.search);
  const temaInicial = q.get('tema') ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro');
  const OUTRAS = [['a-planilha', 'A'], ['b-relogio', 'B'], ['c-caixa', 'C']];
  document.body.insertAdjacentHTML('afterbegin', `<div class="amostra" role="region" aria-label="Controles da amostra"><a href="index.html">Amostra</a>${OUTRAS.map(([f, l]) => `<a data-dir="${f}"${l === DIR.letra ? ' aria-current="page"' : ''} aria-label="Direção ${l}">${l}</a>`).join('')}<span class="aviso" data-aviso role="status">Dados de exemplo</span><button type="button" data-tema-b></button></div>`);
  const ligar = () => $$('[data-dir]').forEach((a) => (a.href = `${a.dataset.dir}.html?tema=${document.documentElement.dataset.tema}${location.hash}`));
  const tema = (t) => { document.documentElement.dataset.tema = t; $('[data-tema-b]').textContent = t === 'claro' ? 'Escuro' : 'Claro'; ligar(); };
  $('[data-tema-b]').onclick = () => tema(document.documentElement.dataset.tema === 'claro' ? 'escuro' : 'claro');
  const ICONES = {
    hoje: '<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm1.200 9.500-4.200 3-1.200-1.600 3.200-2.300V6.500h2.200Z"/>',
    jogar: '<path d="M6 21v-2.200c2.700-1.300 4-3.700 4.200-7H8.500V9.700h1.400a4 4 0 1 1 4.200 0h1.400v2.100h-1.700c.2 3.300 1.500 5.700 4.200 7V21Z"/>',
    treinar: '<path d="M4 7.500 15 4l4.500 13.500L8.500 21Zm3 1.200 2.700 8.500 6.800-2.200-2.700-8.400Z"/>',
    estudar: '<path d="M3 5c3.500-.8 6.500-.3 8.200 1.200V20C9.500 18.700 6.500 18.200 3 19Zm18 0c-3.500-.8-6.500-.3-8.200 1.200V20c1.700-1.300 4.700-1.800 8.200-1Z"/>',
    perfil: '<path d="M10.900 2h2.200v2h2v2.200h-2V8c4.800-.8 7 3 4.900 7.200L17 17H7l-1-1.800C3.900 11 6.100 7.200 10.900 8V6.200h-2V4h2ZM6.500 18.500h11V21h-11Z"/>',
  };
  const DEST = [['hoje', 'Hoje'], ['jogar', 'Jogar'], ['treinar', 'Treinar'], ['estudar', 'Estudar'], ['perfil', 'Perfil']];
  $('nav.destinos').innerHTML = DEST.map(([k, n]) => `<a href="#${k}">${DIR.semIcones ? '' : `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[k]}</svg>`}<span>${n}</span></a>`).join('');
  const telas = ['hoje', 'jogar', 'revisao'];
  let tela = 'hoje';
  function ir() {
    const alvo = location.hash.slice(1) || 'hoje';
    if (!telas.includes(alvo)) {
      $('[data-aviso]').textContent = `${DEST.find(([k]) => k === alvo)?.[1] ?? 'Esta tela'} fica fora da amostra`;
      history.replaceState(null, '', '#' + tela);
      return;
    }
    $('[data-aviso]').textContent = 'Dados de exemplo';
    tela = alvo; document.body.dataset.atual = tela;
    $$('[data-tela]').forEach((s) => (s.hidden = s.dataset.tela !== tela));
    $$('nav.destinos a').forEach((a) => (a.hash === '#' + tela ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    scrollTo(0, 0); ligar(); listar();
  }
  addEventListener('hashchange', ir);
  comecar(); momento(0); planejar(30); tema(temaInicial); ir();
})();
