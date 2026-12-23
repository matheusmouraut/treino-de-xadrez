import type { Classe } from '@xadrez/core';
import { CLASSES } from './classes.ts';

/** O símbolo da classe sobre a cor dela. */
export function Selo({ classe, comNome = false }: { classe: Classe; comNome?: boolean }) {
  const { sinal, nome } = CLASSES[classe];
  return (
    <span className="selo" data-classe={classe}>
      {classe === 'teoria' ? (
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 4.2C6.4 3 4.4 2.8 2 3v9c2.400-.2 4.400.1 6 1.200 1.600-1.100 3.600-1.400 6-1.200V3c-2.400-.2-4.400 0-6 1.200Zm0 0V13" />
        </svg>
      ) : (
        <span aria-hidden="true">{sinal}</span>
      )}
      {comNome && <span className="oculto">{nome}</span>}
    </span>
  );
}

/** "Cf3, melhor lance", na cor da classe. */
export function NomeDaClasse({ classe, san }: { classe: Classe; san: string }) {
  return (
    <span className="classe" data-classe={classe}>
      {san}, {CLASSES[classe].nome.toLowerCase()}
    </span>
  );
}
