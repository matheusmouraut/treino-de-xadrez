import { expect, test } from '@playwright/test';
import { abrirPartida, auditar, entrar, lances, minhaVez, tocar } from './apoio.ts';

for (const [largura, altura] of [
  [360, 740],
  [1280, 800],
] as const) {
  test(`professor avisa, dá dica e troca de plano em ${largura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await entrar(page);
    // O bispo e a dama das pretas miram f2.
    await abrirPartida(page, {
      modo: 'professor',
      lances: 'e2e4 e7e5 b1c3 f8c5 a2a3 d8h4'.split(' '),
    });
    await minhaVez(page);
    await expect(page.locator('.professor').getByText(/ameaça xeque-mate/)).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByRole('button', { name: /Terminar o desenvolvimento/ })).toBeVisible();
    await page.screenshot({ path: `capturas/professor-ameaca-${largura}.png` });
    await auditar(page, `ameaça em ${largura}`);

    const tabuleiro = page.locator('.area-do-tabuleiro');
    const topo = (await tabuleiro.boundingBox())?.y;
    const barra = page.locator('.acoes').first();
    const caixaDasAcoes = await barra.boundingBox();
    const acoes = caixaDasAcoes?.y;
    // Tudo que se usa a cada lance cabe sem rolar.
    expect((acoes ?? 0) + (caixaDasAcoes?.height ?? 0)).toBeLessThanOrEqual(altura);
    await page.getByRole('button', { name: 'Dica' }).click();
    await expect(page.locator('.professor')).toContainText('?');
    await page.getByRole('button', { name: 'Dica' }).click();
    expect((await tabuleiro.boundingBox())?.y).toBe(topo);
    expect((await barra.boundingBox())?.y).toBe(acoes);

    await page.getByRole('button', { name: 'Explicar' }).click();
    const explicacao = page.locator('dialog[open]');
    await expect(explicacao).toContainText('Seu lance');
    await expect(explicacao).toContainText('O lance do adversário');
    await page.screenshot({ path: `capturas/professor-explicar-${largura}.png` });
    await auditar(page, `explicação em ${largura}`);
    await page.getByRole('button', { name: 'Voltar ao jogo' }).click();

    await page.locator('.plano').click();
    await page.getByRole('button', { name: 'Ainda não sei' }).click();
    await expect(page.getByText('O que o último lance do adversário quer?')).toBeVisible();
    await page.screenshot({ path: `capturas/professor-planos-${largura}.png` });
    await auditar(page, `planos em ${largura}`);
    await page.getByRole('button', { name: 'Jogar sem plano' }).click();
    await expect(page.locator('.plano')).toContainText(/Sem objetivo|A posição mudou/, {
      timeout: 30_000,
    });

    await expect(page.locator('dialog[open]')).toHaveCount(0);

    await page.getByRole('button', { name: 'Mais' }).click();
    await page.getByRole('button', { name: 'Calar o professor' }).click();

    // Jogar no meio da análise não trava o adversário.
    await tocar(page, 'd1', 'f3');
    await expect(lances(page)).toHaveCount(8, { timeout: 30_000 });
    await expect(page.locator('.plano')).toBeEnabled({ timeout: 30_000 });
    await expect(page.locator('.professor > div > p')).toHaveText('');
    await page.screenshot({ path: `capturas/professor-depois-${largura}.png` });
  });
}

test('sem ameaça, o professor explica os dois lances e põe o selo no tabuleiro', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await entrar(page);
  await abrirPartida(page, { modo: 'professor', lances: 'e2e4 e7e5 g1f3 b8c6'.split(' ') });
  await minhaVez(page);
  await expect(page.locator('.professor')).toContainText('Cf3, teoria', { timeout: 30_000 });
  await expect(page.locator('.professor')).toContainText('Cc6, teoria');
  await expect(page.locator('.selo-na-casa')).toHaveCount(2);
  // A última linha aparece inteira.
  const caixa = await page.locator('.professor').boundingBox();
  const ultima = await page.locator('.professor > div > p').last().boundingBox();
  expect((ultima?.y ?? 0) + (ultima?.height ?? 0)).toBeLessThanOrEqual(
    (caixa?.y ?? 0) + (caixa?.height ?? 0),
  );
  await page.screenshot({ path: 'capturas/professor-fala-360.png' });
  await auditar(page, 'fala do professor');
});

test('partida séria não mostra professor, dica nem plano', async ({ page }) => {
  await entrar(page);
  await abrirPartida(page, { modo: 'seria', lances: ['e2e4', 'e7e5'] });
  await minhaVez(page);
  await expect(page.locator('.professor, .plano')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Dica' })).toHaveCount(0);
});
