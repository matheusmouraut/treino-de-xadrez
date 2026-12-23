/** Entrada pelo Lichess, com OAuth e PKCE. A chave fica só neste aparelho. */
export const SITE = 'https://lichess.org';
export const CHAVE_DO_LICHESS = 'xadrez-lichess';
const CHAVE = CHAVE_DO_LICHESS;
const IDA = 'xadrez-lichess-ida';
const VOLTA = 'xadrez-lichess-volta';

export type Acesso = { token: string; id: string; nome: string };
export class FalhaDoLichess extends Error {
  readonly tipo: 'rede' | 'acesso' | 'espere' | 'recusou';
  constructor(tipo: FalhaDoLichess['tipo'], texto: string) {
    super(texto);
    this.tipo = tipo;
  }
}

export function lerAcesso(): Acesso | null {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as Acesso | null;
  } catch {
    return null;
  }
}
export const esquecerAcesso = () => localStorage.removeItem(CHAVE);

const base64 = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/[+/=]/g, (c) => ({ '+': '-', '/': '_' })[c] ?? '');
const sorteado = () => base64(crypto.getRandomValues(new Uint8Array(48)));
const aqui = () => location.origin + location.pathname;

export async function irAoLichess() {
  const [segredo, estado] = [sorteado(), sorteado()];
  sessionStorage.setItem(IDA, JSON.stringify({ segredo, estado }));
  const resumo = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(segredo));
  const pedido = new URLSearchParams({
    response_type: 'code',
    client_id: location.host,
    redirect_uri: aqui(),
    scope: 'board:play',
    state: estado,
    code_challenge_method: 'S256',
    code_challenge: base64(new Uint8Array(resumo)),
  });
  location.assign(`${SITE}/oauth?${pedido}`);
}

/** Antes de desenhar o app: tira a resposta do Lichess do endereço e abre a tela certa. */
export function receberVolta() {
  const resposta = new URLSearchParams(location.search);
  if (!sessionStorage.getItem(IDA) || !resposta.has('state')) return;
  sessionStorage.setItem(VOLTA, location.search);
  history.replaceState(null, '', `${location.pathname}#/jogar/lichess`);
}

let trocando: Promise<Acesso | null> | null = null;
/** Troca a resposta pela chave. Nulo quando não há volta esperando. */
export function terminarEntrada(): Promise<Acesso | null> {
  trocando ??= trocar().finally(() => (trocando = null));
  return trocando;
}
async function trocar(): Promise<Acesso | null> {
  const volta = sessionStorage.getItem(VOLTA);
  if (!volta) return null;
  const ida = JSON.parse(sessionStorage.getItem(IDA) ?? '{}') as Record<string, string>;
  sessionStorage.removeItem(VOLTA);
  sessionStorage.removeItem(IDA);
  const resposta = new URLSearchParams(volta);
  if (resposta.get('state') !== ida.estado) {
    throw new FalhaDoLichess('recusou', 'A resposta não era deste pedido. Tente de novo.');
  }
  const codigo = resposta.get('code');
  if (!codigo) throw new FalhaDoLichess('recusou', 'O acesso não foi autorizado no Lichess.');
  const chave = await chamar('/api/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code: codigo,
      code_verifier: ida.segredo ?? '',
      redirect_uri: aqui(),
      client_id: location.host,
    }),
  });
  const { access_token: token } = (await chave.json()) as { access_token: string };
  const conta = await chamar('/api/account', { token });
  const { id, username } = (await conta.json()) as { id: string; username: string };
  const acesso = { token, id, nome: username };
  localStorage.setItem(CHAVE, JSON.stringify(acesso));
  return acesso;
}

export async function sairDoLichess({ token }: Acesso) {
  esquecerAcesso();
  // A chave some do aparelho mesmo se o site não responder.
  await chamar('/api/token', { method: 'DELETE', token }).catch(() => undefined);
}

export async function chamar(
  caminho: string,
  opcoes: { method?: string; body?: URLSearchParams; token?: string; signal?: AbortSignal } = {},
): Promise<Response> {
  const { token, signal = AbortSignal.timeout(15_000), ...resto } = opcoes;
  let resposta: Response;
  try {
    resposta = await fetch(SITE + caminho, {
      ...resto,
      signal,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      referrerPolicy: 'no-referrer',
    });
  } catch {
    throw new FalhaDoLichess('rede', 'Não consegui falar com o Lichess. Confira a internet.');
  }
  if (resposta.ok) return resposta;
  if (resposta.status === 401) {
    esquecerAcesso();
    throw new FalhaDoLichess('acesso', 'O Lichess encerrou o acesso. Conecte de novo.');
  }
  if (resposta.status === 429) {
    throw new FalhaDoLichess('espere', 'O Lichess pediu para esperar um minuto.');
  }
  if (resposta.status >= 500) throw new FalhaDoLichess('rede', 'O Lichess não respondeu.');
  throw new FalhaDoLichess('recusou', 'O Lichess não aceitou o pedido.');
}

/** O site manda uma linha vazia a cada 7 segundos. Mais que isto calado, a ligação caiu. */
const SILENCIO = 20_000;

/** Lê um fluxo de um JSON por linha até acabar, cair ou ser cancelado. */
export async function* linhas<T>(
  caminho: string,
  opcoes: { method?: string; body?: URLSearchParams; token: string; signal: AbortSignal },
): AsyncGenerator<T> {
  const calado = new AbortController();
  let alarme = setTimeout(() => calado.abort(), SILENCIO);
  try {
    const signal = AbortSignal.any([opcoes.signal, calado.signal]);
    const resposta = await chamar(caminho, { ...opcoes, signal });
    const leitor = resposta.body?.pipeThrough(new TextDecoderStream()).getReader();
    if (!leitor) return;
    let resto = '';
    for (;;) {
      const { done, value } = await leitor.read().catch(() => {
        throw new FalhaDoLichess('rede', 'A ligação com o Lichess caiu.');
      });
      if (done) return;
      clearTimeout(alarme);
      alarme = setTimeout(() => calado.abort(), SILENCIO);
      const partes = (resto + value).split('\n');
      resto = partes.pop() ?? '';
      for (const linha of partes) if (linha.trim()) yield JSON.parse(linha) as T;
    }
  } finally {
    clearTimeout(alarme);
    // Quem para de ler no meio também fecha a ligação.
    calado.abort();
  }
}
