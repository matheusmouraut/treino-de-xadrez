import { useCallback, useEffect, useState } from 'react';
import app from '../../../config/app.json';
import { buscarSaude, type Saude } from './saude.ts';

type Estado =
  { fase: 'carregando' } | { fase: 'erro'; mensagem: string } | { fase: 'pronto'; saude: Saude };

const SERVICOS: [keyof Saude, string][] = [
  ['api', 'API'],
  ['banco', 'Banco de dados'],
  ['maia', 'Serviço Maia'],
];

export function App() {
  const [estado, setEstado] = useState<Estado>({ fase: 'carregando' });

  const verificar = useCallback(async (sinal?: AbortSignal) => {
    try {
      const saude = await buscarSaude(sinal);
      if (!sinal?.aborted) setEstado({ fase: 'pronto', saude });
    } catch {
      if (sinal?.aborted) return;
      const mensagem = navigator.onLine
        ? 'A API não respondeu. Rode "pnpm subir" ou "pnpm dev" e verifique de novo.'
        : 'Você está sem internet. Conecte e verifique de novo.';
      setEstado({ fase: 'erro', mensagem });
    }
  }, []);

  useEffect(() => {
    const controle = new AbortController();
    void Promise.resolve().then(() => verificar(controle.signal));
    return () => controle.abort();
  }, [verificar]);

  return (
    <main>
      <h1>{app.nome}</h1>
      <h2>Serviços</h2>
      <div aria-live="polite">
        {estado.fase === 'carregando' && <p>Verificando</p>}
        {estado.fase === 'erro' && <p role="alert">{estado.mensagem}</p>}
        {estado.fase === 'pronto' && (
          <dl>
            {SERVICOS.map(([chave, nome]) => (
              <div key={chave}>
                <dt>{nome}</dt>
                <dd>{estado.saude[chave] === 'ok' ? '✓ No ar' : '✕ Fora do ar'}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      <button
        type="button"
        onClick={() => {
          setEstado({ fase: 'carregando' });
          void verificar();
        }}
      >
        Verificar de novo
      </button>
    </main>
  );
}
