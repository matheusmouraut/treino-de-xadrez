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
    await expect(page.getByText(/ameaça xeque-mate/)).toBeVisible({ timeout: 30_000 });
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

test('partida séria não mostra professor, dica nem plano', async ({ page }) => {
  await entrar(page);
  await abrirPartida(page, { modo: 'seria', lances: ['e2e4', 'e7e5'] });
  await minhaVez(page);
  await expect(page.locator('.professor, .plano')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Dica' })).toHaveCount(0);
});
