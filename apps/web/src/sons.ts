import { preferencias } from './dados/preferencias.ts';

// Sons feitos na hora, sem arquivo: um toque seco de madeira, com variações.
export type Som = 'lance' | 'captura' | 'xeque' | 'fim';

let contexto: AudioContext | null = null;

function batida(ctx: AudioContext, quando: number, tom: number, forca: number) {
  const corpo = ctx.createOscillator();
  const volume = ctx.createGain();
  corpo.type = 'triangle';
  corpo.frequency.setValueAtTime(tom * 1.6, quando);
  corpo.frequency.exponentialRampToValueAtTime(tom, quando + 0.03);
  volume.gain.setValueAtTime(forca, quando);
  volume.gain.exponentialRampToValueAtTime(0.0001, quando + 0.11);
  corpo.connect(volume).connect(ctx.destination);
  corpo.start(quando);
  corpo.stop(quando + 0.12);
}

export function tocar(som: Som) {
  const { sons, vibrar } = preferencias();
  if (vibrar && som !== 'lance') navigator.vibrate?.(som === 'fim' ? [40, 60, 40] : 25);
  if (!sons) return;
  try {
    contexto ??= new AudioContext();
    if (contexto.state === 'suspended') void contexto.resume();
    const agora = contexto.currentTime;
    if (som === 'lance') batida(contexto, agora, 190, 0.35);
    if (som === 'captura') {
      batida(contexto, agora, 240, 0.4);
      batida(contexto, agora + 0.055, 150, 0.45);
    }
    if (som === 'xeque') {
      batida(contexto, agora, 190, 0.35);
      batida(contexto, agora + 0.09, 380, 0.3);
    }
    if (som === 'fim') {
      [260, 200, 130].forEach((tom, i) =>
        batida(contexto as AudioContext, agora + i * 0.14, tom, 0.4),
      );
    }
  } catch {
    // Sem áudio no aparelho, a partida segue muda.
  }
}
