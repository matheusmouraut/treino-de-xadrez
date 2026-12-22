import { expect, test } from '@playwright/test';
import { abrirPartida, centro, entrar, lances, minhaVez, tocar } from './apoio.ts';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
});

test('da primeira visita ao lance do bot, com o Maia de verdade', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('radio', { name: 'Parar de empacar e evoluir' }).check();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('radio', { name: 'Jogo de vez em quando' }).check();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('checkbox', { name: 'Entrego peças' }).check();
  await page.getByRole('checkbox', { name: 'Não sei jogar finais' }).check();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Concluir' }).click();
  await expect(page.locator('.nivel output')).toContainText('800');
  await page.getByRole('radio', { name: 'Brancas' }).check();
  await page.getByRole('radio', { name: 'Sem relógio' }).check();
  await page.getByRole('button', { name: /^Jogar contra/ }).click();
  await minhaVez(page);
  const topo = (await page.locator('.area-do-tabuleiro').boundingBox())?.y;
  await tocar(page, 'e2', 'e4');
  await expect(lances(page)).toHaveCount(2, { timeout: 20_000 });
  await minhaVez(page);
  expect((await page.locator('.area-do-tabuleiro').boundingBox())?.y).toBe(topo);

  await page.reload();
  await minhaVez(page);
  await expect(lances(page)).toHaveCount(2);
  await page.goto('/#/perfil');
  await expect(page.getByText('Em andamento')).toBeVisible();
  await expect(page.getByText('Entrego peças. Não sei jogar finais')).toBeVisible();
});

test('arrastar, voltar lance e digitar em português', async ({ page }) => {
  await entrar(page);
  await abrirPartida(page, { lances: ['e2e4', 'e7e5'] });
  await minhaVez(page);
  const [de, para] = [await centro(page, 'f1'), await centro(page, 'c4')];
  await page.mouse.move(de.x, de.y);
  await page.mouse.down();
  await page.mouse.move(para.x, para.y, { steps: 5 });
  await page.mouse.up();
  await expect(lances(page).nth(2)).toHaveText('Bc4');
  await minhaVez(page);
  await page.getByRole('button', { name: 'Voltar lance' }).click();
  await expect(lances(page)).toHaveCount(2);
  const campo = page.getByLabel('Digitar lance');
  await campo.fill('Ce5');
  await campo.press('Enter');
  await expect(page.getByText('"Ce5" não é um lance possível aqui.')).toBeVisible();
  await campo.fill('Cf3');
  await campo.press('Enter');
  await expect(lances(page).nth(2)).toHaveText('Cf3');
});

test('só com o teclado', async ({ page }) => {
  await entrar(page);
  await abrirPartida(page, { lances: [] });
  await minhaVez(page);
  await page.getByRole('application').focus();
  await page.keyboard.press('ArrowUp');
  await expect(page.getByText('e2, peão branco')).toBeAttached();
  await page.keyboard.press('Enter');
  await expect(page.getByText('2 lances possíveis')).toBeAttached();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(lances(page).first()).toHaveText('e4');
});

// Chega com um peão em b7, pronto para tomar em a8.
const ATE_PROMOVER = 'a2a4 b7b5 a4b5 a7a6 b5a6 c8b7 a6b7 h7h5'.split(' ');

