import { expect, test } from '@playwright/test';
import { auditar, entrar } from './apoio.ts';

// As respostas são simuladas: os sites barram navegador automático, e o teste não depende deles.
test.use({ serviceWorkers: 'block' });

const jogo = (id: string, moves: string, winner?: string) =>
  JSON.stringify({
    id,
    variant: 'standard',
    status: 'resign',
    createdAt: 1797947647609,
    lastMoveAt: 1797948547688,
    players: {
      white: { user: { name: 'Fulana' }, rating: 1200 },
      black: { user: { name: 'Beltrano' }, rating: 1190 },
    },
    winner,
    moves,
  });

for (const largura of [360, 1280]) {
  test(`importa do Lichess e analisa em fila em ${largura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 740 });
    let pedido = '';
    await page.route('https://lichess.org/**', (rota) => {
      pedido = rota.request().url();
      return rota.fulfill({
        contentType: 'application/x-ndjson',
        headers: { 'access-control-allow-origin': '*' },
        body: [
          jogo('a1', 'e4 e5 Nf3 Nc6 Nxe5 Nxe5 d4 Nc6', 'black'),
          jogo('a2', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7', 'white'),
        ].join('\n'),
      });
    });
    await entrar(page);
    await page.goto('/#/perfil');
    await page.getByRole('link', { name: /^Importar/ }).click();
    await page.getByText('Lichess', { exact: true }).click();
    await page.getByLabel('Seu usuário no Lichess').fill('fulana');
    await page.screenshot({ path: `capturas/importar-${largura}.png` });
    await auditar(page, `importar em ${largura}`);
    await page.getByRole('button', { name: 'Buscar partidas' }).click();
    await expect(page.getByText('2 partidas importadas.')).toBeVisible();
    expect(pedido).toContain('/fulana?');
    expect(pedido).toContain('finished=true');
    await page.getByRole('button', { name: 'Buscar partidas' }).click();
    await expect(page.getByText('Nenhuma partida nova')).toBeVisible();

    await page.getByRole('link', { name: 'Ver o mapa e analisar' }).click();
    await page.getByRole('button', { name: 'Analisar 2 partidas' }).click();
    await expect(page.getByText(/Analisando a partida [12] de 2/)).toBeVisible();
    await expect(page.locator('.fila')).toHaveCount(0, { timeout: 45_000 });
    await expect(page.getByText('Beltrano 1190').first()).toBeVisible();
    await page.screenshot({ path: `capturas/importar-perfil-${largura}.png` });
    await page
      .getByRole('link', { name: /Beltrano 1190/ })
      .first()
      .click();
    await expect(page.getByText(/Sua precisão/)).toBeVisible({ timeout: 20_000 });
  });
}

test('usuário inexistente, site fora do ar e PGN', async ({ page }) => {
  await page.route('https://api.chess.com/**', (rota) =>
    rota.request().url().includes('ninguem')
      ? rota.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '{}' })
      : rota.abort(),
  );
  await entrar(page);
  await page.goto('/#/importar');
  const buscar = async (nome: string) => {
    await page.getByLabel('Seu usuário no Chess.com').fill(nome);
    await page.getByRole('button', { name: 'Buscar partidas' }).click();
  };
  await buscar('ninguem');
  await expect(page.getByText('Esse usuário não existe no site')).toBeVisible();
  await buscar('alguem');
  await expect(page.getByText('O site não respondeu')).toBeVisible();
  await buscar('com espaço');
  await expect(page.getByText('sem espaços')).toBeVisible();

  await page.getByText('Arquivo PGN', { exact: true }).click();
  await page.getByLabel('Arquivo', { exact: true }).setInputFiles({
    name: 'x.pgn',
    mimeType: 'text/plain',
    buffer: Buffer.from(
      '[White "Ana"]\n[Black "Rui"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 1-0\n',
    ),
  });
  await page.getByRole('button', { name: 'Rui' }).click();
  await expect(page.getByText('1 partida importada.')).toBeVisible();
  await page.getByRole('link', { name: 'Ver o mapa e analisar' }).click();
  await expect(page.getByText('Derrota', { exact: true })).toBeVisible();
});
