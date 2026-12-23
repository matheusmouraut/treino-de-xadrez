import { expect, test } from '@playwright/test';
import { auditar, entrar, tocar } from './apoio.ts';

for (const [largura, altura] of [
  [360, 740],
  [1280, 800],
] as const) {
  test(`monta uma linha, o motor confere, e ela entra no repertório em ${largura}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await entrar(page);
    await page.goto('/#/estudar/repertorio');
    await page.getByRole('link', { name: 'Montar uma linha' }).first().click();
    await expect(page.getByText(/Jogue pelos dois lados/)).toBeVisible();
    const guardar = page.getByRole('button', { name: 'Guardar no repertório' });
    await expect(guardar).toBeDisabled();
    const fala = page.locator('.fala');
    for (const [uci, san] of [
      ['e2e4', 'e4'],
      ['e7e5', 'e5'],
      ['g1f3', 'Cf3'],
      ['b8c6', 'Cc6'],
      ['f3e5', 'Cxe5'],
    ] as const) {
      await tocar(page, uci.slice(0, 2), uci.slice(2));
      await expect(fala).toContainText(`${san}, `, { timeout: 30_000 });
    }
    await expect(fala).toContainText('Cxe5, erro grave');
    await expect(page.getByText(/Um lance seu perde mais de 10 pontos/)).toBeVisible();
    await page.screenshot({ path: `capturas/montar-erro-${largura}.png` });
    await auditar(page, `montar em ${largura}`);
    await page.getByRole('button', { name: 'Apagar' }).click();
    await page.getByRole('button', { name: 'Sugerir' }).click();
    await expect(page.locator('.cg-shapes line').first()).toBeVisible();
    await tocar(page, 'f1', 'b5');
    await expect(fala).toContainText('Bb5, teoria', { timeout: 30_000 });
    await page.getByLabel('Nome').fill('Minha Espanhola');
    await guardar.click();
    await expect(page.getByText('1.e4 e5 2.Cf3 Cc6 3.Bb5')).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `capturas/montar-pronta-${largura}.png` });
    await auditar(page, `repertório com linha própria em ${largura}`);
    await page.getByRole('link', { name: /^Minha Espanhola/ }).click();
    await expect(page.getByText('Siga a seta')).toBeVisible();
    await page.goto('/#/estudar/repertorio');
    await page.getByRole('button', { name: 'Apagar Minha Espanhola' }).click();
    await page.getByRole('button', { name: 'Confirmar: apagar Minha Espanhola' }).click();
    await expect(page.getByText('Minha Espanhola')).toHaveCount(0);
  });
}
