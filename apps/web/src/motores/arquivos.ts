/** Os motores ficam em um cache próprio, para jogar sem internet depois da primeira partida. */
const CACHE = 'motores';

export async function guardar(url: string): Promise<Response> {
  const cache = await caches.open(CACHE).catch(() => null);
  const guardado = await cache?.match(url);
  if (guardado) return guardado;
  const resposta = await fetch(url);
  if (!resposta.ok) throw new Error(`Falha ao baixar ${url}: ${resposta.status}`);
  if (cache) {
    // Espaço cheio não impede de jogar agora.
    await cache.put(url, resposta.clone()).catch(() => {});
  }
  return resposta;
}

/** Tira do aparelho as versões antigas dos motores. */
export async function limparAntigos(usados: string[]) {
  const cache = await caches.open(CACHE).catch(() => null);
  if (!cache) return;
  const validos = new Set(usados.map((url) => new URL(url, location.href).href));
  for (const pedido of await cache.keys()) {
    if (!validos.has(pedido.url)) await cache.delete(pedido);
  }
}
