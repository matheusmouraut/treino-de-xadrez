import { expect, type Page, test } from '@playwright/test';
import { auditar, entrar, gravar, tocar } from './apoio.ts';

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
  await expect(page.getByText('1 de 6 linhas')).toBeVisible();
  await page.goto('/#/hoje');
  await expect(page.locator('.passos li[data-estado="feito"]')).toHaveCount(1);
});

for (const [largura, altura] of DUAS_LARGURAS) {
  test(`repertório: escolhe, troca e mostra os buracos em ${largura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await entrar(page);
    for (const [id, lances] of [
      ['um', 'e2e4 c7c5 g1f3'],
      ['dois', 'e2e4 c7c5 f1c4'],
      ['tres', 'e2e4 e7e5 g1f3 b8c6 f1b5'],
    ] as const) {
      await gravar(page, 'partidas', {
        id,
        personagem: 'nair',
        rating: 800,
        cor: 'white',
        ritmo: null,
        modo: 'livre',
        lances: lances.split(' '),
        relogios: [],
        gastos: [],
        restante: null,
        voltados: 0,
        inicio: 1,
        atualizada: 1,
        fim: { resultado: '1-0', motivo: 'desistência' },
      });
    }
    await page.goto('/#/estudar/aberturas');
    await page.getByRole('link', { name: /Meu repertório/ }).click();
    await expect(page.getByText('Nada escolhido ainda.')).toHaveCount(2);
    await auditar(page, `repertório vazio em ${largura}`);
    await page.getByRole('button', { name: 'Colocar Italiana' }).click();
    await expect(
      page.getByText('Em 2 partidas suas. Quem responde: Siciliana Aberta.'),
    ).toBeVisible();
    await expect(page.getByText('O repertório pede Bc4')).toBeVisible();
    await expect(page.getByText('Em 1 partida sua, e ainda sem estudo.')).toBeVisible();
    await expect(page.getByText('Em 1 partida você jogou Bb5.')).toBeVisible();
    await page.screenshot({ path: `capturas/repertorio-${largura}.png`, fullPage: true });
    await auditar(page, `repertório em ${largura}`);
    await page.getByRole('button', { name: 'Colocar Siciliana Aberta' }).click();
    await expect(page.getByRole('button', { name: 'Tirar Siciliana Aberta' })).toBeVisible();
    await expect(page.getByText('1.e4 c5', { exact: true })).toHaveCount(0);
    await page.locator('summary').first().click();
    await page.getByRole('button', { name: 'Trocar Londres' }).click();
    await expect(page.getByRole('button', { name: 'Tirar Londres' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Tirar Italiana' })).toHaveCount(0);
  });
}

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
  await expect(page.getByText('Ganhe esta posição contra o Stockfish.')).toBeVisible();
  for (const [de, para, seguinte] of [
    ['a4', 'a5', 2],
    ['a5', 'a6', 3],
    ['a6', 'a7', 4],
  ] as const) {
    await tocar(page, de, para);
    // Só aparece quando o motor respondeu. Tocar antes disso marcaria e desmarcaria a peça.
    await expect(page.getByText(`Seu lance ${seguinte}.`)).toBeVisible({ timeout: 20_000 });
  }
  await tocar(page, 'a7', 'a8');
  await page.getByRole('button', { name: /dama/i }).click();
  await expect(page.getByText('O final está ganho')).toBeVisible({ timeout: 20_000 });
  // O final jogado vira cartão. Vencido, ele volta em Finais e em Hoje, fora da revisão de tática.
  await page.evaluate(() => {
    const depois = Date.now() + 60 * 86_400_000;
    Date.now = () => depois;
  });
  await page.getByRole('button', { name: 'Voltar para Estudar' }).click();
  await expect(page.getByText('Hora de refazer')).toHaveCount(1);
  await page.screenshot({ path: 'capturas/finais-360.png' });
  await auditar(page, 'lista de finais');
  await page.goto('/#/hoje');
  await expect(page.getByText('Refazer: regra do quadrado').first()).toBeVisible();
  await page.goto('/#/treinar/revisao');
  await expect(page.getByText('Nada para revisar agora.')).toBeVisible();
});
