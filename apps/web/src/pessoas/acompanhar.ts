import type { Sala } from '@xadrez/core';
import type { ApoioDaSala } from './controle.ts';
import { Falhou, mandar, servidor, verSala } from './servidor.ts';

export const apoioDaSala: ApoioDaSala = {
  mandar,
  async ver(id) {
    const r = await verSala(id);
    if ('convite' in r) throw new Falhou('Você não está nesta partida.');
    return r;
  },
  definitiva: (erro) => (erro instanceof Falhou && !erro.rede ? erro.message : null),
  acompanhar(id, aoMudar, aoLigar) {
    const canal = servidor
      .channel(`sala-${id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'salas', filter: `id=eq.${id}` },
        ({ new: nova }) => aoMudar((nova as { estado: Sala }).estado),
      )
      // "Assinado" pode chegar antes de o servidor ouvir o banco. Este aviso vem depois: liga de
      // novo, e ligar confere o que mudou no intervalo.
      .on('system', {}, (m: { extension: string; status: string }) => {
        if (m.extension === 'postgres_changes' && m.status === 'ok') aoLigar(true);
      })
      .subscribe((situacao) => aoLigar(situacao === 'SUBSCRIBED'));
    const caiu = () => aoLigar(false);
    const voltou = () => aoLigar(canal.state === 'joined');
    const apareceu = () => document.visibilityState === 'visible' && voltou();
    addEventListener('offline', caiu);
    addEventListener('online', voltou);
    document.addEventListener('visibilitychange', apareceu);
    return () => {
      removeEventListener('offline', caiu);
      removeEventListener('online', voltou);
      document.removeEventListener('visibilitychange', apareceu);
      void servidor.removeChannel(canal);
    };
  },
};
