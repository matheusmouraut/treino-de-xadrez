import { expect, test } from '@playwright/test';
import { abrirPartida, auditar, entrar, tocar } from './apoio.ts';

// Brancas soltam o cavalo em e5 e perdem a partida.
const PERDIDA = {
  lances: 'e2e4 e7e5 g1f3 b8c6 f3e5 c6e5 d2d4 e5c6 f1c4 g8f6 e1g1 f6e4 f1e1 d7d5 c4b3 f8e7'.split(
    ' ',
  ),
  personagem: 'juca',
  rating: 900,
  modo: 'seria',
  fim: { resultado: '0-1', motivo: 'desistência' },
};

for (const [largura, altura] of [
  [360, 740],
  [1280, 800],
] as const) {
  test(`revisar, tentar o momento de novo e receber dicas em ${largura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await entrar(page);
    await abrirPartida(page, PERDIDA);
    await page.getByRole('link', { name: 'Revisar a partida' }).click();
    const comecar = page.getByRole('button', { name: /^Tentar de novo/ });
    await expect(comecar).toBeVisible({ timeout: 45_000 });
    // Qual erro custou mais depende de quanto o motor pensou. Haver uma lição, não.
    await expect(page.locator('.licao .titulo')).toHaveCount(1);
    await page.screenshot({ path: `capturas/revisao-resumo-${largura}.png` });
    await auditar(page, `resumo em ${largura}`);

    await page.getByRole('button', { name: 'e4', exact: true }).click();
    await expect(page.getByText('Teoria')).toBeVisible();
    await page.getByRole('button', { name: /^Cxe5/ }).first().click();
    await expect(page.getByText('O cavalo de e5 pode ser tomado com Cxe5.')).toBeVisible();
    await page.screenshot({ path: `capturas/revisao-lance-${largura}.png` });
    await auditar(page, `lance em ${largura}`);

    // Avançar cabe na tela sem rolar.
    const avancar = await page.getByRole('button', { name: 'Próximo lance' }).boundingBox();
    expect((avancar?.y ?? 0) + (avancar?.height ?? 0)).toBeLessThanOrEqual(altura);
    await page.locator('.fala summary').click();
    await expect(page.locator('.cg-shapes line')).toHaveCount(1);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `capturas/revisao-melhor-${largura}.png` });

    await page.getByRole('button', { name: 'Resumo' }).click();
    await comecar.click();
    await expect(page.getByText('O que você jogaria aqui?')).toBeVisible();
    const tabuleiro = page.locator('.area-do-tabuleiro');
    const topo = (await tabuleiro.boundingBox())?.y;
    await tocar(page, 'f3', 'e5');
    await expect(page.getByText('Cxe5 foi o lance da partida. Procure outro.')).toBeVisible();
    await page.getByRole('button', { name: 'Dica 1 de 3' }).click();
    await expect(page.locator('.dicas li')).toHaveCount(1);
    await page.screenshot({ path: `capturas/revisao-momento-${largura}.png` });
    await tocar(page, 'd2', 'd4');
    await expect(page.getByText(/É o melhor lance|Esse também resolve/)).toBeVisible();
    expect((await tabuleiro.boundingBox())?.y).toBe(topo);
    await page.screenshot({ path: `capturas/revisao-resposta-${largura}.png` });
    await auditar(page, `resposta em ${largura}`);
  });
}

test('sair no meio da análise e voltar aproveita o que já foi feito', async ({ page }) => {
  await entrar(page);
  await abrirPartida(page, PERDIDA);
  await page.goto('/#/revisao/teste');
  await expect(page.getByText(/^Avaliando a posição 1[2-7] de 17/)).toBeVisible({
    timeout: 40_000,
  });
  await page.getByRole('link', { name: 'Voltar à partida' }).click();
  await page.goto('/#/revisao/teste');
  await expect(page.getByRole('button', { name: /^Tentar de novo/ })).toBeVisible({
    timeout: 40_000,
  });
});
