import { expect, type Page, test } from '@playwright/test';
import { abrirPartida, auditar, entrar, tocar } from './apoio.ts';

/** Pede as três dicas e a resposta até o exercício acabar. */
async function verResposta(page: Page) {
  const fim = page.getByRole('button', { name: /^(Próximo|Ver o resultado)$/ });
  const ajuda = page.getByRole('button', { name: /^(Dica \d de 3|Mostrar o lance)$/ });
  while (!(await fim.isVisible())) {
    if (await ajuda.isEnabled().catch(() => false)) await ajuda.click().catch(() => undefined);
    await page.waitForTimeout(60);
  }
  return fim;
}

for (const [largura, altura] of [
  [360, 740],
  [1280, 800],
] as const) {
  test(`tática: dicas, resposta, resultado e volta na revisão em ${largura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await entrar(page);
    await page.goto('/#/treinar/misto');
    await expect(page.getByText(/Ache o melhor lance das/)).toBeVisible();
    await page.getByRole('button', { name: 'Dica 1 de 3' }).click();
    const topo = (await page.locator('.area-do-tabuleiro').boundingBox())?.y;
    await page.screenshot({ path: `capturas/tatica-${largura}.png` });
    await auditar(page, `tática em ${largura}`);
    for (let i = 0; i < 10; i++) {
      const fim = await verResposta(page);
      expect((await page.locator('.area-do-tabuleiro').boundingBox())?.y).toBe(topo);
      if (i === 0) await page.screenshot({ path: `capturas/tatica-fim-${largura}.png` });
      await fim.click();
    }
    await expect(page.getByText('0 de 10')).toBeVisible();
    await page.screenshot({ path: `capturas/tatica-resultado-${largura}.png` });
    await page.goto('/#/treinar');
    await expect(page.getByText('0 de 10 já decorados.')).toBeVisible();
  });
}

test('tema só traz o tema, e a revisão abre sem internet', async ({ page, context }) => {
  await entrar(page);
  await page.goto('/#/treinar/garfo');
  await expect(page.getByText(/Ache o melhor lance das/)).toBeVisible();
  await (await verResposta(page)).click();
  // Adianta o vencimento, como se o tempo tivesse passado.
  await page.evaluate(
    () =>
      new Promise<void>((pronto) => {
        indexedDB.open('xadrez').onsuccess = (e) => {
          const banco = (e.target as IDBOpenDBRequest).result;
          const t = banco.transaction('cartoes', 'readwrite');
          const loja = t.objectStore('cartoes');
          loja.getAll().onsuccess = (r) => {
            for (const c of (r.target as IDBRequest).result) {
              if (!c.exercicio.temas.includes('garfo')) throw new Error('Tema errado');
              c.memoria.vence = Date.now() - 1000;
              loja.put(c);
            }
          };
          t.oncomplete = () => {
            banco.close();
            pronto();
          };
        };
      }),
  );
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.goto('/#/treinar/revisao');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Dica 1 de 3' })).toBeVisible();
  await (await verResposta(page)).click();
  await expect(page.getByText('0 de 1')).toBeVisible();
});

test('erro de partida analisada vira exercício', async ({ page }) => {
  await entrar(page);
  await abrirPartida(page, {
    lances: 'e2e4 e7e5 g1f3 b8c6 f3e5 c6e5 d2d4 e5c6'.split(' '),
    fim: { resultado: '0-1', motivo: 'desistência' },
  });
  await page.getByRole('link', { name: 'Revisar a partida' }).click();
  await expect(page.getByRole('button', { name: /^Tentar de novo/ })).toBeVisible({
    timeout: 45_000,
  });
  await page.goto('/#/treinar');
  await expect(page.getByText('1 posição das suas partidas')).toBeVisible();
  // Partida analisada por uma versão antiga, que não gravava os erros: eles aparecem ao abrir.
  await page.evaluate(
    () =>
      new Promise<void>((pronto) => {
        indexedDB.open('xadrez').onsuccess = (e) => {
          const banco = (e.target as IDBOpenDBRequest).result;
          const t = banco.transaction(['cartoes', 'eventos'], 'readwrite');
          t.objectStore('cartoes').clear();
          const eventos = t.objectStore('eventos');
          eventos.getAll().onsuccess = (r) => {
            for (const x of (r.target as IDBRequest).result)
              if (x.tipo === 'partida-analisada') eventos.put({ ...x, versao: 1 });
          };
          t.oncomplete = () => {
            banco.close();
            pronto();
          };
        };
      }),
  );
  await page.reload();
  await expect(page.getByText('1 posição das suas partidas')).toBeVisible();
  await page.goto('/#/treinar/erros');
  await expect(page.getByText(/Na partida contra Nair 800, você jogou Cxe5/)).toBeVisible();
});

test('padrões de mate: galeria, dez exercícios e ideia no topo', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await entrar(page);
  await page.goto('/#/treinar/mates');
  await expect(page.locator('.mates li')).toHaveCount(16);
  await expect(page.locator('.mates cg-board').first()).toBeVisible();
  await page.screenshot({ path: 'capturas/mates-360.png' });
  await auditar(page, 'mates');
  await page.getByRole('link', { name: /Abafado/ }).click();
  await page.getByRole('link', { name: /treinar 10/ }).click();
  await expect(page.locator('.fala').getByText('O cavalo dá o mate.')).toBeVisible();
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'capturas/mate-360.png' });
  await (await verResposta(page)).click();
  await expect(page.getByRole('img', { name: '1 de 10 feitos, 0 de primeira' })).toBeVisible();
});

test('nada para ganhar: lance seguro passa, e o erro da partida não', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await entrar(page);
  await page.goto('/#/treinar/posicao-calma');
  await expect(page.getByText(/Ache o melhor lance das/)).toBeVisible();
  await verResposta(page);
  await expect(page.getByText(/Aqui não há nada para ganhar. Na partida, jogaram/)).toBeVisible();
  await expect(page.getByText(/O motor prefere/)).toBeVisible();
  await page.screenshot({ path: 'capturas/calma-360.png' });
});

test('ciclo: monta, guarda no meio, fecha a volta e propõe a meta', async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await entrar(page);
  await page.goto('/#/treinar/ciclos');
  await page.screenshot({ path: 'capturas/ciclos-360.png' });
  await auditar(page, 'ciclos vazio');
  await page.getByRole('button', { name: 'Começar a volta 1' }).click();
  await expect(page.getByText('Volta 1, 1 de 20')).toBeVisible();
  await (await verResposta(page)).click();
  await expect(page.getByText('Volta 1, 2 de 20')).toBeVisible();
  // O conjunto está guardado: segue de onde parou, sem internet.
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('Volta 1, 2 de 20')).toBeVisible();
  await page.screenshot({ path: 'capturas/ciclo-volta-360.png' });
  await auditar(page, 'volta');
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page.getByText('Você parou na posição 2 de 20.')).toBeVisible();
  // Adianta a volta até a última posição.
  await page.evaluate(
    () =>
      new Promise<void>((pronto) => {
        indexedDB.open('xadrez').onsuccess = (e) => {
          const banco = (e.target as IDBOpenDBRequest).result;
          const t = banco.transaction('ciclos', 'readwrite');
          const loja = t.objectStore('ciclos');
          loja.getAll().onsuccess = (r) => {
            const [c] = (r.target as IDBRequest).result;
            c.voltas[0].feitos = Array.from({ length: 19 }, () => ({ certo: true, ms: 20000 }));
            loja.put(c);
          };
          t.oncomplete = () => {
            banco.close();
            pronto();
          };
        };
      }),
  );
  await page.reload();
  await page.getByRole('link', { name: 'Continuar a volta' }).click();
  await expect(page.getByText('Volta 1, 20 de 20')).toBeVisible();
  await (await verResposta(page)).click();
  await expect(page.getByRole('heading', { name: 'Volta 2 de 5' })).toBeVisible();
  await expect(page.getByText('19 de 20')).toBeVisible();
  await expect(page.getByText(/Meta da próxima volta: .*com pelo menos 19 certos/)).toBeVisible();
  await page.screenshot({ path: 'capturas/ciclos-resultado-360.png' });
  await auditar(page, 'ciclos');
  await page.goto('/#/hoje');
  await expect(page.getByText('Volta do ciclo')).toBeVisible();
});

test.describe('corrida', () => {
  // Sem o service worker, a rota abaixo troca os arquivos de exercícios.
  test.use({ serviceWorkers: 'block' });
  for (const modo of ['corrida', 'sobrevivencia']) {
    test(`${modo}: conta acertos, acaba no terceiro erro e guarda a marca`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 740 });
      let n = 0;
      // Torre em d8 é mate. Qualquer outro lance é erro.
      const linha = () =>
        `fixo${n++}\t6k1/1r3ppp/8/8/8/8/5PPP/3R2K1 b - - 0 1\tb7b2 d1d8\t800\tmate-em-1`;
      await page.route(/\/assets\/\d+-[^/]+\.tsv$/, (rota) =>
        rota.fulfill({ body: Array.from({ length: 12 }, linha).join('\n') }),
      );
      await entrar(page);
      await page.goto(`/#/treinar/${modo}`);
      const vez = page.getByText('Brancas jogam');
      const certos = page.locator('.placar dd').first();
      for (let i = 0; i < 4; i++) {
        await expect(certos).toHaveText(i ? '1' : '0');
        if (i) await expect(page.getByText(`${i - 1} de 3`)).toBeVisible();
        await expect(vez).toBeVisible();
        // O adversário joga primeiro.
        await page.waitForTimeout(800);
        if (!i) {
          await page.screenshot({ path: `capturas/${modo}-360.png` });
          await auditar(page, modo);
        }
        await tocar(page, i ? 'g1' : 'd1', i ? 'f1' : 'd8');
        if (i < 3) await page.waitForTimeout(900);
      }
      await expect(page.getByText('Sua melhor marca é 1.')).toBeVisible();
      await page.goto('/#/treinar');
      await expect(page.getByText('0 de 3 já decorados.')).toBeVisible();
    });
  }
});
