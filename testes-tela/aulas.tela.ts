import { expect, test } from '@playwright/test';
import { auditar, entrar } from './apoio.ts';

const TELAS = [
  ['hoje', '#/hoje', 'Hoje'],
  ['jogar', '#/jogar', 'Jogar'],
  ['treinar', '#/treinar', 'Treinar'],
  ['teoria', '#/estudar', 'Estudar'],
  ['aberturas', '#/estudar/aberturas', 'Estudar'],
  ['meio-jogo', '#/estudar/meio-jogo', 'Estudar'],
  ['finais', '#/estudar/finais', 'Estudar'],
  ['mates', '#/treinar/mates', 'Padrões de mate'],
  ['creditos', '#/creditos', 'Sobre os mestres'],
] as const;
for (const [largura, altura] of [
  [360, 740],
  [1280, 800],
] as const) {
  test(`telas de estudo sem erro de acesso em ${largura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await entrar(page);
    for (const [nome, rota, titulo] of TELAS) {
      await page.goto(`/${rota}`);
      await expect(page.getByRole('heading', { name: titulo, level: 1 })).toBeVisible();
      await page.waitForTimeout(400);
      await page.screenshot({ path: `capturas/n-${nome}-${largura}.png` });
      await auditar(page, `${nome} em ${largura}`);
    }
  });

  test(`aulas: avançar explica cada lance e o tabuleiro não se move em ${largura}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await entrar(page);
    for (const [nome, rota, trecho] of [
      ['tema', 'tema/garfo', /Garfo d/],
      ['padrao', 'padrao/arabe', /xeque-mate/],
      ['abertura', 'abertura/italiana', /E agora\?/],
      ['final', 'final/lucena', /A ponte/],
      ['plano', 'plano/carlsbad-minoria', /./],
      ['calma', 'tema/posicao-calma', /O motor prefere/],
    ] as const) {
      await page.goto(`/#/licao/${rota}`);
      const fala = page.locator('.fala');
      await expect(fala).toBeVisible();
      const topo = (await page.locator('.area-do-tabuleiro').boundingBox())?.y;
      await page.screenshot({ path: `capturas/n-aula-${nome}-${largura}.png` });
      const avancar = page.getByRole('button', { name: 'Avançar' });
      const textos: string[] = [];
      while (await avancar.count()) {
        await avancar.click();
        textos.push(await fala.innerText());
        expect((await page.locator('.area-do-tabuleiro').boundingBox())?.y).toBe(topo);
      }
      expect(textos.join(' ')).toMatch(trecho);
      await page.waitForTimeout(250);
      await page.screenshot({ path: `capturas/n-aula-${nome}-fim-${largura}.png` });
      await auditar(page, `aula ${nome} em ${largura}`);
    }
  });
}

test('ver exemplo no meio do treino não perde o exercício', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await entrar(page);
  await page.goto('/#/treinar/garfo');
  await page.getByRole('button', { name: 'Dica 1 de 3' }).click();
  await page.getByRole('button', { name: 'Ver exemplo' }).click();
  await expect(page.getByRole('button', { name: 'Exemplo 2' })).toBeVisible();
  await page.getByRole('button', { name: 'Fechar' }).click();
  await expect(page.getByRole('button', { name: 'Dica 2 de 3' })).toBeVisible();
});
