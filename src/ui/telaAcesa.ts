// Wake Lock: não deixa a tela do celular apagar enquanto a partida está rodando.
// Sem suporte ou com o pedido negado (ex.: economia de bateria), o jogo segue normalmente, sem aviso.
import { useEffect } from 'react';

export function useTelaAcesa(ativa: boolean): void {
  useEffect(() => {
    if (!ativa || !('wakeLock' in navigator)) return;
    let trava: WakeLockSentinel | null = null;
    let pedindo = false;
    let encerrado = false;
    const pedir = async () => {
      // com a página escondida o pedido é recusado; volta a tentar no visibilitychange
      if (pedindo || document.visibilityState !== 'visible' || (trava && !trava.released)) return;
      pedindo = true;
      try {
        const nova = await navigator.wakeLock.request('screen');
        if (encerrado) await nova.release(); // pausou enquanto o pedido estava no ar
        else trava = nova;
      } catch { /* degradação silenciosa */ }
      pedindo = false;
    };
    // o sistema solta a trava sozinho ao trocar de app/aba: pede de novo na volta
    const aoMudarVisibilidade = () => { void pedir(); };
    document.addEventListener('visibilitychange', aoMudarVisibilidade);
    void pedir();
    return () => {
      encerrado = true;
      document.removeEventListener('visibilitychange', aoMudarVisibilidade);
      trava?.release().catch(() => {});
    };
  }, [ativa]);
}
