import { crc32, deflateRawSync } from 'node:zlib';
import { expect, test } from '@playwright/test';
import { auditar, entrar } from './apoio.ts';

/** Zip mínimo, para montar um EPUB sem arquivo de terceiros no repositório. */
function zipar(arquivos: Record<string, string>): Buffer {
  const partes: Buffer[] = [];
  const indice: Buffer[] = [];
  let onde = 0;
  for (const [nome, texto] of Object.entries(arquivos)) {
    const cru = Buffer.from(texto);
    const dados = deflateRawSync(cru);
    const comum = Buffer.alloc(26);
    comum.writeUInt16LE(20, 0);
    comum.writeUInt16LE(8, 4);
    comum.writeUInt32LE(crc32(cru), 10);
    comum.writeUInt32LE(dados.length, 14);
    comum.writeUInt32LE(cru.length, 18);
    comum.writeUInt16LE(Buffer.byteLength(nome), 22);
    const local = Buffer.concat([Buffer.from('PK\x03\x04'), comum, Buffer.from(nome), dados]);
    const resto = Buffer.alloc(14);
    resto.writeUInt32LE(onde, 10);
    indice.push(
      Buffer.concat([Buffer.from('PK\x01\x02\x14\x00'), comum, resto, Buffer.from(nome)]),
    );
    partes.push(local);
    onde += local.length;
  }
  const central = Buffer.concat(indice);
  const fim = Buffer.alloc(22);
  fim.write('PK\x05\x06', 0, 'latin1');
  fim.writeUInt16LE(indice.length, 8);
  fim.writeUInt16LE(indice.length, 10);
  fim.writeUInt32LE(central.length, 12);
  fim.writeUInt32LE(onde, 16);
  return Buffer.concat([...partes, central, fim]);
}

const EPUB = {
  'META-INF/container.xml':
    '<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OPS/livro.opf"/></rootfiles></container>',
  'OPS/livro.opf':
    '<package xmlns="http://www.idpf.org/2007/opf" xmlns:dc="http://purl.org/dc/elements/1.1/"><metadata><dc:title>Caderno de finais</dc:title></metadata><manifest><item id="a" href="um%20dois.xhtml"/></manifest><spine><itemref idref="a"/></spine></package>',
  'OPS/um dois.xhtml':
    '<html><body><h1>Torres</h1><p>A torre fica atrás do peão passado, e o jabuti atravessa a coluna aberta sem pressa nenhuma até chegar.</p><script>window.invadiu = true</script></body></html>',
};

