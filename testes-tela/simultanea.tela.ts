import { expect, test } from '@playwright/test';
import { abrirPartida, auditar, entrar, lances, minhaVez, tocar } from './apoio.ts';

for (const [largura, altura] of [
  [360, 740],
  [1280, 800],
] as const) {
  test(`simultânea: joga em uma mesa e passa para a próxima em ${largura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await entrar(page);
    await page.getByRole('link', { name: /Simultânea/ }).click();
    await auditar(page, 'montar simultânea');
    await page.getByRole('button', { name: 'Começar com 3 mesas' }).click();
    await expect(page.getByText('3 mesas. Você joga de brancas em todas.')).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `capturas/simultanea-${largura}.png`, fullPage: true });
    await auditar(page, `simultânea em ${largura}`);
    await page.getByRole('link', { name: 'Ir para a mesa 1' }).click();
    for (const mesa of [1, 2, 3]) {
      await expect(page.getByText(`Mesa ${mesa} de 3`)).toBeVisible();
      await minhaVez(page);
      await expect(lances(page)).toHaveCount(0);
      await tocar(page, 'e2', 'e4');
    }
    // De volta à primeira mesa, o rival responde.
    await expect(page.getByText('Mesa 1 de 3')).toBeVisible();
    await expect(lances(page)).toHaveCount(2, { timeout: 40_000 });
    await page.getByRole('button', { name: 'Mais' }).click();
    await page.getByRole('button', { name: 'Desistir' }).click();
    await page.getByRole('button', { name: 'Confirmar desistência' }).click();
    await page.getByRole('link', { name: 'Ver as mesas' }).click();
    await expect(page.getByText('0 de 1 ponto, com 2 mesas abertas.')).toBeVisible();
    await page.goto('/#/jogar');
    await expect(page.getByRole('link', { name: /Simultânea.*sem relógio/s })).toHaveCount(1);
  });
}

test('peças sorteadas: começa de outra fileira, joga e guarda a posição', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await entrar(page);
  await page.getByText('Peças sorteadas').click();
  await page.getByText('Brancas', { exact: true }).click();
  await expect(page.getByText('Com professor')).toBeHidden();
  await auditar(page, 'jogar com peças sorteadas');
  await page.getByRole('button', { name: /^Jogar contra/ }).click();
  await minhaVez(page);
  await tocar(page, 'e2', 'e4');
  await expect(lances(page)).toHaveCount(2, { timeout: 40_000 });
  await page.reload();
  await expect(lances(page)).toHaveCount(2);
});

for (const [nome, largura] of [
  ['celular', 360],
  ['computador', 1280],
] as const) {
  test(`Chess960: roca levando o rei à torre no ${nome}, e o bot responde`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await entrar(page);
    // Rei em f1 e torre em g1: no roque, os dois trocam de casa.
    const fen = 'nr1b1krb/pppppppp/8/8/8/8/PPPPPPPP/NR1B1KRB w KQkq - 0 1';
    await page.goto(`/#/analise/fen/${encodeURIComponent(fen)}`);
    await expect(page.locator('.motor li')).toHaveCount(3, { timeout: 40_000 });
    await page.getByRole('button', { name: 'Jogar daqui contra um bot' }).click();
    await minhaVez(page);
    await tocar(page, 'f1', 'g1');
    await expect(lances(page)).toHaveCount(2, { timeout: 40_000 });
    await expect(page.getByRole('list', { name: 'Lances' })).toContainText('O-O');
    await page.screenshot({ path: `capturas/chess960-${largura}.png` });
    await page.reload();
    await expect(lances(page)).toHaveCount(2);
  });
}

test('análise: joga contra o bot a partir de posição com as pretas na vez', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await entrar(page);
  await page.goto(`/#/analise/fen/${encodeURIComponent('4k3/4p3/8/8/8/8/4P3/4K3 b - - 0 30')}`);
  await page.getByRole('button', { name: 'Jogar daqui contra um bot' }).click();
  await minhaVez(page);
  await page.getByRole('textbox', { name: 'Digitar lance' }).fill('e5');
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  await expect(lances(page)).toHaveCount(2, { timeout: 40_000 });
  await expect(page.getByRole('list', { name: 'Lances' })).toContainText('30…e531');
});

test('partida normal continua com a numeração de sempre', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await entrar(page);
  await abrirPartida(page, { lances: ['e2e4', 'e7e5', 'g1f3', 'b8c6'] });
  await expect(page.getByRole('list', { name: 'Lances' })).toHaveText('1e4e52Cf3Cc6');
});
