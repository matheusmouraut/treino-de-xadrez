import type { Cor, Pedido, Ritmo, Sala } from '@xadrez/core';
import { createClient, type User } from '@supabase/supabase-js';
import { CHAVE_DA_SESSAO, emJogo, marcarEmJogo, SERVIDOR } from './configuracao.ts';

if (!SERVIDOR) throw new Error('App montado sem servidor');
const { url, chave } = SERVIDOR;
export const servidor = createClient(url, chave, {
  auth: { storageKey: CHAVE_DA_SESSAO, detectSessionInUrl: false },
});

/** Erro com texto para mostrar. `rede` diz que vale tentar de novo. */
export class Falhou extends Error {
  readonly rede: boolean;
  constructor(texto: string, rede = false) {
    super(texto);
    this.rede = rede;
  }
}
const SEM_REDE = 'Não consegui falar com o servidor. Confira a internet.';

export async function quemSou(): Promise<User | null> {
  const { data } = await servidor.auth.getSession();
  return data.session?.user ?? null;
}

/** Partida por link não pede cadastro: cria uma identidade só deste navegador. */
export async function entrarSeFaltar(): Promise<string> {
  const eu = await quemSou();
  if (eu) return eu.id;
  const { data, error } = await servidor.auth.signInAnonymously();
  if (error || !data.user) {
    throw new Falhou(
      error?.status === 429 ? 'Muita gente entrando agora. Espere um pouco.' : SEM_REDE,
      true,
    );
  }
  return data.user.id;
}

export type Convite = { ritmo: Ritmo; cor: Cor; de: string | null };
type Resposta = { agora: number; sala?: Sala; convite?: Convite; erro?: string };
/** `atraso` é quanto o relógio do servidor está à frente do deste aparelho. */
export type Vista = { sala: Sala; atraso: number };

async function pedir(corpo: object): Promise<Resposta & { atraso: number }> {
  await entrarSeFaltar();
  const { data } = await servidor.auth.getSession();
  const saiu = Date.now();
  let resposta: Response;
  let lido: Resposta;
  try {
    resposta = await fetch(`${url}/functions/v1/sala`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${data.session?.access_token ?? ''}`,
        apikey: chave,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(10_000),
    });
    lido = (await resposta.json()) as Resposta;
  } catch {
    throw new Falhou(SEM_REDE, true);
  }
  if (!resposta.ok) throw new Falhou(lido.erro ?? SEM_REDE, resposta.status >= 500);
  // A resposta demorou metade da ida e volta, mais ou menos.
  return { ...lido, atraso: lido.agora - (saiu + Date.now()) / 2 };
}
const vista = ({ sala, atraso }: Resposta & { atraso: number }): Vista => {
  if (!sala) throw new Falhou(SEM_REDE, true);
  return { sala, atraso };
};

export const criarSala = async (dados: { ritmo: Ritmo; cor: Cor; nome: string }) =>
  vista(await pedir({ acao: 'criar', ...dados }));
export const mandar = async (sala: string, pedido: Pedido) => vista(await pedir({ sala, pedido }));
export async function verSala(sala: string): Promise<Vista | { convite: Convite }> {
  const r = await pedir({ acao: 'ver', sala });
  return r.convite ? { convite: r.convite } : vista(r);
}

/** Partida correndo em outro aparelho da mesma conta também fecha a ajuda aqui. */
export async function conferirEmJogo() {
  // A do Lichess não é deste servidor.
  if (emJogo()?.startsWith('lichess/')) return;
  if (!(await quemSou())) return marcarEmJogo(null);
  const { data, error } = await servidor
    .from('salas')
    .select('id, brancas, pretas')
    .eq('terminada', false)
    .not('brancas', 'is', null)
    .not('pretas', 'is', null)
    .order('mudou', { ascending: false })
    .limit(1);
  // Sem resposta, fica como estava.
  if (!error) marcarEmJogo(data[0] ? `sala/${data[0].id}` : null);
}

export async function pedirCodigo(email: string) {
  const { error } = await servidor.auth.signInWithOtp({ email });
  if (!error) return;
  throw new Falhou(
    error.status === 429
      ? 'Muitos pedidos de código. Espere alguns minutos.'
      : error.status && error.status < 500
        ? 'Este e-mail não foi aceito. Confira se está certo.'
        : SEM_REDE,
  );
}
export async function entrarComCodigo(email: string, token: string) {
  const { error } = await servidor.auth.verifyOtp({ email, token, type: 'email' });
  if (error) {
    throw new Falhou(error.status ? 'Código errado ou vencido. Peça outro.' : SEM_REDE);
  }
}
export const sair = () => servidor.auth.signOut({ scope: 'local' });
export async function apagarConta() {
  const { error } = await servidor.rpc('apagar_conta');
  if (error) throw new Falhou(error.code === '55000' ? `${error.message}.` : SEM_REDE);
  await sair();
}
