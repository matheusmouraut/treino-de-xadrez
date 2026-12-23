import { type Browser, expect, type Page, test } from '@playwright/test';
import { auditar, centro, entrar, gravar, lances } from '../../testes-tela/apoio.ts';

async function lance(page: Page, de: string, para: string, girado = false) {
  for (const casa of [de, para]) {
    const { x, y } = await centro(page, casa, girado);
    await page.mouse.click(x, y);
  }
}

async function convidar(browser: Browser, ritmo = '10 min') {
  const [ana, bia] = await Promise.all(
    [0, 1].map(async () => (await browser.newContext()).newPage()),
  );
  if (!ana || !bia) throw new Error('Faltou abrir navegador');
  await entrar(ana);
  await ana.getByRole('link', { name: 'Jogar com alguém' }).click();
  await ana.getByLabel('Seu nome para a outra pessoa').fill('Ana');
  await ana.getByText(ritmo, { exact: true }).click();
  await ana.getByText('Brancas', { exact: true }).click();
  await auditar(ana, 'criar convite');
  await ana.getByRole('button', { name: 'Criar o link' }).click();
  const link = await ana.getByLabel('Link da partida').inputValue();
  await auditar(ana, 'esperando');
  await bia.goto(link);
  await expect(bia.getByText('Ana chamou você')).toBeVisible();
  await bia.getByLabel('Seu nome para a outra pessoa').fill('Bia');
  await auditar(bia, 'aceitar convite');
  await bia.getByRole('button', { name: 'Aceitar e jogar' }).click();
  await expect(bia.getByRole('status')).toHaveText('Vez de Ana');
  await expect(ana.getByRole('status')).toHaveText('Sua vez');
  return { ana, bia, link };
}

test('partida por link inteira: lances, queda, ajuda fechada, mate, revisão e revanche', async ({
  browser,
}) => {
  const { ana, bia, link } = await convidar(browser);
  await lance(ana, 'f2', 'f3');
  await expect(bia.getByRole('status')).toHaveText('Sua vez');
  await lance(bia, 'e7', 'e5', true);
  await expect(lances(ana)).toHaveCount(2);

  // A ajuda fecha para as duas, inclusive por endereço direto.
  for (const rota of ['analise', 'treinar', 'estudar', 'biblioteca', 'hoje']) {
    await ana.goto(`/#/${rota}`);
    await expect(ana.getByRole('heading', { name: 'Fechado durante a partida' })).toBeVisible();
  }
  await auditar(ana, 'fechado');
  await ana.reload();
  await ana.getByRole('link', { name: 'Voltar ao jogo' }).click();
  await expect(lances(ana)).toHaveCount(2);

  // Sem internet o lance fica na tela e segue quando ela volta.
  await ana.context().setOffline(true);
  await lance(ana, 'g2', 'g4');
  await expect(ana.getByText('Sem ligação. O lance vai assim que ela voltar.')).toBeVisible();
  await expect(lances(ana)).toHaveCount(3);
  await expect(lances(bia)).toHaveCount(2);
  await ana.context().setOffline(false);
  await expect(lances(bia)).toHaveCount(3);
  await ana.screenshot({ path: 'capturas/amigo-mesa.png' });
  await bia.setViewportSize({ width: 390, height: 844 });
  await bia.screenshot({ path: 'capturas/amigo-mesa-celular.png' });
  await auditar(bia, 'mesa no celular');

  // Quem não joga não entra.
  const outra = await (await browser.newContext()).newPage();
  await outra.goto(link);
  await expect(outra.getByRole('alert')).toHaveText('Esta partida já tem duas pessoas.');

  await lance(bia, 'd8', 'h4', true);
  await expect(bia.getByRole('status')).toHaveText('Vitória por xeque-mate');
  await expect(ana.getByRole('status')).toHaveText('Derrota por xeque-mate');

  await bia.getByRole('button', { name: 'Revanche' }).click();
  await expect(ana.getByText('Bia quer revanche.')).toBeVisible();
  await ana.getByRole('button', { name: 'Aceitar revanche' }).click();
  // Os lados trocam.
  await expect(bia.getByRole('status')).toHaveText('Sua vez');
  await expect(ana.getByRole('status')).toHaveText('Vez de Bia');
  await ana.getByRole('button', { name: 'Desistir' }).click();
  await ana.getByRole('dialog').getByRole('button', { name: 'Desistir' }).click();
  await expect(bia.getByRole('status')).toHaveText('Vitória por desistência');

  // Acabou: a ajuda volta e a partida está no aparelho para rever.
  await ana.goto('/#/perfil');
  await ana.getByRole('link', { name: /Bia/ }).click();
  await expect(ana.getByRole('heading', { name: 'Fechado durante a partida' })).toHaveCount(0);
  await expect(lances(ana)).toHaveCount(4);
});

