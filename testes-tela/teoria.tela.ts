import { expect, test } from '@playwright/test';
import { auditar, entrar, tocar } from './apoio.ts';

for (const [largura, altura] of [
  [360, 740],
  [1280, 800],
] as const) {
  test(`teoria: lê a aula, erra, recebe a dica e acerta em ${largura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await entrar(page);
    await page.getByRole('link', { name: 'Estudar' }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `capturas/teoria-lista-${largura}.png` });
    await auditar(page, `lista de teoria em ${largura}`);
    await page.getByRole('link', { name: /Contar ataque e defesa/ }).click();
    await page.getByRole('button', { name: 'Avançar' }).click();
    await expect(page.locator('.cg-shapes line')).toHaveCount(3);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `capturas/teoria-aula-${largura}.png` });
    await auditar(page, `aula em ${largura}`);
    await page.getByRole('button', { name: 'Avançar' }).click();
    await page.getByRole('button', { name: 'Avançar' }).click();
    await page.getByRole('button', { name: 'Agora você' }).click();
    await page.waitForTimeout(300);
    await tocar(page, 'd1', 'd5');
    await expect(page.getByText(/Txd5 não é a resposta/)).toBeVisible();
    await page.waitForTimeout(300);
    await tocar(page, 'c3', 'd5');
    await expect(page.getByText(/fica com o peão a mais/)).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `capturas/teoria-certo-${largura}.png` });
    await auditar(page, `resposta em ${largura}`);
    await page.getByRole('link', { name: 'Próxima aula' }).click();
    await expect(page.getByText('Uma rotina curta evita a maior parte dos erros.')).toBeVisible();
    await page.getByRole('link', { name: 'Teoria' }).click();
    await expect(page.getByText('Aula feita ✓')).toHaveCount(1);
  });
}
