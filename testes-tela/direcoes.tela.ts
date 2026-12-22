import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const TELAS = ['hoje', 'jogar', 'revisao', 'mapa', 'aparencia'];
const TEMAS = ['noite', 'azulejo', 'barro', 'ipe', 'jabuticaba', 'contraste'];
const LARGURAS = [360, 412, 768, 1280];
const pagina = pathToFileURL(resolve('docs/direcoes/app.html')).href;
const endereco = (tela: string, cor = 'noite', modo = 'escuro') =>
  `${pagina}?cor=${cor}&tema=${modo}#${tela}`;

const LINHAS = {
  'Atacar a ala da dama': 'g1f3 e1g1 g5f4 d1c2 a1b1 f3e5 b2b4 c3e2 b4b5'.split(' '),
  'Abrir o centro': 'g1e2 d1c2 e1g1 g5f4 f2f3 e3e4'.split(' '),
};

async function abrir(page: Page, tela: string, cor: string, modo: string) {
  await page.goto('about:blank');
  await page.goto(endereco(tela, cor, modo));
  await page.evaluate(() => document.fonts.ready);
  if (tela === 'jogar') await page.getByRole('button', { name: 'Atacar a ala' }).click();
}

async function auditar(page: Page, onde: string) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect
    .soft(
      violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`),
      onde,
    )
    .toEqual([]);
}

for (const modo of ['claro', 'escuro']) {
  for (const tela of TELAS) {
    test(`${tela} ${modo}: cabe na tela e passa na auditoria`, async ({ page }) => {
      const erros: string[] = [];
      page.on('pageerror', (erro) => erros.push(erro.message));
      for (const largura of LARGURAS) {
        await page.setViewportSize({ width: largura, height: largura < 700 ? 780 : 860 });
        await abrir(page, tela, 'noite', modo);
        const sobra = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect.soft(sobra, `${tela} em ${largura}`).toBeLessThanOrEqual(0);
        await page.screenshot({ path: `capturas/app-${tela}-${largura}-noite-${modo}.png` });
        if (largura === 360 || largura === 1280) await auditar(page, `${tela} em ${largura}`);
      }
      expect(erros).toEqual([]);
    });
  }

  for (const cor of TEMAS.slice(1)) {
    test(`tema ${cor} ${modo}: contraste em todas as telas`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 780 });
      for (const tela of TELAS) {
        await abrir(page, tela, cor, modo);
        await page.screenshot({ path: `capturas/app-${tela}-360-${cor}-${modo}.png` });
        await auditar(page, `${tela} em ${cor}`);
      }
    });
  }
}

for (const [plano, lances] of Object.entries(LINHAS)) {
  test(`o plano "${plano}" vai até o fim sem mexer o tabuleiro`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.clock.install();
    await page.goto(endereco('jogar'));
    await page.getByRole('button', { name: plano }).click();
    const tabuleiro = page.locator('[data-tab="jogar"]');
    const topo = (await tabuleiro.boundingBox())?.y;
    for (const lance of lances) {
      await tabuleiro.locator(`.minha[data-c="${lance.slice(0, 2)}"]`).click({ timeout: 8000 });
      await tabuleiro.locator(`[data-c="${lance.slice(2)}"]`).click();
      expect((await tabuleiro.boundingBox())?.y).toBe(topo);
      await page.clock.runFor(2500);
      expect((await tabuleiro.boundingBox())?.y).toBe(topo);
    }
    await expect(page.locator('[data-fala]')).toContainText('Plano completo');
    await expect(page.locator('[data-peao="jogar"] [data-humor="contente"]')).toBeVisible();
  });
}

test('avisa quando o plano ignora uma ameaça', async ({ page }) => {
  await page.goto(endereco('jogar'));
  await page.getByRole('button', { name: 'Atacar a ala' }).click();
  const casa = (c: string) => page.locator(`[data-tab="jogar"] [data-c="${c}"]`);
  for (const [de, para] of [
    ['g1', 'f3'],
    ['e1', 'g1'],
  ] as const) {
    await page.locator(`[data-tab="jogar"] .minha[data-c="${de}"]`).click();
    await casa(para).click();
  }
  await expect(page.locator('[data-fala]')).toContainText('O plano espera um lance');
  await expect(page.locator('[data-peao="jogar"] [data-humor="alerta"]')).toBeVisible();
  await casa('d1').dragTo(casa('c2'));
  await expect(page.locator('[data-fala]')).toContainText('Erro grave');
  await page.getByRole('button', { name: 'Voltar o lance' }).click();
  await page.getByRole('button', { name: 'Dica' }).click();
  await expect(page.locator('[data-fala]')).toContainText('o bispo de g5');
});

test('revisão aceita o lance certo', async ({ page }) => {
  await page.goto(endereco('revisao'));
  const casa = (c: string) => page.locator(`[data-tab="revisao"] [data-c="${c}"]`);
  await casa('d3').click();
  await casa('g6').click();
  await expect(page.locator('[data-mom]')).toContainText('Melhor');
});

test('troca tema, tabuleiro e peças e lembra a escolha', async ({ page }) => {
  await page.goto(`${pagina}#aparencia`);
  const raiz = page.locator('html');
  await page.getByRole('button', { name: 'Ipê' }).click();
  await page.getByRole('button', { name: 'Claro', exact: true }).click();
  await page.getByRole('button', { name: 'Madeira' }).click();
  const antes = await page.locator('[data-tab="jogar"] [data-c="g1"]').innerHTML();
  await page.getByRole('button', { name: 'Geométrica' }).click();
  expect(await page.locator('[data-tab="jogar"] [data-c="g1"]').innerHTML()).not.toBe(antes);
  await page.reload();
  await expect(raiz).toHaveAttribute('data-cor', 'ipe');
  await expect(raiz).toHaveAttribute('data-tema', 'claro');
  await expect(raiz).toHaveAttribute('data-tab-cor', 'madeira');
  await expect(page.getByRole('button', { name: 'Geométrica' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});