test('promoção escolhe a peça e pode ser cancelada', async ({ page }) => {
  await entrar(page);
  await abrirPartida(page, { lances: ATE_PROMOVER });
  await minhaVez(page);
  await tocar(page, 'b7', 'a8');
  await expect(page.getByRole('dialog', { name: 'Promover a' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(lances(page)).toHaveCount(8);
  await tocar(page, 'b7', 'a8');
  await page.getByRole('button', { name: 'Cavalo' }).click();
  await expect(lances(page).nth(8)).toHaveText('bxa8=C');
});

test('mate, resultado, revisão dos lances e revanche de pretas', async ({ page }) => {
  await entrar(page);
  await abrirPartida(page, {
    lances: 'e2e4 e7e5 f1c4 b8c6 d1h5 g8f6'.split(' '),
    modo: 'seria',
  });
  await minhaVez(page);
  await expect(page.getByRole('button', { name: 'Voltar lance' })).toHaveCount(0);
  await tocar(page, 'h5', 'f7');
  await expect(page.getByRole('status')).toHaveText('Vitória por xeque-mate');
  await page.getByRole('button', { name: 'Lance anterior' }).click();
  await expect(page.getByText('Vendo o lance 3')).toBeVisible();
  await page.goto('/#/perfil');
  await expect(page.getByRole('heading', { name: 'Força de jogo' })).toBeVisible();
  await page.goto('/#/partida/teste');
  await page.getByRole('button', { name: 'Revanche' }).click();
  await expect(lances(page)).toHaveCount(1, { timeout: 20_000 });
  await minhaVez(page);
});

test('desistir pede confirmação, e sair no começo não conta', async ({ page }) => {
  await entrar(page);
  await abrirPartida(page, { lances: ['e2e4', 'e7e5'] });
  await minhaVez(page);
  await page.getByRole('button', { name: 'Mais' }).click();
  await page.getByRole('button', { name: 'Desistir' }).click();
  await page.getByRole('button', { name: 'Confirmar desistência' }).click();
  await expect(page.getByRole('status')).toHaveText('Derrota por desistência');
  await abrirPartida(page, { lances: [] }, 'outra');
  await minhaVez(page);
  await page.getByRole('button', { name: 'Mais' }).click();
  await page.getByRole('button', { name: 'Cancelar partida' }).click();
  await expect(page.getByRole('heading', { name: 'Jogar', level: 1 })).toBeVisible();
  await page.goto('/#/perfil');
  await expect(page.locator('.partidas li')).toHaveCount(1);
});

test('marcar desenha seta e círculo sem mover peça', async ({ page }) => {
  await entrar(page);
  await abrirPartida(page, { lances: [] });
  await minhaVez(page);
  await page.getByRole('button', { name: 'Marcar' }).click();
  await tocar(page, 'g1', 'f3');
  await expect(page.locator('.cg-shapes line')).toHaveCount(1);
  await tocar(page, 'e4', 'e4');
  await expect(page.locator('.cg-shapes circle')).toHaveCount(1);
  await expect(page.locator('.cg-shapes line')).toHaveCount(1);
  await expect(lances(page)).toHaveCount(0);
});

test('confirmar cada lance', async ({ page }) => {
  await entrar(page);
  await page.goto('/#/aparencia');
  await page.getByRole('checkbox', { name: 'Confirmar cada lance' }).check();
  await abrirPartida(page, { lances: [] });
  await minhaVez(page);
  await tocar(page, 'd2', 'd4');
  await expect(page.getByRole('status')).toHaveText('Confirmar d4?');
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(lances(page)).toHaveCount(0);
  await tocar(page, 'd2', 'd4');
  await page.getByRole('button', { name: 'Confirmar' }).click();
  await expect(lances(page).first()).toHaveText('d4');
});

test('relógio corre, e o tempo acaba', async ({ page }) => {
  await entrar(page);
  await abrirPartida(page, {
    lances: ['e2e4', 'e7e5'],
    ritmo: { base: 180_000, acrescimo: 0 },
    relogios: [3000, 170_000],
    restante: { white: 3000, black: 170_000 },
    modo: 'seria',
  });
  await expect(page.getByRole('status')).toHaveText('Derrota no tempo');
});

test('acima de 2000 responde o Stockfish', async ({ page }) => {
  await entrar(page);
  await abrirPartida(page, { lances: 'a2a3 h7h6'.split(' '), personagem: 'aurora', rating: 2800 });
  await minhaVez(page);
  await tocar(page, 'b2', 'b3');
  await expect(lances(page)).toHaveCount(4, { timeout: 20_000 });
});

test.describe('sem service worker', () => {
  // Ele busca os motores por conta própria, fora do alcance do bloqueio abaixo.
  test.use({ serviceWorkers: 'block' });
  test('motor que não baixa: avisa e deixa tentar de novo', async ({ page }) => {
    await entrar(page);
    await page.route('**/*.onnx', (rota) => rota.abort());
    await abrirPartida(page, { lances: [] });
    await expect(page.getByRole('status')).toContainText('O adversário não carregou');
    await page.unroute('**/*.onnx');
    await page.getByRole('button', { name: 'Tentar de novo' }).click();
    await minhaVez(page);
  });
});

test('sem internet, depois da primeira partida', async ({ page, context }) => {
  await entrar(page);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
  await abrirPartida(page, { lances: [] });
  await minhaVez(page);
  await context.setOffline(true);
  await page.goto('/#/jogar');
  await page.reload();
  await page.getByRole('radio', { name: 'Pretas' }).check();
  await page.getByRole('radio', { name: 'Sem relógio' }).check();
  await page.getByRole('button', { name: /^Jogar contra/ }).click();
  await expect(lances(page)).toHaveCount(1, { timeout: 30_000 });
});
