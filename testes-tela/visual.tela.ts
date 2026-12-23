import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { abrirPartida, auditar, entrar, gravar, minhaVez } from './apoio.ts';

const LARGURAS = [360, 412, 768, 1280];
const CORES = ['noite', 'azulejo', 'barro', 'ipe', 'jabuticaba', 'contraste'];
const MEIO =
  'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c4d5 e6d5 c1g5 f8e7 e2e3 c7c6 f1d3 e8g8 d1c2 b8d7 g1f3 f8e8 e1g1 d7f8 a1b1 a7a5 g5f6 e7f6 a2a3 g7g6 b2b4 a5b4 a3b4 f8e6'.split(
    ' ',
  );
const partida = {
  lances: MEIO,
  personagem: 'milton',
  rating: 1300,
  ritmo: { base: 600_000, acrescimo: 0 },
  relogios: MEIO.map((_, i) => 600_000 - i * 9000),
  restante: { white: 461_000, black: 402_000 },
  modo: 'livre',
};

const TELAS: Record<string, (page: Page) => Promise<unknown>> = {
  conversa: (page) => page.goto('/#/conversa'),
  jogar: (page) => page.goto('/#/jogar'),
  partida: async (page) => {
    await abrirPartida(page, partida, 'meio');
    await minhaVez(page);
  },
  fim: (page) => page.goto('/#/partida/vencida'),
  perfil: (page) => page.goto('/#/perfil'),
  aparencia: (page) => page.goto('/#/aparencia'),
};

async function preparar(page: Page, cor: string, modo: string) {
  await entrar(page);
  await page.evaluate(
    (valor) => localStorage.setItem('xadrez-preferencias', JSON.stringify(valor)),
    { cor, modo },
  );
  await abrirPartida(
    page,
    {
      ...partida,
      ritmo: null,
      personagem: 'juca',
      rating: 900,
      lances: 'e2e4 e7e5 f1c4 b8c6 d1h5 g8f6 h5f7'.split(' '),
      fim: { resultado: '1-0', motivo: 'mate' },
    },
    'vencida',
  );
  await gravar(page, 'forcas', {
    categoria: 'rápida',
    rating: 1120,
    desvio: 95,
    volatilidade: 0.06,
    partidas: 12,
  });
  await page.reload();
}

for (const modo of ['claro', 'escuro']) {
  test(`larguras, modo ${modo}`, async ({ page }) => {
    const erros: string[] = [];
    page.on('pageerror', (erro) => erros.push(erro.message));
    await preparar(page, 'noite', modo);
    for (const [tela, abrir] of Object.entries(TELAS)) {
      await abrir(page);
      for (const largura of LARGURAS) {
        await page.setViewportSize({ width: largura, height: largura < 700 ? 780 : 860 });
        await page.evaluate(() => document.fonts.ready);
        // O tabuleiro se ajusta no quadro seguinte à mudança de largura.
        await expect
          .poll(
            () =>
              page.evaluate(
                () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
              ),
            { message: `${tela} em ${largura}`, timeout: 2000 },
          )
          .toBeLessThanOrEqual(0);
        await page.screenshot({ path: `capturas/${tela}-${largura}-noite-${modo}.png` });
        if (largura === 360 || largura === 1280) await auditar(page, `${tela} em ${largura}`);
      }
    }
    expect(erros).toEqual([]);
  });

  for (const cor of CORES.slice(1)) {
    test(`contraste no tema ${cor} ${modo}`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 780 });
      await preparar(page, cor, modo);
      for (const [tela, abrir] of Object.entries(TELAS)) {
        await abrir(page);
        await page.screenshot({ path: `capturas/${tela}-360-${cor}-${modo}.png` });
        await auditar(page, `${tela} em ${cor} ${modo}`);
      }
    });
  }
}

