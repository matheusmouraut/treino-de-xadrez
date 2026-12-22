import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export async function entrar(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Pular e jogar' }).click();
  await expect(page.getByRole('heading', { name: 'Jogar', level: 1 })).toBeVisible();
}

type Registro = { lances: string[] } & Record<string, unknown>;

/** Grava uma partida direto no banco e abre a tela dela. */
export async function abrirPartida(page: Page, dados: Registro, id = 'teste') {
  const agora = Date.now();
  await gravar(page, 'partidas', {
    personagem: 'nair',
    rating: 800,
    cor: 'white',
    ritmo: null,
    modo: 'livre',
    relogios: [],
    gastos: dados.lances.map(() => 1000),
    restante: null,
    voltados: 0,
    inicio: agora,
    atualizada: agora,
    fim: null,
    ...dados,
    id,
  });
  await page.goto(`/#/partida/${id}`);
}

export const gravar = (page: Page, tabela: string, valor: object) =>
  page.evaluate(
    ([nome, dado]) =>
      new Promise<void>((resolver, rejeitar) => {
        const pedido = indexedDB.open('xadrez');
        pedido.onerror = () => rejeitar(pedido.error);
        pedido.onsuccess = () => {
          const banco = pedido.result;
          const transacao = banco.transaction(nome, 'readwrite');
          transacao.objectStore(nome).put(dado);
          transacao.oncomplete = () => {
            banco.close();
            resolver();
          };
        };
      }),
    [tabela, valor] as const,
  );

/** Centro de uma casa na tela, com as brancas embaixo, a menos que girado. */
export async function centro(page: Page, casa: string, girado = false) {
  const caixa = await page.locator('.area-do-tabuleiro cg-board').boundingBox();
  if (!caixa) throw new Error('Tabuleiro fora da tela');
  const coluna = 'abcdefgh'.indexOf(casa.charAt(0));
  const fileira = Number(casa.charAt(1)) - 1;
  const x = girado ? 7 - coluna : coluna;
  const y = girado ? fileira : 7 - fileira;
  return {
    x: caixa.x + ((x + 0.5) * caixa.width) / 8,
    y: caixa.y + ((y + 0.5) * caixa.height) / 8,
  };
}

export async function tocar(page: Page, ...casas: string[]) {
  for (const casa of casas) {
    const { x, y } = await centro(page, casa);
    await page.mouse.click(x, y);
  }
}

export const minhaVez = (page: Page) =>
  expect(page.getByRole('status')).toContainText('Sua vez', { timeout: 40_000 });

export const lances = (page: Page) =>
  page.getByRole('list', { name: 'Lances' }).getByRole('button');

export async function auditar(page: Page, onde: string) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect
    .soft(
      violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`),
      onde,
    )
    .toEqual([]);
}
