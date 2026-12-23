import { expect, type Page, test } from '@playwright/test';
import { auditar, entrar, gravar } from './apoio.ts';

const DIA = 86_400_000;
const prova = (habilidade: string, dia: number, acertou: boolean) => ({
  habilidade,
  acertou,
  comAjuda: false,
  contexto: 'partida',
  fonte: `p${dia}`,
  quando: Date.now() - dia * DIA,
});
/** Partidas da semana passada e de antes, todas com o mesmo tipo de erro. */
async function errar(page: Page, habilidade: string) {
  for (const dia of [20, 17, 14, 11, 8]) {
    await gravar(page, 'eventos', {
      id: `a${dia}`,
      versao: 1,
      tipo: 'partida-analisada',
      partidaId: `p${dia}`,
      quando: Date.now() - dia * DIA,
      provas: [prova(habilidade, dia, false)],
    });
  }
}

for (const [largura, altura] of [
  [360, 740],
  [1280, 800],
] as const) {
  test(`descoberta: para, continua e mostra o resultado em ${largura}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: largura, height: altura });
    await entrar(page);
    await page.goto('/#/hoje');
    await page.getByRole('link', { name: /Descubra seu ponto de partida/ }).click();
    await page.screenshot({ path: `capturas/descoberta-${largura}.png` });
    await auditar(page, `descoberta em ${largura}`);
    await page.getByRole('button', { name: 'Começar' }).click();
    const seguir = page.getByRole('button', { name: 'Próxima' });
    const ajuda = page.getByRole('button', { name: /^(Dica \d de 3|Mostrar o lance)$/ });
    const fim = page.getByRole('heading', { name: /^Resultado de/ });
    const responder = async (n: number) => {
      await expect(page.getByText(`Posição ${n}, no máximo 20`)).toBeVisible();
      while (!(await seguir.isVisible())) {
        if (await ajuda.isEnabled().catch(() => false)) await ajuda.click().catch(() => undefined);
        await page.waitForTimeout(60);
      }
    };
    await responder(1);
    // Sai no meio: o que já respondeu fica.
    await page.goto('/#/hoje');
    await page.getByRole('link', { name: /Você parou na posição 2/ }).click();
    await page.getByRole('button', { name: 'Continuar' }).click();
    for (let n = 2; n <= 20; n++) {
      await responder(n);
      await seguir.click();
      await expect(fim.or(page.getByText(`Posição ${n + 1}, no máximo 20`))).toBeVisible();
      if (await fim.isVisible()) break;
    }
    await expect(fim).toBeVisible();
    await expect(page.getByText(/^A próxima abre em 28 dias/)).toBeVisible();
    await page.screenshot({ path: `capturas/descoberta-fim-${largura}.png`, fullPage: true });
    await auditar(page, `resultado da descoberta em ${largura}`);
    // Sozinha, a descoberta não muda o mapa.
    await page.goto('/#/perfil');
    await expect(page.getByText('Uma vez só não basta para concluir nada')).toBeVisible();
  });

  test(`tema da semana e relatório em ${largura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await entrar(page);
    await errar(page, 'garfo');
    await page.goto('/#/hoje');
    await page.reload();
    await expect(page.getByRole('link', { name: /^Tema da semana: garfo/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Treinar: garfo/ })).toBeVisible();
    await page.screenshot({ path: `capturas/hoje-tema-${largura}.png`, fullPage: true });
    await page.getByRole('link', { name: /^Tema da semana/ }).click();
    await expect(page.getByRole('heading', { name: 'Garfo', level: 1 })).toBeVisible();
    await expect(page.getByText(/Falhou em 5 partidas recentes/)).toBeVisible();
    await page.screenshot({ path: `capturas/tema-${largura}.png`, fullPage: true });
    await auditar(page, `tema em ${largura}`);

    await page.goto('/#/relatorio');
    await expect(page.getByText(/de ainda não sei para precisa de treino/)).toBeVisible();
    await expect(page.getByText(/^Ainda não sei\. Preciso de 20 previsões/)).toBeVisible();
    await page.screenshot({ path: `capturas/relatorio-${largura}.png`, fullPage: true });
    await auditar(page, `relatório em ${largura}`);

    await page.goto('/#/tema');
    const outro = page.locator('.escolher').first();
    const nome = await outro.locator('b').innerText();
    await outro.click();
    await expect(page.getByRole('heading', { name: nome, level: 1 })).toBeVisible();
    await expect(page.getByText('você escolheu.')).toBeVisible();
    await page.goto('/#/hoje');
    await expect(
      page.getByRole('link', { name: `Tema da semana: ${nome.toLowerCase()} Você escolheu.` }),
    ).toBeVisible();
  });
}

test('plano muda com o erro: final fraco traz final', async ({ page }) => {
  await entrar(page);
  await errar(page, 'final-de-peoes');
  await page.goto('/#/hoje');
  await page.reload();
  await expect(page.getByRole('link', { name: /^Tema da semana: rei e peões/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Final: regra do quadrado/ })).toBeVisible();
});