test('aparência muda na hora e continua depois de recarregar', async ({ page }) => {
  await entrar(page);
  await page.goto('/#/aparencia');
  const raiz = page.locator('html');
  await page.getByRole('radio', { name: 'Ipê' }).check();
  await page.getByRole('radio', { name: 'Claro' }).check();
  await page.getByRole('radio', { name: 'Madeira' }).check();
  const peca = page.locator('.previa piece.white.knight').first();
  const antes = await peca.evaluate((e) => getComputedStyle(e).backgroundImage);
  await page.getByRole('radio', { name: 'Geométrica' }).check();
  expect(await peca.evaluate((e) => getComputedStyle(e).backgroundImage)).not.toBe(antes);
  await page.reload();
  await expect(raiz).toHaveAttribute('data-cor', 'ipe');
  await expect(raiz).toHaveAttribute('data-tema', 'claro');
  await expect(raiz).toHaveAttribute('data-tab-cor', 'madeira');
});

test('o tabuleiro cabe inteiro e aproveita a tela', async ({ page }) => {
  await preparar(page, 'noite', 'escuro');
  await TELAS.partida?.(page);
  // Largura, altura e o menor tabuleiro aceitável em cada tela.
  for (const [largura, altura, minimo] of [
    [360, 640, 360],
    [780, 360, 220],
    [768, 1024, 640],
    [1024, 768, 470],
    [1280, 720, 560],
  ] as const) {
    await page.setViewportSize({ width: largura, height: altura });
    const caixa = await page.locator('.area-do-tabuleiro').boundingBox();
    const tela = `${largura}x${altura}`;
    expect.soft(caixa?.width, tela).toBeGreaterThanOrEqual(minimo);
    expect.soft((caixa?.y ?? 0) + (caixa?.height ?? 0), tela).toBeLessThanOrEqual(altura);
    await page.screenshot({ path: `capturas/mesa-${tela}.png` });
  }
});

test('no celular, jogar está a um toque e o menu sobe do rodapé', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await entrar(page);
  const botao = page.getByRole('button', { name: /^Jogar contra/ });
  await expect(botao).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: 'capturas/celular-jogar.png' });
  await botao.click();
  await page.getByRole('button', { name: 'Mais', exact: true }).click();
  const menu = page.getByRole('dialog', { name: 'Mais opções' });
  await expect(async () => {
    const caixa = await menu.boundingBox();
    expect((caixa?.y ?? 0) + (caixa?.height ?? 0)).toBe(640);
  }).toPass();
  await page.screenshot({ path: 'capturas/celular-menu.png' });
});

test('cores das classes têm contraste em todos os temas, claros e escuros', async ({ page }) => {
  await entrar(page);
  await page.evaluate(() => {
    const classes = [
      'genial unico melhor excelente bom teoria impreciso chance-perdida erro grave',
    ].flatMap((c) => c.split(' '));
    const caixa = document.createElement('div');
    caixa.id = 'amostra';
    for (const fundo of ['fundo', 'papel']) {
      const p = document.createElement('p');
      p.style.background = `var(--${fundo})`;
      for (const c of classes) {
        p.insertAdjacentHTML(
          'beforeend',
          `<span class="classe" data-classe="${c}">${c}</span> <span class="selo" data-classe="${c}"><span>??</span></span> `,
        );
      }
      caixa.append(p);
    }
    document.querySelector('main')?.prepend(caixa);
  });
  for (const cor of ['noite', 'azulejo', 'barro', 'ipe', 'jabuticaba', 'contraste']) {
    for (const tema of ['claro', 'escuro']) {
      await page.evaluate(
        ([c, t]) => Object.assign(document.documentElement.dataset, { cor: c, tema: t }),
        [cor, tema],
      );
      const { violations } = await new AxeBuilder({ page })
        .include('#amostra')
        .withRules(['color-contrast'])
        .analyze();
      expect
        .soft(
          violations.flatMap((v) => v.nodes.map((n) => n.html)),
          `${cor} ${tema}`,
        )
        .toEqual([]);
    }
  }
});
