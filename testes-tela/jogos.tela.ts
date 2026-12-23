import { expect, type Page, test } from '@playwright/test';
import { auditar, centro, entrar, gravar, tocar } from './apoio.ts';

const nomeDaCasa = (page: Page) => page.locator('p.numero').innerText();

for (const [largura, altura] of [
  [360, 740],
  [1280, 800],
] as const) {
  test(`visão: casas, cores e cavalo em ${largura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await page.clock.install();
    await entrar(page);
    await page.goto('/#/treinar/visao');
    await expect(page.getByRole('heading', { name: 'Visão do tabuleiro' })).toBeVisible();
    await auditar(page, 'escolher visão');
    const certos = page.locator('.placar dd').first();
    const erros = page.locator('.placar dd').nth(1);

    await page.getByRole('link', { name: /Achar a casa/ }).click();
    await page.getByRole('button', { name: 'Começar' }).click();
    const girado = await page.getByText('Pretas embaixo').isVisible();
    for (let i = 0; i < 3; i++) {
      const { x, y } = await centro(page, await nomeDaCasa(page), girado);
      await page.mouse.click(x, y);
      await expect(certos).toHaveText(`${i + 1}`);
    }
    const errada = (await nomeDaCasa(page)) === 'a1' ? 'b1' : 'a1';
    const { x, y } = await centro(page, errada, girado);
    await page.mouse.click(x, y);
    await expect(erros).toHaveText('1');
    await expect(page.getByText(`Você tocou em ${errada}`)).toBeVisible();
    await page.screenshot({ path: `capturas/visao-casas-${largura}.png` });
    await auditar(page, `visão em ${largura}`);
    await page.clock.runFor(61_000);
    await expect(page.getByText(/Sua melhor marca é 3/)).toBeVisible();

    await page.goto('/#/treinar/visao/cores');
    await page.getByRole('button', { name: 'Começar' }).click();
    const casa = await nomeDaCasa(page);
    const clara = (casa.charCodeAt(0) + Number(casa.charAt(1))) % 2 === 1;
    await page.getByRole('button', { name: clara ? 'Clara' : 'Escura' }).click();
    await expect(certos).toHaveText('1');
    await page.screenshot({ path: `capturas/visao-cores-${largura}.png` });

    await page.goto('/#/treinar/visao/cavalo');
    await page.getByRole('button', { name: 'Começar' }).click();
    // De d4, nenhum salto chega a d5.
    await tocar(page, 'd5');
    await expect(page.getByText('O cavalo de d4 não chega a d5 em um lance.')).toBeVisible();
    await page.screenshot({ path: `capturas/visao-cavalo-${largura}.png` });
  });

  test(`exercício do dia: abre, responde uma vez e guarda em ${largura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await entrar(page);
    await page.goto('/#/hoje');
    await page.getByRole('link', { name: /Exercício do dia/ }).click();
    await expect(page.getByText('Por fazer')).toHaveCount(7);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `capturas/dia-${largura}.png`, fullPage: true });
    await auditar(page, `dias em ${largura}`);
    await page.getByRole('link', { name: /Resolver/ }).click();
    const fim = page.getByRole('button', { name: 'Ver os dias' });
    const ajuda = page.getByRole('button', { name: /^(Dica \d de 3|Mostrar o lance)$/ });
    while (!(await fim.isVisible())) {
      if (await ajuda.isEnabled().catch(() => false)) await ajuda.click().catch(() => undefined);
      await page.waitForTimeout(60);
    }
    await fim.click();
    await expect(page.getByText(/Errou ou usou dica/)).toHaveCount(1);
    await page.goto('/#/treinar/dia/2999-01-01');
    await expect(page.getByText('Não há exercício para esta data.')).toBeVisible();
  });

  test(`conquistas: contam o que está gravado em ${largura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await entrar(page);
    for (let i = 0; i < 3; i++) {
      const quando = Date.now() - i * 86_400_000;
      const aula = { id: `e${i}`, versao: 1, quando, tipo: 'aula-feita', aula: `a${i}` };
      await gravar(page, 'eventos', { ...aula, acertou: true });
    }
    await page.goto('/#/perfil');
    await page.getByRole('link', { name: 'Conquistas' }).click();
    await expect(page.getByText('1 de 27.')).toBeVisible();
    await expect(page.getByText('3 de 7', { exact: true })).toBeVisible();
    await page.screenshot({ path: `capturas/conquistas-${largura}.png`, fullPage: true });
    await auditar(page, `conquistas em ${largura}`);
  });
}

test.describe('duelo', () => {
  test.use({ serviceWorkers: 'block' });
  test('duelo: escolhe o rival, joga até o terceiro erro e vê o resultado', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    let n = 0;
    // Torre em d8 é mate. Qualquer outro lance é erro.
    const linha = () =>
      `fixo${n++}\t6k1/1r3ppp/8/8/8/8/5PPP/3R2K1 b - - 0 1\tb7b2 d1d8\t800\tmate-em-1`;
    await page.route(/\/assets\/\d+-[^/]+\.tsv$/, (rota) =>
      rota.fulfill({ body: Array.from({ length: 12 }, linha).join('\n') }),
    );
    await entrar(page);
    await page.goto('/#/treinar/duelo');
    const rival = page.getByRole('button', { name: /No seu nível/ });
    await expect(rival).toBeVisible();
    await page.screenshot({ path: 'capturas/duelo-escolha-360.png' });
    await auditar(page, 'escolha do duelo');
    await rival.click();
    for (let i = 0; i < 4; i++) {
      await expect(page.locator('.placar dd').first()).toHaveText(i ? '1' : '0');
      await expect(page.getByText('Brancas jogam')).toBeVisible();
      await page.waitForTimeout(800);
      if (i === 1) {
        await page.screenshot({ path: 'capturas/duelo-360.png' });
        await auditar(page, 'duelo');
      }
      await tocar(page, i ? 'g1' : 'd1', i ? 'f1' : 'd8');
      if (i < 3) await page.waitForTimeout(900);
    }
    await expect(page.getByText(/^1 a \d+$/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Revanche' })).toBeVisible();
    await page.screenshot({ path: 'capturas/duelo-fim-360.png' });
    await page.getByRole('button', { name: 'Outro rival' }).click();
    await expect(rival).toBeVisible();
  });
});
