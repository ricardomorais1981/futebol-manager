import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { criarFontePadrao } from './fontePadrao';
import { definirImagensSprites } from './sprites';
import atlasAmarelo from './sprites/atlas-jogador-amarelo.png';
import atlasBranco from './sprites/atlas-jogador-branco.png';

definirImagensSprites({ amarelo: atlasAmarelo, branco: atlasBranco });

const raiz = document.getElementById('root');
if (!raiz) throw new Error('#root não encontrado');
createRoot(raiz).render(
  <StrictMode>
    <App fonte={criarFontePadrao()} />
  </StrictMode>,
);
