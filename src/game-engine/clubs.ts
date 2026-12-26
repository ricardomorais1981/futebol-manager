/**
 * Geração determinística de clubes e jogadores fictícios (Fase 2).
 *
 * PROVISÓRIO: o Documento Mestre não define como gerar jogadores. Aqui cada
 * jogador recebe um "perfil de geração" (goleiro/defensor/meio/atacante) só
 * para que o elenco seja plausível. O perfil NÃO é posição fixa e não é
 * guardado no jogador (o documento diz que o jogador não tem posição fixa).
 */
import { clampAttr, computeProfessionalism } from './attributes';
import { SECTOR_OF_POSITION, type DetailedPosition } from './positions';
import { createRng, nextFloat, nextGaussian, nextInt, pick, type Rng } from './rng';
import {
  MENTAL_KEYS,
  PHYSICAL_KEYS,
  TECHNICAL_KEYS,
  type Anthropometrics,
  type Club,
  type ClubColors,
  type DominantFoot,
  type MentalKey,
  type PhysicalKey,
  type Player,
  type PlayerAttributes,
  type TechnicalKey,
} from './types';

const FIRST_NAMES = [
  'Adriano', 'Bruno', 'Caio', 'Daniel', 'Eduardo', 'Felipe', 'Gabriel', 'Heitor', 'Igor', 'João',
  'Kauã', 'Leandro', 'Marcelo', 'Nathan', 'Otávio', 'Paulo', 'Rafael', 'Sérgio', 'Thiago', 'Vinícius',
  'Wesley', 'Yuri', 'André', 'Diego', 'Fábio', 'Gustavo', 'Henrique', 'Lucas', 'Matheus', 'Renan',
  'Rodrigo', 'Samuel', 'Tiago', 'Murilo', 'Davi', 'Enzo', 'Luan', 'Pedro', 'Ícaro', 'Danilo',
] as const;

const LAST_NAMES = [
  'Almeida', 'Barbosa', 'Cardoso', 'Duarte', 'Esteves', 'Ferraz', 'Guimarães', 'Henriques', 'Lacerda',
  'Macedo', 'Nogueira', 'Oliveira', 'Pacheco', 'Queiroz', 'Rezende', 'Siqueira', 'Teixeira', 'Valadares',
  'Xavier', 'Zanetti', 'Bittencourt', 'Coutinho', 'Damasceno', 'Fagundes', 'Gouveia', 'Junqueira',
  'Lisboa', 'Medeiros', 'Navarro', 'Prado', 'Ribeiro', 'Sampaio', 'Tavares', 'Vasconcelos', 'Brandão',
] as const;

type GenProfile = 'GK' | 'DF' | 'MF' | 'FW';

/** Atributos reforçados por perfil de geração (PROVISÓRIO, só para geração). */
const PROFILE_BOOST: Record<GenProfile, readonly (TechnicalKey | PhysicalKey | MentalKey)[]> = {
  GK: ['reactionSpeed', 'positioning', 'concentration', 'jumping', 'agility', 'launching', 'composure'],
  DF: ['tackling', 'interception', 'manMarking', 'defensiveHeading', 'strength', 'positioning', 'gameReading', 'bravery'],
  MF: ['shortPassing', 'longPassing', 'vision', 'ballControl', 'firstTouch', 'stamina', 'decisionMaking', 'teamwork', 'throughPassing'],
  FW: ['finishing', 'dribbling', 'ballCarrying', 'offensiveHeading', 'topSpeed', 'acceleration', 'composure', 'anticipation'],
};

/** Distribuição de perfis num elenco de 23: 3 GK, 8 DF, 7 MF, 5 FW. */
const SQUAD_PROFILES: GenProfile[] = [
  'GK', 'DF', 'DF', 'DF', 'DF', 'MF', 'MF', 'MF', 'MF', 'FW', 'FW',
  'GK', 'DF', 'DF', 'DF', 'MF', 'MF', 'MF', 'FW', 'FW', 'DF', 'GK', 'FW',
];

function genGroup<K extends string>(
  rng: Rng,
  keys: readonly K[],
  base: number,
  boosted: ReadonlySet<string>,
): Record<K, number> {
  const out = {} as Record<K, number>;
  for (const k of keys) {
    const boost = boosted.has(k) ? 15 : 0;
    out[k] = clampAttr(base + boost + nextGaussian(rng) * 10);
  }
  return out;
}

function genAnthropometrics(rng: Rng, profile: GenProfile): Anthropometrics {
  const heightCm = Math.round((profile === 'GK' ? 188 : profile === 'DF' ? 183 : 177) + nextGaussian(rng) * 5);
  const bodyFatPercent = Math.round((10 + nextGaussian(rng) * 2) * 10) / 10;
  const bmi = 22.5 + nextGaussian(rng) * 1.2;
  const weightKg = Math.round(bmi * (heightCm / 100) ** 2 * 10) / 10;
  // massa muscular esquelética ~ 45–50% do peso (PROVISÓRIO)
  const muscleMassKg = Math.round(weightKg * (0.47 + nextGaussian(rng) * 0.015) * 10) / 10;
  return { heightCm, weightKg, bodyFatPercent, muscleMassKg };
}

