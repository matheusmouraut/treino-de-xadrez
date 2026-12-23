import { expect, test } from '@playwright/test';
import { auditar, entrar, tocar } from './apoio.ts';

for (const [largura, altura] of [
  [360, 740],
  [1280, 800],
] as const) {
  test(`partida comentada: acha o lance, segue e chega ao fim em ${largura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await entrar(page);
    await page.goto('/#/estudar/meio-jogo');
    await expect(page.getByText('0 de 3 momentos').first()).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `capturas/partidas-lista-${largura}.png` });
    await auditar(page, `lista de partidas em ${largura}`);
    await page.getByRole('link', { name: /A imortal peruana/ }).click();
    await expect(page.getByText('Esteban Canal contra Amador')).toBeVisible();
    await page.getByRole('button', { name: 'Dxa1+', exact: true }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `capturas/partida-comentada-${largura}.png` });
    await auditar(page, `partida comentada em ${largura}`);
    await page.getByRole('button', { name: 'Agora você' }).click();
    await page.waitForTimeout(300);
    await tocar(page, 'c3', 'd1');
    await expect(page.getByText(/Cd1 não é a resposta/)).toBeVisible();
    await page.waitForTimeout(300);
    await tocar(page, 'e1', 'd2');
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByText('A partida segue daqui.')).toBeVisible();
    await page.getByRole('button', { name: 'Avançar' }).click();
    await page.getByRole('button', { name: 'Agora você' }).click();
    await page.waitForTimeout(300);
    await tocar(page, 'f3', 'c6');
    await page.getByRole('button', { name: 'Continuar' }).click();
    await page.getByRole('button', { name: 'Avançar' }).click();
    await page.getByRole('button', { name: 'Avançar' }).click();
    await expect(page.getByText(/mate de Boden/)).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `capturas/partida-fim-${largura}.png` });
    await auditar(page, `fim da partida em ${largura}`);
    await page.getByRole('link', { name: 'Meio-jogo' }).click();
    await expect(page.getByText('Vista até o fim ✓')).toHaveCount(1);
  });
}
