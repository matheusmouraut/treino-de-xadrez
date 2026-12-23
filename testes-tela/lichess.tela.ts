import { createHash } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, type Page, test } from '@playwright/test';
import { auditar, centro, entrar, lances } from './apoio.ts';

/** Lichess de mentira, com o formato da documentação da Board API. Nada sai do computador. */
async function lichessDeMentira() {
  const pedidos: string[] = [];
  const estado = {
    type: 'gameState',
    moves: '',
    wtime: 600_000,
    btime: 600_000,
    winc: 0,
    binc: 0,
    status: 'started',
    winner: undefined as string | undefined,
    wdraw: undefined as true | undefined,
  };
  const jogos = new Set<ServerResponse>();
  let eventos: ServerResponse | null = null;
  let busca: ServerResponse | null = null;
  let desafio = '';
  const mandar = (r: ServerResponse, dado: object) => r.write(`${JSON.stringify(dado)}\n`);
  const contar = () => jogos.forEach((r) => mandar(r, estado));
  const corpo = async (p: IncomingMessage) => {
    let texto = '';
    for await (const parte of p) texto += String(parte);
    return new URLSearchParams(texto);
  };

  const servidor = createServer((p, r) => {
    void (async () => {
      const cabecalhos = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
        'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      };
      if (p.method === 'OPTIONS') return r.writeHead(204, cabecalhos).end();
      const caminho = p.url ?? '';
      pedidos.push(`${p.method} ${caminho}`);
      const json = (dado: object, status = 200) =>
        r
          .writeHead(status, { ...cabecalhos, 'Content-Type': 'application/json' })
          .end(JSON.stringify(dado));
      const fluxo = () => {
        r.writeHead(200, { ...cabecalhos, 'Content-Type': 'application/x-ndjson' });
        r.write('\n');
      };
      if (p.method === 'POST' && caminho === '/api/token') {
        const c = await corpo(p);
        const resumo = createHash('sha256')
          .update(c.get('code_verifier') ?? '')
          .digest('base64url');
        return c.get('code') === 'codigo' && resumo === desafio
          ? json({ token_type: 'Bearer', access_token: 'chave', expires_in: 1000 })
          : json({ error: 'invalid' }, 400);
      }
      if (p.headers.authorization !== 'Bearer chave') return json({ error: 'No such token' }, 401);
      if (caminho === '/api/token') return r.writeHead(204, cabecalhos).end();
      if (caminho === '/api/account') return json({ id: 'ana', username: 'Ana' });
      if (caminho === '/api/stream/event') {
        fluxo();
        // Partida antiga, que não é a procurada.
        mandar(r, { type: 'gameStart', game: { gameId: 'velha' } });
        eventos = r;
        return;
      }
      if (caminho === '/api/board/seek') {
        const c = await corpo(p);
        pedidos.push(`busca ${c}`);
        fluxo();
        busca = r;
        return;
      }
      if (caminho === '/api/board/game/stream/nova') {
        fluxo();
        jogos.add(r);
        r.on('close', () => jogos.delete(r));
        return void mandar(r, {
          type: 'gameFull',
          id: 'nova',
          variant: { key: 'standard' },
          clock: { initial: 600_000, increment: 0 },
          white: { id: 'ana', name: 'Ana', rating: 1500 },
          black: { id: 'rui', name: 'Rui', rating: 1612 },
          state: estado,
        });
      }
      const [, acao, valor] = /^\/api\/board\/game\/nova\/(\w+)(?:\/(\w+))?$/.exec(caminho) ?? [];
      if (acao === 'move') estado.moves = `${estado.moves} ${valor}`.trim();
      else if (acao === 'draw') estado.wdraw = true;
      else if (acao === 'resign') Object.assign(estado, { status: 'resign', winner: 'black' });
      else return json({ error: 'Not found' }, 404);
      json({ ok: true });
      contar();
    })();
  });
  await new Promise<void>((ok) => servidor.listen(0, '127.0.0.1', ok));
  return {
    porta: (servidor.address() as AddressInfo).port,
    pedidos,
    prometer: (d: string) => (desafio = d),
    aceitar() {
      if (eventos) mandar(eventos, { type: 'gameStart', game: { gameId: 'nova' } });
      busca?.end();
    },
    rival(uci: string) {
      estado.moves += ` ${uci}`;
      estado.wdraw = undefined;
      contar();
    },
    cair: () => jogos.forEach((r) => r.destroy()),
    fechar: () => {
      servidor.closeAllConnections();
      servidor.close();
    },
  };
}

