import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import app from '../config/app.json' with { type: 'json' };

test('mostra o nome do app e a situação de cada serviço', async ({ page }) => {
  await page.route('**/api/saude', (rota) =>
    rota.fulfill({ json: { api: 'ok', banco: 'ok', maia: 'fora' } }),
  );
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await expect(page).toHaveTitle(app.nome);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(app.nome);
  await expect(page.getByText('Fora do ar')).toHaveCount(1);
  await expect(page.getByText('No ar')).toHaveCount(2);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('explica o que fazer quando a API não responde', async ({ page }) => {
  await page.route('**/api/saude', (rota) => rota.abort());
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('A API não respondeu');
});
