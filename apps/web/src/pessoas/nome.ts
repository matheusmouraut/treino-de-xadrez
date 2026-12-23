const CHAVE = 'xadrez-nome';
export const TAMANHO_DO_NOME = 24;
/** Como a pessoa quer aparecer para quem joga com ela. Fica no aparelho. */
export const lerNome = () => localStorage.getItem(CHAVE) ?? '';
export const guardarNome = (nome: string) => localStorage.setItem(CHAVE, nome.trim());
