import { expect, type Page, test } from '@playwright/test';
import { auditar, entrar, tocar } from './apoio.ts';

const DUAS_LARGURAS = [
  [360, 740],
  [1280, 800],
] as const;
/** Espera a resposta do app antes do próximo toque. */
async function lance(page: Page, de: string, para: string) {
  await expect(page.locator('.area-do-tabuleiro cg-board')).toBeVisible();
  await tocar(page, de, para);
  await page.waitForTimeout(700);
}
/** Na primeira passada, a resposta demora mais, para dar tempo de ler o motivo. */
const LEITURA = 1300;

for (const [largura, altura] of DUAS_LARGURAS) {
  test(`Hoje e Estudar em ${largura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await entrar(page);
    await page.getByRole('link', { name: 'Hoje' }).click();
    await expect(page.locator('.passos li')).toHaveCount(3);
    await page.screenshot({ path: `capturas/hoje-${largura}.png` });
    await auditar(page, `hoje em ${largura}`);
    await page.getByRole('link', { name: 'Estudar' }).click();
    await expect(page.locator('.lista cg-board').first()).toBeVisible();
    await page.screenshot({ path: `capturas/estudar-${largura}.png` });
    await auditar(page, `estudar em ${largura}`);
    await page.getByRole('link', { name: 'Treinar' }).click();
    await expect(page.getByRole('link', { name: /Tática misturada/ })).toBeVisible();
    await page.screenshot({ path: `capturas/treinar-${largura}.png` });
    await auditar(page, `treinar em ${largura}`);
  });
}

test('aprende uma linha com a seta, repete de memória e ela entra na revisão', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await entrar(page);
  await page.goto('/#/estudar/linha/italiana-3');
  const linha = ['e2e4', 'g1f3', 'f1c4', 'd2d4', 'e1g1'];
  await expect(page.getByText('Siga a seta')).toBeVisible();
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'capturas/linha-360.png' });
  await auditar(page, 'linha');
  // Outro lance não passa.
  await lance(page, 'a2', 'a3');
  await expect(page.getByText('Jogue o lance da seta.')).toBeVisible();
  for (const u of linha) {
    await lance(page, u.slice(0, 2), u.slice(2));
    await page.waitForTimeout(LEITURA);
  }
  await page.getByRole('button', { name: 'Fazer de memória' }).click();
  await expect(page.getByText('Agora de memória')).toBeVisible();
  for (const u of linha) await lance(page, u.slice(0, 2), u.slice(2));
  await expect(page.getByText('Você tem mais espaço no centro.')).toBeVisible();
  await page.screenshot({ path: 'capturas/linha-fim-360.png' });
  await page.getByRole('button', { name: 'Voltar para Estudar' }).click();
  await expect(page.getByText('1 de 3 linhas')).toBeVisible();
  await page.goto('/#/hoje');
  await expect(page.locator('.passos li[data-estado="feito"]')).toHaveCount(1);
});

test('final: a tabela exata vale mais que o motor', async ({ page }) => {
  await page.route('https://tablebase.lichess.ovh/**', (rota) =>
    rota.fulfill({ json: { category: 'draw' }, headers: { 'access-control-allow-origin': '*' } }),
  );
  await entrar(page);
  await page.goto('/#/estudar/final/quadrado');
  await tocar(page, 'a4', 'a5');
  await expect(page.getByText('a5 deixou a vitória escapar')).toBeVisible({ timeout: 20_000 });
});

test('final: escorregar volta o lance, e ganhar marca como feito', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await entrar(page);
  // Sem a tabela, o motor julga.
  await page.route('https://tablebase.lichess.ovh/**', (rota) => rota.abort());
  await page.goto('/#/estudar/final/quadrado');
  await expect(page.getByText('Desenhe um quadrado')).toBeVisible();
  await page.screenshot({ path: 'capturas/final-360.png' });
  await auditar(page, 'final');
  // O rei anda e o adversário entra no quadrado.
  await tocar(page, 'h1', 'g1');
  await expect(page.getByText('deixou a vitória escapar')).toBeVisible({ timeout: 40_000 });
  await page.getByRole('button', { name: 'Voltar o lance' }).click();
  for (const [de, para] of [
    ['a4', 'a5'],
    ['a5', 'a6'],
    ['a6', 'a7'],
    ['a7', 'a8'],
  ] as const) {
    // Os destinos só aparecem quando o motor já respondeu. Antes disso, o toque se perde.
    await expect(async () => {
      await tocar(page, de);
      await expect(page.locator('.area-do-tabuleiro square.move-dest:visible').first()).toBeVisible(
        {
          timeout: 300,
        },
      );
    }).toPass({ timeout: 20_000 });
    await tocar(page, para);
  }
  await page.getByRole('button', { name: /dama/i }).click();
  await expect(page.getByText('O final está ganho')).toBeVisible({ timeout: 20_000 });
});
