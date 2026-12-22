import { expect, test } from '@playwright/test';
import { abrirPartida, auditar, entrar, gravar } from './apoio.ts';

const DIA = 86_400_000;
const prova = (habilidade: string, dia: number, acertou: boolean) => ({
  habilidade,
  acertou,
  comAjuda: false,
  contexto: 'partida',
  fonte: `p${dia}`,
  quando: Date.now() - dia * DIA,
  lances: [8],
});
const LANCES = 'e2e4 e7e5 g1f3 b8c6 f3e5 c6e5 d2d4 e5c6 f1c4 g8f6'.split(' ');

test('mapa vazio diz que não sabe e convida a revisar', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await entrar(page);
  await abrirPartida(page, { lances: LANCES, fim: { resultado: '0-1', motivo: 'desistência' } });
  // A partida foi gravada por fora do app: recarrega para ele ler o banco.
  await page.goto('/#/perfil');
  await page.reload();
  await expect(page.getByText('Uma só não basta para concluir nada')).toBeVisible();
  await expect(page.locator('.areas summary .suave')).toHaveText(Array(7).fill('Ainda não sei'));
  await page.getByRole('link', { name: 'Revisar a última partida' }).click();
  await expect(page.getByRole('button', { name: /^Tentar de novo/ })).toBeVisible({
    timeout: 45_000,
  });
  // Uma partida, com um erro grave, não muda nada no mapa.
  await page.goto('/#/perfil');
  await expect(page.locator('.areas summary .suave')).toHaveText(Array(7).fill('Ainda não sei'));
  await page.getByText('Segurança das peças').click();
  await expect(page.getByText(/0 acertos e 1 erro/).first()).toBeVisible();
  await page
    .getByRole('link', { name: /^Erro de/ })
    .first()
    .click();
  await expect(page.getByText('O cavalo de e5 pode ser tomado com Cxe5.')).toBeVisible({
    timeout: 20_000,
  });
});

for (const [largura, altura] of [
  [360, 740],
  [1280, 800],
] as const) {
  test(`mapa com história em ${largura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await entrar(page);
    await abrirPartida(
      page,
      { lances: LANCES, fim: { resultado: '0-1', motivo: 'desistência' } },
      'p3',
    );
    const dias = [12, 9, 6, 5, 4, 3];
    const historias: [string, boolean[]][] = [
      ['conferir-casa', [false, false, false, false, false, false]],
      ['garfo', [true, true, true, true, true, true]],
      ['peca-de-graca', [true, false, true, false, true, false]],
      ['sair-da-abertura', [true, true, true]],
    ];
    await gravar(page, 'eventos', {
      id: 'e1',
      versao: 1,
      tipo: 'partida-analisada',
      partidaId: 'p3',
      quando: Date.now(),
      provas: historias.flatMap(([h, r]) =>
        r.map((ok, i) => prova(h, (r.length === 3 ? [5, 4, 3] : dias)[i] as number, ok)),
      ),
    });
    await page.goto('/#/perfil');
    await page.reload();
    await expect(page.locator('.areas summary').first()).toContainText(
      '1 para treinar, 1 oscila, de 4',
    );
    await page.getByText('Segurança das peças').click();
    await page.getByText('Tática', { exact: true }).click();
    await expect(page.getByText('Firme', { exact: true }).first()).toBeVisible();
    await page.screenshot({ path: `capturas/mapa-${largura}.png`, fullPage: true });
    await auditar(page, `mapa em ${largura}`);
  });
}
