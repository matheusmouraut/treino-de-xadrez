export type Situacao = 'ok' | 'fora';
export type Saude = { api: Situacao; banco: Situacao; maia: Situacao };

const ehSituacao = (valor: unknown): valor is Situacao => valor === 'ok' || valor === 'fora';

function ehSaude(valor: unknown): valor is Saude {
  if (typeof valor !== 'object' || valor === null) return false;
  const campos = valor as Record<string, unknown>;
  return ehSituacao(campos.api) && ehSituacao(campos.banco) && ehSituacao(campos.maia);
}

export async function buscarSaude(sinal?: AbortSignal): Promise<Saude> {
  const limite = AbortSignal.timeout(6000);
  const resposta = await fetch('/api/saude', {
    signal: sinal ? AbortSignal.any([sinal, limite]) : limite,
  });
  if (!resposta.ok) throw new Error(`API respondeu ${resposta.status}`);
  const corpo: unknown = await resposta.json();
  if (!ehSaude(corpo)) throw new Error('Resposta da API em formato inesperado');
  return corpo;
}