test('empate oferecido e aceito', async ({ browser }) => {
  const { ana, bia } = await convidar(browser, '3+2');
  await lance(ana, 'e2', 'e4');
  await expect(bia.getByRole('status')).toHaveText('Sua vez');
  await lance(bia, 'e7', 'e5', true);
  await ana.getByRole('button', { name: 'Empate' }).click();
  await expect(bia.getByText('Ana oferece empate.')).toBeVisible();
  await bia.getByRole('button', { name: 'Aceitar empate' }).click();
  await expect(ana.getByRole('status')).toHaveText('Empate por acordo');
});

async function entrarNaConta(page: Page, email: string) {
  const desde = Date.now();
  await page.goto('/#/conta');
  await page.getByRole('textbox', { name: 'E-mail' }).fill(email);
  await page.getByLabel(/Aceito guardar/).check();
  await page.getByRole('button', { name: 'Receber o código' }).click();
  await expect(page.getByLabel('Código que chegou no e-mail')).toBeVisible();
  let codigo = '';
  await expect(async () => {
    const correio = process.env.MAILPIT_URL ?? '';
    const lista = (await (
      await fetch(`${correio}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)
    ).json()) as { messages: { ID: string; Created: string }[] };
    const carta = lista.messages.find((m) => Date.parse(m.Created) >= desde - 1000);
    if (!carta) throw new Error('Ainda não chegou');
    const { Text } = (await (await fetch(`${correio}/api/v1/message/${carta.ID}`)).json()) as {
      Text: string;
    };
    codigo = /\b\d{6}\b/.exec(Text)?.[0] ?? '';
    expect(codigo).not.toBe('');
  }).toPass({ timeout: 20_000 });
  await page.getByLabel('Código que chegou no e-mail').fill(codigo);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByText('Em dia desde')).toBeVisible();
}

test('conta: o que está em um aparelho aparece no outro, e apagar apaga', async ({ browser }) => {
  const email = `tela-${Date.now()}@exemplo.test`;
  const um = await (await browser.newContext()).newPage();
  await entrar(um);
  await gravar(um, 'marcas', {
    id: 'm1',
    livro: 'l',
    secao: 's',
    bloco: 0,
    texto: 't',
    nota: 'do primeiro',
    criada: 1,
  });
  await um.goto('/#/conta');
  await expect(um.getByRole('heading', { name: 'Conta', level: 1 })).toBeVisible();
  await auditar(um, 'entrar na conta');
  await entrarNaConta(um, email);
  await auditar(um, 'conta aberta');
  await um.screenshot({ path: 'capturas/conta.png' });

  // O servidor local segura novo código para o mesmo e-mail por um segundo.
  const dois = await (await browser.newContext()).newPage();
  await dois.waitForTimeout(1500);
  await entrar(dois);
  await entrarNaConta(dois, email);
  const nota = (page: Page) =>
    page.evaluate(
      () =>
        new Promise<string | undefined>((ok) => {
          const pedido = indexedDB.open('xadrez');
          pedido.onsuccess = () => {
            const leitura = pedido.result.transaction('marcas').objectStore('marcas').get('m1');
            leitura.onsuccess = () => {
              pedido.result.close();
              ok((leitura.result as { nota: string } | undefined)?.nota);
            };
          };
        }),
    );
  await expect.poll(() => nota(dois)).toBe('do primeiro');

  await dois.getByRole('button', { name: 'Apagar a conta' }).click();
  await dois.getByRole('dialog').getByRole('button', { name: 'Apagar a conta' }).click();
  await expect(dois.getByRole('button', { name: 'Receber o código' })).toBeVisible();
  // O que estava no aparelho fica.
  expect(await nota(dois)).toBe('do primeiro');
});
