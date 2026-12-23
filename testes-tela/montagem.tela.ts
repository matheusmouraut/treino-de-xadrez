import { expect, test } from '@playwright/test';
import { auditar, centro, entrar, tocar } from './apoio.ts';

for (const [largura, altura] of [
  [360, 740],
  [1280, 800],
] as const) {
  test(`monta uma posição peça por peça e leva para a análise em ${largura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await entrar(page);
    await page.goto('/#/analise');
    await page.getByRole('link', { name: /Montar posição/ }).click();
    await expect(page.getByText('Ainda pode rocar')).toBeVisible();
    const analisar = page.getByRole('button', { name: 'Analisar esta posição' });
    await page.getByRole('button', { name: 'Esvaziar' }).click();
    await expect(page.getByText('O tabuleiro está vazio.')).toBeVisible();
    await expect(analisar).toBeDisabled();
    await expect(page.getByText('Ainda pode rocar')).toBeHidden();

    const por = async (peca: string, ...casas: string[]) => {
      await page.getByRole('button', { name: peca, exact: true }).click();
      // No celular, tocar em um botão pode rolar a tela.
      await page.evaluate(() => scrollTo(0, 0));
      await tocar(page, ...casas);
    };
    await por('Rei branco', 'f6');
    await por('Dama branca', 'g1', 'a1');
    await por('Rei preto', 'h8');
    await por('Apagar', 'a1');
    await expect(page.locator('.area-do-tabuleiro piece:not(.ghost)')).toHaveCount(3);
    // Dama em g1 vai a g6 com a ferramenta de mover.
    await por('Mover', 'g1', 'g6');
    await expect(analisar).toBeEnabled();
    // Prova que os toques seguidos valeram: a dama chegou a g6.
    await page.waitForTimeout(400);
    const { x, y } = await centro(page, 'g6');
    const dama = await page.locator('.area-do-tabuleiro piece.queen').boundingBox();
    expect(dama && dama.x < x && dama.x + dama.width > x).toBe(true);
    expect(dama && dama.y < y && dama.y + dama.height > y).toBe(true);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `capturas/montagem-${largura}.png`, fullPage: true });
    await auditar(page, `montagem em ${largura}`);
    await analisar.click();
    await expect(page.locator('.motor li').first()).toContainText('mate em 1', { timeout: 40_000 });
    // Voltar para editar traz a mesma posição.
    await page.getByRole('link', { name: /Montar posição/ }).click();
    await expect(page.locator('.area-do-tabuleiro piece:not(.ghost)')).toHaveCount(3);
  });
}