/** Um PDF de uma página com um parágrafo em duas linhas. */
function pdf(): Buffer {
  const texto =
    'BT /F1 12 Tf 72 700 Td (O rei ativo decide o fi-) Tj 0 -14 Td (nal de peoes.) Tj ET';
  const objetos = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    `<</Length ${texto.length}>>\nstream\n${texto}\nendstream`,
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>',
  ];
  let saida = '%PDF-1.4\n';
  const lugares = objetos.map((o, i) => {
    const onde = saida.length;
    saida += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return onde;
  });
  const xref = saida.length;
  saida += `xref\n0 6\n0000000000 65535 f \n${lugares
    .map((l) => `${String(l).padStart(10, '0')} 00000 n \n`)
    .join('')}trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(saida, 'latin1');
}

for (const [largura, altura] of [
  [360, 740],
  [1280, 800],
] as const) {
  test(`livro: lê, vê o lance, marca, busca e continua em ${largura}`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura });
    await entrar(page);
    await page.goto('/#/estudar');
    await page.getByRole('link', { name: 'Biblioteca' }).click();
    await page.getByRole('link', { name: /Fundamentos do Xadrez/ }).click();
    await expect(page.getByRole('heading', { name: 'Fundamentos do Xadrez' })).toBeVisible();
    await expect(page.locator('.sumario .lista li')).toHaveCount(48);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `capturas/livro-sumario-${largura}.png` });
    await auditar(page, `sumário em ${largura}`);

    await page.getByRole('link', { name: /^1\. Alguns mates simples/ }).click();
    const situacao = page.locator('.controle [role=status]');
    await expect(situacao).toContainText('Brancas jogam');
    const proximo = page.getByRole('button', { name: 'Próximo lance do texto' });
    await proximo.click();
    await expect(situacao).toContainText('1. Ta7');
    await expect(situacao).toContainText('No original: R - R 7');
    const caixa = page.locator('.leitor .area-do-tabuleiro');
    const antes = await caixa.boundingBox();
    for (let i = 0; i < 6; i++) await proximo.click();
    // O tabuleiro nunca sai do lugar: quem anda é o texto.
    await expect.poll(async () => (await caixa.boundingBox())?.height).toBe(antes?.height);
    await expect(page.locator('.lance-no-texto[aria-current]')).toBeInViewport();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `capturas/leitor-${largura}.png` });
    await auditar(page, `leitor em ${largura}`);

    // O original a um toque, com a notação antiga.
    await page.evaluate(() => scrollTo(0, 0));
    await page.getByRole('button', { name: 'Original em inglês' }).click();
    await expect(page.locator('.lance-no-texto').first()).toHaveText('R - R 7');
    await page.getByRole('button', { name: 'Original em inglês' }).click();

    // Marcar com anotação e guardar o lance na revisão.
    const paragrafo = page.locator('.paragrafo').filter({ hasText: 'última linha' }).first();
    await paragrafo.getByRole('button', { name: 'Marcar ou anotar este parágrafo' }).click();
    await paragrafo.getByLabel('Sua anotação, se quiser').fill('Empurrar para a borda');
    await auditar(page, `anotar em ${largura}`);
    await paragrafo.getByRole('button', { name: 'Marcar', exact: true }).click();
    await expect(paragrafo.locator('.anotacao')).toHaveText('Empurrar para a borda');
    await page.locator('.lance-no-texto').first().click();
    await page.getByRole('button', { name: 'Mais opções' }).click();
    await page.getByRole('button', { name: 'Guardar este lance na revisão' }).click();
    await expect(situacao).toContainText('Lance guardado na revisão');
    await page.waitForTimeout(700);

    // Volta de onde parou, com a marca na estante.
    await page.goto('/#/biblioteca');
    await expect(page.getByRole('link', { name: /Você parou aqui/ })).toContainText(
      'Alguns mates simples',
    );
    await expect(page.locator('.trechos')).toContainText('Empurrar para a borda');
    await page.screenshot({ path: `capturas/biblioteca-${largura}.png`, fullPage: true });
    await auditar(page, `estante em ${largura}`);

    // Busca com fonte. Sem trecho, diz que não achou.
    await page.getByLabel('Pergunte aos livros').fill('como criar um peão passado');
    await page.getByRole('button', { name: 'Procurar' }).click();
    const trechos = page.locator('.trechos li');
    await expect(trechos.first()).toContainText('José Raúl Capablanca, Fundamentos do Xadrez');
    await expect(trechos.first()).toContainText(/página \d+/);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `capturas/busca-nos-livros-${largura}.png` });
    await auditar(page, `busca em ${largura}`);
    await trechos.filter({ hasText: 'Como obter um peão passado' }).getByRole('link').click();
    await expect(page.getByRole('heading', { name: /Como obter um peão/ })).toBeAttached();
    await page.goto('/#/biblioteca');
    await page.getByLabel('Pergunte aos livros').fill('receita de bolo de cenoura');
    await page.getByRole('button', { name: 'Procurar' }).click();
    await expect(page.getByText('Não achei nenhum trecho sobre isso')).toBeVisible();
  });
}

test('revisão pergunta o lance guardado do livro', async ({ page }) => {
  await entrar(page);
  await page.goto('/#/biblioteca/livro/chess-fundamentals/1');
  await page.getByRole('button', { name: 'Próximo lance do texto' }).click();
  await page.getByRole('button', { name: 'Mais opções' }).click();
  await page.getByRole('button', { name: 'Guardar este lance na revisão' }).click();
  await expect(page.locator('.controle')).toContainText('Lance guardado na revisão');
  await page.goto('/#/treinar/revisao');
  await expect(page.getByText(/Ache o lance que está em Fundamentos do Xadrez/)).toBeVisible();
});

test('enciclopédia: filtra, abre o verbete e mostra os livros', async ({ page }) => {
  await entrar(page);
  await page.goto('/#/biblioteca/conceitos');
  await page.getByLabel('Procurar um conceito').fill('peão isolado');
  await page.locator('.lista a').first().click();
  await expect(page.locator('.trechos li').first()).toContainText('Fundamentos do Xadrez');
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'capturas/verbete.png', fullPage: true });
  await auditar(page, 'verbete');
});

test('posição da análise é achada no livro', async ({ page }) => {
  await entrar(page);
  await page.goto(`/#/analise/fen/${encodeURIComponent('7k/8/8/8/8/8/8/R6K w - - 0 1')}`);
  await page.getByRole('link', { name: 'Procurar esta posição nos livros' }).click();
  const primeira = page.locator('.lista li').first();
  await expect(primeira).toContainText('A mesma posição');
  await expect(primeira).toContainText('Alguns mates simples');
  await auditar(page, 'posição nos livros');
});

