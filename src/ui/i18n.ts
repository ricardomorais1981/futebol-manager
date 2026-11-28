// Todos os textos da interface ficam aqui (pt-BR agora; en depois).
export type Idioma = 'pt' | 'en';

const textos = {
  pt: {
    tituloApp: 'Futebol Manager',
    iniciar: 'Iniciar',
    pausar: 'Pausar',
    continuar: 'Continuar',
    reiniciar: 'Reiniciar',
    velocidade: 'Velocidade',
    primeiroTempo: '1º tempo',
    segundoTempo: '2º tempo',
    intervalo: 'Intervalo',
    fimDeJogo: 'Fim de jogo',
    aguardandoMotor: 'Motor ainda não disponível: exibindo posições de exemplo.',
    motorConectado: 'Motor conectado',
    erroMotor: 'Erro no motor',
    campoAria: 'Campo de futebol com jogadores e bola',
    trocarPosse: 'Trocar posse (teste)',
    posse: 'Posse',
    energia: 'Energia',
  },
  en: {
    tituloApp: 'Football Manager',
    iniciar: 'Start',
    pausar: 'Pause',
    continuar: 'Resume',
    reiniciar: 'Restart',
    velocidade: 'Speed',
    primeiroTempo: '1st half',
    segundoTempo: '2nd half',
    intervalo: 'Half-time',
    fimDeJogo: 'Full time',
    aguardandoMotor: 'Engine not available yet: showing sample positions.',
    motorConectado: 'Engine connected',
    erroMotor: 'Engine error',
    campoAria: 'Football pitch with players and ball',
    trocarPosse: 'Switch possession (test)',
    posse: 'Possession',
    energia: 'Energy',
  },
} as const;

export type ChaveTexto = keyof (typeof textos)['pt'];

let idiomaAtual: Idioma = 'pt';
export function definirIdioma(i: Idioma): void { idiomaAtual = i; }
export function t(chave: ChaveTexto): string { return textos[idiomaAtual][chave]; }
