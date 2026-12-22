import { expect, test } from 'vitest';
import { criarServidor } from '../src/servidor.ts';

const funciona = () => Promise.resolve();
const falha = () => Promise.reject(new Error('sem conexão'));

test('informa quando tudo responde', async () => {
  const resposta = await criarServidor({ banco: funciona, maia: funciona }).inject('/api/saude');
  expect(resposta.json()).toEqual({ api: 'ok', banco: 'ok', maia: 'ok' });
});

test('continua respondendo quando o banco e o Maia estão fora', async () => {
  const resposta = await criarServidor({ banco: falha, maia: falha }).inject('/api/saude');
  expect(resposta.statusCode).toBe(200);
  expect(resposta.json()).toEqual({ api: 'ok', banco: 'fora', maia: 'fora' });
});
