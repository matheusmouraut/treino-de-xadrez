import { expect, test } from '@playwright/test';
import { auditar, entrar, gravar, tocar } from './apoio.ts';

for (const [largura, altura] of [
  [360, 740],
  [1280, 800],
] as const) {
  test(`mestres: ficha medida e adivinhe o lance em ${largura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await entrar(page);
    await page.goto('/#/estudar');
    await page.getByRole('link', { name: 'Mestres', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Mestres', exact: true })).toBeVisible();
    await auditar(page, `mestres em ${largura}`);
    await page.getByRole('link', { name: /Capablanca/ }).click();
    await expect(page.getByText('Troca mais peças')).toBeVisible();
    await expect(page.getByText(/Medido em \d+ partidas públicas/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'De pretas' })).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `capturas/mestre-${largura}.png`, fullPage: true });
    await auditar(page, `ficha em ${largura}`);

    await page.goto('/#/mestres/adivinhe/opera');
    await expect(page.getByText('O que Morphy jogou?')).toBeVisible();
    await expect(page.getByText('0 de 0 pontos')).toBeVisible();
    await tocar(page, 'f1', 'c4');
    await expect(page.getByText(/^Igual ao de Morphy|por Bc4/)).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `capturas/adivinhe-${largura}.png` });
    await auditar(page, `adivinhe em ${largura}`);
    await page.getByRole('button', { name: 'Seguir' }).click();
    await page.getByRole('button', { name: 'Não sei, mostrar' }).click();
    await expect(page.getByText(/^Morphy jogou/)).toBeVisible({ timeout: 30_000 });
    await page.getByRole('button', { name: 'Parar aqui' }).click();
    await expect(page.getByText(/^Em 2 lances, você fez/)).toBeVisible();
    await page.getByRole('button', { name: 'Outra partida' }).click();
    await expect(page.getByText(/Sua melhor: \d+% dos pontos/)).toBeVisible();
  });
}

test('partida do livro traz o comentário de Capablanca', async ({ page }) => {
  await entrar(page);
  await page.goto('/#/mestres/adivinhe/livro-p11');
  await expect(page.getByText('O que Capablanca jogou?')).toBeVisible();
  for (let i = 0; i < 6; i++) {
    await page.getByRole('button', { name: 'Não sei, mostrar' }).click();
    await page.getByRole('button', { name: 'Seguir' }).click();
    if (await page.getByText('Capablanca escreveu:').count()) break;
  }
  await expect(page.getByText('Capablanca escreveu:')).toBeVisible();
  await page.getByRole('link', { name: 'Ler a partida no livro' }).click();
  await expect(page.getByRole('heading', { name: /Partida 11/ })).toBeAttached();
});

test('meu estilo pede partidas, e a ficha abre o jogo com o mestre escolhido', async ({ page }) => {
  await entrar(page);
  await page.goto('/#/mestres/estilo');
  await expect(page.getByText(/Preciso de 20 partidas/)).toBeVisible();
  await auditar(page, 'meu estilo vazio');
  await page.goto('/#/mestres/tal');
  await page.getByRole('link', { name: 'Jogar contra a simulação' }).click();
  await expect(page.getByRole('button', { name: 'Jogar contra Tal' })).toBeVisible();
});

test('com 20 partidas, mostra o que é da pessoa e o que há em comum', async ({ page }) => {
  await entrar(page);
  // Damas fora no lance 6, em todas: o traço tem de aparecer.
  const lances =
    'e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5c6 d7c6 d2d4 e5d4 d1d4 d8d4 f3d4 c8d7 c1e3 f8d6 b1d2 g8f6 ' +
    'f2f3 e8c8 e1c1 h8e8 d4b3 b7b6 e3f4 d6f4 h1e1 f4d2 d1d2 d7e6 d2d8 e8d8 e1d1 d8d1 c1d1 e6b3 a2b3';
  for (let i = 0; i < 20; i++) {
    await gravar(page, 'partidas', {
      id: `p${i}`,
      personagem: 'nair',
      rating: 1200,
      cor: 'white',
      ritmo: null,
      modo: 'livre',
      lances: lances.split(' '),
      relogios: [],
      gastos: [],
      restante: null,
      voltados: 0,
      inicio: i,
      atualizada: i,
      fim: { resultado: '1-0', motivo: 'desistência' },
    });
  }
  await page.goto('/#/mestres/estilo');
  await page.reload();
  await expect(page.getByText('Joga mais sem as damas', { exact: true })).toBeVisible();
  await expect(page.getByText(/Medido em 20 partidas/)).toBeVisible();
  await expect(
    page.getByRole('link', { name: /Capablanca.*Em comum:.*joga mais sem as damas/ }),
  ).toBeVisible();
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'capturas/meu-estilo.png', fullPage: true });
  await auditar(page, 'meu estilo');
});
