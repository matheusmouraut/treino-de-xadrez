import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const DIRECOES = ['d-familiar', 'e-moderna'];
const TELAS = ['hoje', 'jogar', 'revisao', 'mapa'];
const LARGURAS = [360, 412, 768, 1280];
const endereco = (direcao: string, tema: string, tela: string) =>
  `${pathToFileURL(resolve('docs/direcoes', `${direcao}.html`)).href}?tema=${tema}#${tela}`;

const LINHAS = {
  'Atacar a ala da dama': 'g1f3 e1g1 g5f4 d1c2 a1b1 f3e5 b2b4 c3e2 b4b5'.split(' '),
  'Abrir o centro': 'g1e2 d1c2 e1g1 g5f4 f2f3 e3e4'.split(' '),
};

for (const direcao of DIRECOES) {
  for (const tema of ['claro', 'escuro']) {
    for (const tela of TELAS) {
      test(`${direcao} ${tema} ${tela}: cabe na tela e passa na auditoria`, async ({ page }) => {
        const erros: string[] = [];
        page.on('pageerror', (erro) => erros.push(erro.message));
        for (const largura of LARGURAS) {
          await page.setViewportSize({ width: largura, height: largura < 700 ? 780 : 860 });
          await page.goto('about:blank');
          await page.goto(endereco(direcao, tema, tela));
          await page.evaluate(() => document.fonts.ready);
          if (tela === 'jogar') await page.getByRole('button', { name: 'Atacar a ala' }).click();
          const sobra = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          );
          expect.soft(sobra, `${tela} em ${largura}`).toBeLessThanOrEqual(0);
          await page.screenshot({ path: `capturas/${direcao}-${tela}-${largura}-${tema}.png` });
          if (largura === 360 || largura === 1280) {
            const { violations } = await new AxeBuilder({ page }).analyze();
            expect
              .soft(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`))
              .toEqual([]);
          }
        }
        expect(erros).toEqual([]);
      });
    }
  }

  for (const [plano, lances] of Object.entries(LINHAS)) {
    test(`${direcao}: o plano "${plano}" vai até o fim`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 780 });
      await page.clock.install();
      await page.goto(endereco(direcao, 'claro', 'jogar'));
      await page.getByRole('button', { name: plano }).click();
      const tabuleiro = page.locator('[data-tab="jogar"]');
      const topo = (await tabuleiro.boundingBox())?.y;
      for (const lance of lances) {
        const origem = tabuleiro.locator(`.minha[data-c="${lance.slice(0, 2)}"]`);
        await origem.click({ timeout: 8000 });
        await tabuleiro.locator(`[data-c="${lance.slice(2)}"]`).click();
        expect((await tabuleiro.boundingBox())?.y).toBe(topo);
        await page.clock.runFor(2500);
        expect((await tabuleiro.boundingBox())?.y).toBe(topo);
      }
      await expect(page.locator('[data-fala]')).toContainText('Plano completo', { timeout: 8000 });
    });
  }

  test(`${direcao}: avisa quando o plano ignora uma ameaça`, async ({ page }) => {
    await page.goto(endereco(direcao, 'claro', 'jogar'));
    await page.getByRole('button', { name: 'Atacar a ala' }).click();
    const casa = (c: string) => page.locator(`[data-tab="jogar"] [data-c="${c}"]`);
    for (const [de, para] of [
      ['g1', 'f3'],
      ['e1', 'g1'],
    ] as const) {
      await page.locator(`[data-tab="jogar"] .minha[data-c="${de}"]`).click();
      await casa(para).click();
    }
    await expect(page.locator('[data-fala]')).toContainText('O plano espera um lance');
    await casa('d1').dragTo(casa('c2'));
    await expect(page.locator('[data-fala]')).toContainText('Erro grave');
    await page.getByRole('button', { name: 'Voltar o lance' }).click();
    await page.getByRole('button', { name: 'Dica' }).click();
    await expect(page.locator('[data-fala]')).toContainText('o bispo de g5');
  });

  test(`${direcao}: revisão aceita o lance certo`, async ({ page }) => {
    await page.goto(endereco(direcao, 'claro', 'revisao'));
    const casa = (c: string) => page.locator(`[data-tab="revisao"] [data-c="${c}"]`);
    await casa('d3').click();
    await casa('g6').click();
    await expect(page.locator('[data-mom]')).toContainText('Melhor');
  });
}
