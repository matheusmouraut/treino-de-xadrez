import { expect, test } from '@playwright/test';
import { auditar, entrar, gravar, lances, tocar } from './apoio.ts';

const partida = (id: string, cor: string, resultado: string, ucis: string, horas = 0) => ({
  id,
  personagem: 'nair',
  rating: 800,
  cor,
  ritmo: null,
  modo: 'livre',
  relogios: [],
  gastos: [],
  restante: null,
  voltados: 0,
  inicio: Date.now(),
  atualizada: Date.now() - horas * 3_600_000,
  lances: ucis.split(' '),
  fim: { resultado, motivo: 'desistência' },
});

for (const [largura, altura] of [
  [360, 740],
  [1280, 800],
] as const) {
  test(`análise: joga, vê o motor, explora e cola posição em ${largura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await entrar(page);
    await gravar(page, 'partidas', partida('a', 'white', '1-0', 'e2e4 e7e5 g1f3 b8c6 f1c4'));
    await gravar(page, 'partidas', partida('b', 'white', '0-1', 'e2e4 c7c5 g1f3 d7d6'));
    await page.goto('/#/estudar');
    await page.getByRole('link', { name: 'Tabuleiro de análise e explorador' }).click();
    const explorador = page.locator('.explorador');
    await expect(explorador.getByRole('button', { name: /^e4/ })).toContainText(
      '1 vitória, 0 empates, 1 derrota',
    );
    await expect(explorador.getByRole('button').first()).toContainText(/^e4.*% jogam/);
    await page.getByLabel('Rating dos jogadores').selectOption('1800 ou mais');
    await expect(explorador.getByRole('button').first()).toContainText(/^e4.*% jogam/);
    await tocar(page, 'e2', 'e4');
    await expect(page.locator('.motor li')).toHaveCount(3, { timeout: 40_000 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `capturas/analise-${largura}.png`, fullPage: true });
    await auditar(page, `análise em ${largura}`);
    await expect(page.locator('.motor')).toContainText(/Profundidade \d+/);
    await page.getByText('Ajustar o motor').click();
    await page.getByRole('combobox', { name: 'Linhas' }).selectOption('5');
    await page.getByRole('combobox', { name: 'Setas' }).selectOption('Todas as linhas');
    await expect(page.locator('.motor li')).toHaveCount(5, { timeout: 40_000 });
    await expect(page.locator('.cg-shapes line, .cg-shapes g > line')).not.toHaveCount(0);
    await auditar(page, `ajustes do motor em ${largura}`);
    // Com a busca funda em curso, o lance seguinte não espera ela terminar.
    await page.getByRole('combobox', { name: 'Busca' }).selectOption('funda');
    await page.getByRole('combobox', { name: 'Linhas' }).selectOption('2');
    await expect(page.locator('.motor li')).toHaveCount(2, { timeout: 40_000 });
    await explorador.getByRole('button', { name: /^c5/ }).click();
    await expect(lances(page)).toHaveCount(2);
    await expect(page.locator('.topo-da-aula .titulo')).toHaveText('Defesa Siciliana');
    await expect(explorador.getByRole('button').first()).toContainText('Cf3');

    // Posição colada, com promoção e fim de jogo.
    await page.getByLabel(/Cole uma FEN/).fill('7k/4P3/6K1/8/8/8/8/8 w - - 0 1');
    await page.getByRole('button', { name: 'Abrir', exact: true }).click();
    await page.locator('.area-do-tabuleiro').scrollIntoViewIfNeeded();
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(400);
    await tocar(page, 'e7', 'e8');
    await page.getByRole('button', { name: /dama/i }).click();
    await expect(page.getByText('Fim de jogo: mate')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Jogar daqui contra um bot' })).toHaveCount(0);
    await page.getByLabel(/Cole uma FEN/).fill('bom dia');
    await page.getByRole('button', { name: 'Abrir', exact: true }).click();
    await expect(page.getByText(/Não reconheci/)).toBeVisible();

    await page.getByLabel(/Cole uma FEN/).fill('1.e4 e5 2.Cf3 Cc6');
    await page.getByRole('button', { name: 'Abrir', exact: true }).click();
    await page.getByRole('button', { name: 'Jogar daqui contra um bot' }).click();
    await expect(page).toHaveURL(/#\/partida\//);
    await expect(lances(page)).toHaveCount(4);
  });

  test(`estatísticas: soma as partidas e analisa o que falta em ${largura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await entrar(page);
    const italiana = 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 h7h6 e1g1 f8c5';
    for (let i = 0; i < 5; i++) {
      await gravar(page, 'partidas', partida(`p${i}`, 'white', i ? '1-0' : '0-1', italiana, i * 7));
    }
    await gravar(page, 'partidas', partida('q', 'black', '1/2-1/2', 'd2d4 d7d5 c2c4 e7e6'));
    await page.goto('/#/perfil');
    await page.getByRole('link', { name: 'Ver estatísticas' }).click();
    await expect(page.getByText('6 partidas', { exact: true })).toBeVisible();
    await expect(page.getByText('80%').first()).toBeVisible();
    await page.getByRole('button', { name: 'Analisar 6 partidas' }).click();
    await expect(page.getByText(/6 partidas analisadas/)).toBeVisible({ timeout: 60_000 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `capturas/estatisticas-${largura}.png`, fullPage: true });
    await auditar(page, `estatísticas em ${largura}`);
  });
}
