import '@xadrez/ui/estilo.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { receberVolta } from './lichess/acesso.ts';
import './app.css';
import './instalar.ts';
import './tabuleiro/tabuleiro.css';

const raiz = document.getElementById('raiz');
if (!raiz) throw new Error('Elemento #raiz não encontrado');

receberVolta();
createRoot(raiz).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