test('abre PGN, EPUB e PDF da pessoa e recusa o resto', async ({ page }) => {
  await entrar(page);
  const escolher = async (name: string, buffer: Buffer) => {
    await page.goto('/#/biblioteca');
    await page
      .locator('input[type=file]')
      .setInputFiles({ name, mimeType: 'application/octet-stream', buffer });
  };
  await escolher(
    'meu_estudo.pgn',
    Buffer.from(
      '[White "Ana"]\n[Black "Rui"]\n\n1. e4 {Toma o centro.} e5 (1... c5 2. Nf3) 2. Nf3 *',
    ),
  );
  await expect(page.getByRole('heading', { name: 'meu estudo' })).toBeVisible();
  await page.getByRole('link', { name: '1. Ana x Rui' }).last().click();
  await page.getByRole('button', { name: 'c5' }).click();
  await expect(page.locator('.controle')).toContainText('1... c5');
  await expect(page.getByText('Toma o centro.')).toBeVisible();

  await escolher('finais.epub', zipar(EPUB));
  await expect(page.getByRole('heading', { name: 'Caderno de finais' })).toBeVisible();
  await page.getByRole('link', { name: 'Torres' }).last().click();
  await expect(page.getByText(/o jabuti atravessa/)).toBeVisible();
  expect(await page.evaluate(() => 'invadiu' in window)).toBe(false);
  // Sem lances ligados, o leitor não mostra tabuleiro.
  await expect(page.locator('.leitor .tabuleiro')).toHaveCount(0);

  await escolher('rei.pdf', pdf());
  await expect(page.getByRole('heading', { name: 'rei' })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('link', { name: 'Página 1' }).last().click();
  await expect(page.getByText('O rei ativo decide o final de peoes.')).toBeVisible();

  // Os arquivos da pessoa entram na busca e saem quando ela apaga.
  await page.goto('/#/biblioteca/busca/jabuti');
  await expect(page.locator('.trechos li')).toContainText('Caderno de finais');
  await page.goto('/#/biblioteca');
  await page
    .getByRole('link', { name: /Caderno de finais/ })
    .first()
    .click();
  await page.getByRole('button', { name: 'Apagar da biblioteca' }).click();
  await expect(page.getByRole('heading', { name: 'Biblioteca' })).toBeVisible();
  await expect(page.getByText('Caderno de finais')).toHaveCount(0);

  await escolher('foto.png', Buffer.from('nada'));
  await expect(page.getByRole('alert')).toContainText('Abro arquivos PGN, EPUB e PDF.');
  await escolher('ruim.epub', Buffer.from('nada'));
  await expect(page.getByRole('alert')).toContainText('não abriu');
});