async function lance(page: Page, de: string, para: string) {
  for (const casa of [de, para]) {
    const { x, y } = await centro(page, casa);
    await page.mouse.click(x, y);
  }
}

test('Lichess: conectar, procurar, jogar, cair, desistir, rever e desconectar', async ({
  page,
}) => {
  const site = await lichessDeMentira();
  await page.addInitScript((porta) => {
    const original = window.fetch.bind(window);
    window.fetch = (url, opcoes) =>
      original(
        typeof url === 'string'
          ? url.replace('https://lichess.org', `http://127.0.0.1:${porta}`)
          : url,
        opcoes,
      );
  }, site.porta);
  // A tela de autorização do Lichess: aqui, aceita na hora.
  await page.route('https://lichess.org/oauth?*', async (rota) => {
    const pedido = new URL(rota.request().url()).searchParams;
    expect(pedido.get('scope')).toBe('board:play');
    expect(pedido.get('code_challenge_method')).toBe('S256');
    site.prometer(pedido.get('code_challenge') ?? '');
    const volta = `${pedido.get('redirect_uri')}?code=codigo&state=${pedido.get('state')}`;
    await rota.fulfill({
      contentType: 'text/html',
      body: `<script>location.replace(${JSON.stringify(volta)})</script>`,
    });
  });

  await entrar(page);
  await page.getByRole('link', { name: /no Lichess/ }).click();
  await expect(page.getByRole('button', { name: 'Conectar ao Lichess' })).toBeVisible();
  await auditar(page, 'conectar');
  await page.getByRole('button', { name: 'Conectar ao Lichess' }).click();
  await expect(page.getByText('Conectado como Ana.')).toBeVisible();
  // A resposta com o código não fica no endereço.
  expect(page.url()).not.toContain('codigo');
  await expect(page.getByText('3+2')).toHaveCount(0);
  await auditar(page, 'procurar');

  await page.getByRole('button', { name: 'Procurar partida' }).click();
  await expect(page.getByText('Procurando alguém.')).toBeVisible();
  await expect.poll(() => site.pedidos).toContain('busca rated=false&time=10&increment=0');
  site.aceitar();
  await expect(page.getByRole('status')).toHaveText('Sua vez');
  await expect(page).toHaveURL(/#\/lichess\/nova$/);

  await lance(page, 'e2', 'e4');
  await expect(page.getByRole('status')).toHaveText('Vez de Rui');
  await expect.poll(() => site.pedidos).toContain('POST /api/board/game/nova/move/e2e4');
  site.rival('e7e5');
  await expect(page.getByRole('status')).toHaveText('Sua vez');
  await auditar(page, 'mesa');
  await page.goto('/#/analise');
  await expect(page.getByRole('heading', { name: 'Fechado durante a partida' })).toBeVisible();
  await page.getByRole('link', { name: 'Voltar ao jogo' }).click();
  await expect(lances(page)).toHaveCount(2);

  // A ligação cai, o rival não espera, e o app volta sozinho para a posição certa.
  site.cair();
  await expect(page.getByText('Religando.')).toBeVisible();
  await expect(page.getByText('Religando.')).toHaveCount(0);
  await lance(page, 'g1', 'f3');
  await expect(lances(page)).toHaveCount(3);
  await page.getByRole('button', { name: 'Empate' }).click();
  await expect(page.getByText('Você ofereceu empate.')).toBeVisible();
  site.rival('b8c6');
  await expect(lances(page)).toHaveCount(4);
  // Cada lance foi mandado uma vez só.
  expect(site.pedidos.filter((p) => p.includes('/move/'))).toHaveLength(2);

  await page.getByRole('button', { name: 'Desistir' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Desistir' }).click();
  await expect(page.getByRole('status')).toHaveText('Derrota por desistência');
  await expect(page.getByRole('button', { name: 'Revanche' })).toHaveCount(0);
  await page.goto('/#/perfil');
  await expect(page.getByRole('link', { name: /Rui 1612/ })).toBeVisible();

  await page.goto('/#/jogar/lichess');
  await page.getByRole('button', { name: 'Desconectar' }).click();
  await expect(page.getByRole('button', { name: 'Conectar ao Lichess' })).toBeVisible();
  expect(site.pedidos).toContain('DELETE /api/token');
  site.fechar();
});