export function generatePlayer(rng: Rng, id: string, shirtNumber: number, profile: GenProfile, base: number): Player {
  const boosted = new Set<string>(PROFILE_BOOST[profile]);
  const attributes: PlayerAttributes = {
    technical: genGroup(rng, TECHNICAL_KEYS, base, boosted),
    physical: genGroup(rng, PHYSICAL_KEYS, base, boosted),
    mental: genGroup(rng, MENTAL_KEYS, base, boosted),
  };
  const name = `${pick(rng, FIRST_NAMES)} ${pick(rng, LAST_NAMES)}`;
  const age = nextInt(rng, 18, 34);
  return {
    id,
    name,
    shirtNumber,
    age,
    attributes,
    anthropometrics: genAnthropometrics(rng, profile),
    professionalism: computeProfessionalism(attributes),
  };
}

export interface ClubSpec {
  id: string;
  name: string;
  shortName: string;
  colors: ClubColors;
  /** nível médio dos atributos do elenco (1–100). */
  level: number;
}

/** Pé dominante a partir de u em [0,1): 75% destro, 24% canhoto, 1% ambidestro. */
export function dominantFootFromUnit(u: number): DominantFoot {
  return u < 0.75 ? 'right' : u < 0.99 ? 'left' : 'both';
}

export function generateClub(seed: number, spec: ClubSpec, squadSize = 23): Club {
  const rng = createRng(seed);
  const squad: Player[] = [];
  for (let i = 0; i < squadSize; i++) {
    const profile = SQUAD_PROFILES[i % SQUAD_PROFILES.length]!;
    squad.push(generatePlayer(rng, `${spec.id}-p${String(i + 1).padStart(2, '0')}`, i + 1, profile, spec.level - 8));
  }
  // Experiência por função (2.5) dos dados de demonstração: cada jogador já atuou
  // na função do seu perfil. Gerador separado para não alterar os atributos já gerados.
  const expRng = createRng(seed * 31 + 7);
  squad.forEach((pl, i) => {
    const profile = SQUAD_PROFILES[i % SQUAD_PROFILES.length]!;
    pl.roleExperience = { [profile]: Math.min(100, nextInt(expRng, 20, 60) + (pl.age - 18) * 2) };
    // Experiência por posição detalhada (resp. 4): nos dados de demonstração = a do setor (sem sorteio novo;
    // mesmo valor do fallback de positionExperienceOf, então a Adequação não muda).
    pl.positionExperience = Object.fromEntries(
      (Object.keys(SECTOR_OF_POSITION) as DetailedPosition[]).filter((d) => SECTOR_OF_POSITION[d] === profile).map((d) => [d, pl.roleExperience![profile]!]),
    );
  });
  // Pé dominante (resp. 24/12): 75% destro, 24% canhoto, 1% ambidestro; gerador separado (não altera o resto).
  const footRng = createRng(seed * 67 + 13);
  squad.forEach((pl) => {
    pl.dominantFoot = dominantFootFromUnit(nextFloat(footRng));
  });
  // Resp. 8 (30/11): goleiros ganham atributos específicos e envergadura (gerador separado:
  // não altera os atributos já gerados). Base = nível do clube; envergadura = altura + 0–8 cm. PROVISÓRIO.
  const gkRng = createRng(seed * 53 + 11);
  squad.forEach((pl, i) => {
    if (SQUAD_PROFILES[i % SQUAD_PROFILES.length] !== 'GK') return;
    const base = spec.level - 8;
    const v = () => Math.max(1, Math.min(100, Math.round(base + nextGaussian(gkRng) * 10)));
    pl.goalkeeping = { reflexes: v(), elasticity: v(), gkPositioning: v(), oneOnOnes: v(), aerialReach: v(), handling: v(), distribution: v(), footwork: v() };
    pl.wingspanCm = pl.anthropometrics.heightCm + nextInt(gkRng, 0, 8);
  });
  return { id: spec.id, name: spec.name, shortName: spec.shortName, colors: spec.colors, squad };
}

/** Dois clubes fictícios de demonstração, sempre iguais para a mesma semente. */
export function createDemoClubs(seed = 2026): [Club, Club] {
  return [
    generateClub(seed, {
      id: 'c1', name: 'Esporte Clube Serra Azul', shortName: 'SAZ',
      colors: { primary: '#1d4ed8', secondary: '#ffffff' }, level: 60,
    }),
    generateClub(seed + 1, {
      id: 'c2', name: 'Atlético Vale Verde', shortName: 'AVV',
      colors: { primary: '#15803d', secondary: '#facc15' }, level: 60,
    }),
  ];
}
