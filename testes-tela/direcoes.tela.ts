import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const DIRECOES = ['a-planilha', 'b-relogio', 'c-caixa'];
const TELAS = ['hoje', 'jogar', 'revisao'];
const LARGURAS = [360, 412, 768, 1280];
const endereco = (direcao: string, tema: string, tela: string) =>
  `${pathToFileURL(resolve('docs/direcoes', `${direcao}.html`)).href}?tema=${tema}#${tela}`;

for (const direcao of DIRECOES) {
  for (const tema of ['claro', 'escuro']) {
    test(`${direcao} ${tema}: cabe na tela e passa na auditoria`, async ({ page }) => {
      const erros: string[] = [];
      page.on('pageerror', (erro) => erros.push(erro.message));
      for (const tela of TELAS) {
        for (const largura of LARGURAS) {
          await page.setViewportSize({ width: largura, height: largura < 700 ? 780 : 860 });
          await page.goto('about:blank');
          await page.goto(endereco(direcao, tema, tela));
          await page.evaluate(() => document.fonts.ready);
          const sobra = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          );
          expect.soft(sobra, `${tela} em ${largura}`).toBeLessThanOrEqual(0);
          await page.screenshot({ path: `capturas/${direcao}-${tela}-${largura}-${tema}.png` });
        }
        await page.setViewportSize({ width: 360, height: 780 });
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect
          .soft(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`))
          .toEqual([]);
      }
      expect(erros).toEqual([]);
    });
  }

  test(`${direcao}: jogar, pedir dica e revisar respondem`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto(endereco(direcao, 'claro', 'jogar'));
    const jogar = page.locator('[data-tela="jogar"]');
    await jogar.getByRole('button', { name: 'Dica' }).click();
    await expect(jogar.locator('[data-com]')).toContainText('Dica 1 de 4');
    const alturaAntes = (await jogar.locator('.lances').boundingBox())?.y;
    await jogar.locator('[data-c="d3"]').click();
    await jogar.locator('[data-c="g6"]').click();
    await expect(jogar.locator('[data-com]')).toContainText('Melhor');
    expect((await jogar.locator('.lances').boundingBox())?.y).toBe(alturaAntes);
    await expect(jogar.locator('.lances')).toContainText('Bg7');

    await page.goto(endereco(direcao, 'claro', 'revisao'));
    const revisao = page.locator('[data-tela="revisao"]');
    await expect(revisao.locator('[data-mom]')).toContainText('Erro grave');
    await revisao.getByRole('button', { name: 'Próximo momento' }).click();
    await revisao.locator('[data-c="e3"]').click();
    await revisao.locator('[data-c="d4"]').click();
    await expect(revisao.locator('[data-mom]')).toContainText('28. exd4');
    await expect(revisao.locator('[data-mom]')).toContainText('Melhor');
  });
}
