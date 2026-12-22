import type { Personagem } from '@xadrez/content';
import { Azulejo } from '@xadrez/ui';

const fotos = import.meta.glob<string>('../../../../packages/content/retratos/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
export const fotoDe = (id: string) => fotos[`../../../../packages/content/retratos/${id}.webp`];

/** Foto do mestre, ou o azulejo dos personagens inventados. O nome sempre vem ao lado. */
export function Retrato({ de }: { de: Pick<Personagem, 'retrato' | 'azulejo'> }) {
  return (
    <span className="retrato">
      {de.retrato ? (
        <img src={fotoDe(de.retrato)} alt="" width="256" height="256" />
      ) : (
        <Azulejo tipo={de.azulejo} colunas={2} linhas={2} />
      )}
    </span>
  );
}
