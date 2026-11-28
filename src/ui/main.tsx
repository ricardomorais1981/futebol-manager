import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { criarFontePadrao } from './fontePadrao';

const raiz = document.getElementById('root');
if (!raiz) throw new Error('#root não encontrado');
createRoot(raiz).render(
  <StrictMode>
    <App fonte={criarFontePadrao()} />
  </StrictMode>,
);
