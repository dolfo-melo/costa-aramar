import {
  CITIES,
  RACE_EVENTS,
  computeRoadRoute,
  enrichCheckpointsWithCurves,
  getSurfaceAt,
  snapToRoadNode,
  type CityZone,
  type RaceEvent,
  type Vec2,
} from './worldLayout';
import type {
  BodyKitStyle,
  DecalStyle,
  RimStyle,
  SpoilerStyle,
  VehicleConfig,
  VehicleSpec,
} from './vehiclesData';
import { createDefaultConfig, getVehicleById } from './vehiclesData';
import type { RacerProgress } from './engine';

export type ChampionshipLength = 3 | 5 | 10;

export const CHAMPIONSHIP_LENGTHS: ChampionshipLength[] = [3, 5, 10];

export const CHAMPIONSHIP_POINTS = [10, 6, 4, 2] as const;

export interface RivalTemplate {
  id: string;
  name: string;
  vehicleId: string;
  paintColor: string;
}

export interface CityRacer {
  id: string;
  name: string;
  nickname: string;
  cityId: CityZone['id'];
  cityName: string;
  accentColor: string;
  difficulty: 'Fácil' | 'Médio' | 'Difícil';
  specialty: string;
  championshipName: string;
  quote: string;
  vehicleId: string;
  paintColor: string;
  bodyKit: BodyKitStyle;
  rimStyle: RimStyle;
  rimColor: string;
  spoiler: SpoilerStyle;
  decal: DecalStyle;
  decalColor: string;
  neonColor: string;
  spawnPos: { x: number; z: number };
  spawnHeading: number;
  patrolWaypoints: Array<{ x: number; z: number }>;
  bonusBase: number;
  /** Fixed number of unique regional races for this racer (3, 5, or 10) */
  championshipLength: ChampionshipLength;
  crew: [RivalTemplate, RivalTemplate];
  /** Ordered list of unique regional RaceEvent IDs exclusive to this racer */
  eventIds: string[];
}

export interface ChampionshipStanding {
  id: string;
  name: string;
  vehicleName: string;
  color: string;
  isPlayer: boolean;
  isBoss: boolean;
  points: number;
  wins: number;
  podiums: number;
  totalTimeSec: number;
  lastPointsDelta: number;
}

export interface ChampionshipRoundResult {
  round: number;
  eventId: string;
  eventName: string;
  playerPos: number;
  pointsEarned: number;
}

export interface ChampionshipState {
  racerId: string;
  racerName: string;
  racerNickname: string;
  cityId: CityZone['id'];
  cityName: string;
  championshipName: string;
  accentColor: string;
  difficulty: 'Fácil' | 'Médio' | 'Difícil';
  length: ChampionshipLength;
  eventIds: string[];
  currentRound: number;
  bonusReward: number;
  bonusClaimed: boolean;
  completed: boolean;
  standings: ChampionshipStanding[];
  roundHistory: ChampionshipRoundResult[];
}

export const CITY_RACERS: CityRacer[] = [
  // ==================== ARAMAR (3 Corredores) ====================
  {
    id: 'aramar-brisa',
    name: 'Rafael Costa',
    nickname: 'Brisa',
    cityId: 'aramar',
    cityName: 'Aramar',
    accentColor: '#f59e0b',
    difficulty: 'Fácil',
    specialty: 'Circuitos de Rua',
    championshipName: 'Copa Orla de Aramar',
    quote: 'Se aguenta o ritmo das avenidas da Orla, vamos fechar um campeonato.',
    vehicleId: 'guara-nexus',
    paintColor: '#f59e0b',
    bodyKit: 'street',
    rimStyle: 'spoke5',
    rimColor: '#e2e8f0',
    spoiler: 'lip',
    decal: 'stripe',
    decalColor: '#0f172a',
    neonColor: '#f59e0b',
    spawnPos: { x: 300, z: 355 },
    spawnHeading: Math.PI * 0.5,
    patrolWaypoints: [
      { x: 300, z: 355 },
      { x: 620, z: 355 },
      { x: 620, z: 555 },
      { x: 300, z: 555 },
    ],
    bonusBase: 9000,
    championshipLength: 3,
    crew: [
      { id: 'crew-lucas', name: 'Lucas "Seta"', vehicleId: 'fiamma-polia', paintColor: '#38bdf8' },
      { id: 'crew-bruno', name: 'Bruno "Molas"', vehicleId: 'norland-flor', paintColor: '#10b981' },
    ],
    eventIds: [],
  },
  {
    id: 'aramar-turbinha',
    name: 'Camila Lima',
    nickname: 'Turbinha',
    cityId: 'aramar',
    cityName: 'Aramar',
    accentColor: '#38bdf8',
    difficulty: 'Médio',
    specialty: 'Arrancada & Velocidade',
    championshipName: 'Série Pista do Aeroporto',
    quote: 'Reta limpa, pé cravado e zero desculpa. Escolhe quantas corridas.',
    vehicleId: 'fiamma-furia',
    paintColor: '#0ea5e9',
    bodyKit: 'wide',
    rimStyle: 'turbo',
    rimColor: '#f8fafc',
    spoiler: 'gt',
    decal: 'side',
    decalColor: '#f8fafc',
    neonColor: '#38bdf8',
    spawnPos: { x: -20, z: 655 },
    spawnHeading: Math.PI,
    patrolWaypoints: [
      { x: -20, z: 655 },
      { x: -120, z: 455 },
      { x: 190, z: 455 },
      { x: 190, z: 655 },
    ],
    bonusBase: 14000,
    championshipLength: 5,
    crew: [
      { id: 'crew-diego', name: 'Diego "Nitro"', vehicleId: 'guara-astrikos', paintColor: '#f43f5e' },
      { id: 'crew-carol', name: 'Carol "Pressão"', vehicleId: 'fiamma-dardo', paintColor: '#eab308' },
    ],
    eventIds: [],
  },
  {
    id: 'aramar-chefe',
    name: 'Marcos Andrade',
    nickname: 'Chefe',
    cityId: 'aramar',
    cityName: 'Aramar',
    accentColor: '#f97316',
    difficulty: 'Difícil',
    specialty: 'Grande Prêmio',
    championshipName: 'Taça Costa de Aramar',
    quote: 'Aqui não tem moleza: é campeonato de verdade contra o topo da cidade.',
    vehicleId: 'austrino-lobia',
    paintColor: '#ea580c',
    bodyKit: 'wide',
    rimStyle: 'mesh',
    rimColor: '#fbbf24',
    spoiler: 'wing',
    decal: 'number',
    decalColor: '#0f172a',
    neonColor: '#f97316',
    spawnPos: { x: 410, z: 455 },
    spawnHeading: 0,
    patrolWaypoints: [
      { x: 410, z: 455 },
      { x: 410, z: 250 },
      { x: 80, z: 250 },
      { x: 80, z: 455 },
    ],
    bonusBase: 24000,
    championshipLength: 10,
    crew: [
      { id: 'crew-henrique', name: 'Henrique "Apex"', vehicleId: 'guara-vektor-rs', paintColor: '#1e293b' },
      { id: 'crew-renata', name: 'Renata "Sombra"', vehicleId: 'volker-sprint-gte', paintColor: '#e2e8f0' },
    ],
    eventIds: [],
  },

  // ==================== SÃO JERÔNIMO (3 Corredores) ====================
  {
    id: 'sj-curva',
    name: 'Eduarda Mendes',
    nickname: 'Curva',
    cityId: 'sao-jeronimo',
    cityName: 'São Jerônimo',
    accentColor: '#84cc16',
    difficulty: 'Fácil',
    specialty: 'Ladeiras Coloniais',
    championshipName: 'Torneio das Ladeiras',
    quote: 'Paralelepípedo engana novato. Bora ver se você freia na hora certa.',
    vehicleId: 'bellier-elan',
    paintColor: '#65a30d',
    bodyKit: 'street',
    rimStyle: 'spoke5',
    rimColor: '#f8fafc',
    spoiler: 'lip',
    decal: 'side',
    decalColor: '#fef08a',
    neonColor: '#84cc16',
    spawnPos: { x: -700, z: 55 },
    spawnHeading: Math.PI * 0.5,
    patrolWaypoints: [
      { x: -700, z: 55 },
      { x: -470, z: 55 },
      { x: -470, z: -145 },
      { x: -700, z: -145 },
    ],
    bonusBase: 9500,
    championshipLength: 3,
    crew: [
      { id: 'crew-pedro', name: 'Pedro "Breque"', vehicleId: 'bellier-67', paintColor: '#f8fafc' },
      { id: 'crew-bia', name: 'Bia "Sino"', vehicleId: 'rivelle-lino', paintColor: '#06b6d4' },
    ],
    eventIds: [],
  },
  {
    id: 'sj-cascalho',
    name: 'Tiago Rocha',
    nickname: 'Cascalho',
    cityId: 'sao-jeronimo',
    cityName: 'São Jerônimo',
    accentColor: '#fb923c',
    difficulty: 'Médio',
    specialty: 'Rallye & Terra',
    championshipName: 'Copa Terra da Serra',
    quote: 'Pneu sujo, poeira alta e curva cega. É assim que se corre na Serra.',
    vehicleId: 'volker-crisolina',
    paintColor: '#c2410c',
    bodyKit: 'street',
    rimStyle: 'turbo',
    rimColor: '#e2e8f0',
    spoiler: 'lip',
    decal: 'number',
    decalColor: '#fef9c3',
    neonColor: '#fb923c',
    spawnPos: { x: -1060, z: -145 },
    spawnHeading: 0,
    patrolWaypoints: [
      { x: -1060, z: -145 },
      { x: -1180, z: 155 },
      { x: -820, z: 155 },
      { x: -820, z: -145 },
    ],
    bonusBase: 14500,
    championshipLength: 5,
    crew: [
      { id: 'crew-chico', name: 'Chico "Barro"', vehicleId: 'volker-foot', paintColor: '#facc15' },
      { id: 'crew-gabi', name: 'Gabi "Poça"', vehicleId: 'norland-convoy', paintColor: '#16a34a' },
    ],
    eventIds: [],
  },
  {
    id: 'sj-coronel',
    name: 'Roberto Souza',
    nickname: 'Coronel',
    cityId: 'sao-jeronimo',
    cityName: 'São Jerônimo',
    accentColor: '#eab308',
    difficulty: 'Difícil',
    specialty: 'Clássicos da Serra',
    championshipName: 'Desafio Rei da Serra',
    quote: 'São Jerônimo é meu quintal desde 95. Encara meu campeonato completo?',
    vehicleId: 'austrino-cuguar',
    paintColor: '#ca8a04',
    bodyKit: 'wide',
    rimStyle: 'mesh',
    rimColor: '#1e293b',
    spoiler: 'gt',
    decal: 'stripe',
    decalColor: '#0f172a',
    neonColor: '#eab308',
    spawnPos: { x: -585, z: -145 },
    spawnHeading: Math.PI,
    patrolWaypoints: [
      { x: -585, z: -145 },
      { x: -585, z: 155 },
      { x: -940, z: 155 },
      { x: -940, z: -245 },
    ],
    bonusBase: 22500,
    championshipLength: 10,
    crew: [
      { id: 'crew-tavares', name: 'Tavares "Ronco"', vehicleId: 'austrino-boreal-s', paintColor: '#b91c1c' },
      { id: 'crew-celso', name: 'Celso "Opaleiro"', vehicleId: 'guara-imperador', paintColor: '#334155' },
    ],
    eventIds: [],
  },

  // ==================== IMACULADA DAS PEDRAS (3 Corredores) ====================
  {
    id: 'imaculada-pistao',
    name: 'Leonardo Alves',
    nickname: 'Pistão',
    cityId: 'imaculada',
    cityName: 'Imaculada das Pedras',
    accentColor: '#a855f7',
    difficulty: 'Fácil',
    specialty: 'Circuito Industrial',
    championshipName: 'Liga dos Galpões',
    quote: 'Entre as fábricas de Imaculada, só vence quem troca marcha limpo.',
    vehicleId: 'norland-convoy',
    paintColor: '#9333ea',
    bodyKit: 'street',
    rimStyle: 'spoke5',
    rimColor: '#e2e8f0',
    spoiler: 'lip',
    decal: 'side',
    decalColor: '#f8fafc',
    neonColor: '#a855f7',
    spawnPos: { x: -350, z: -600 },
    spawnHeading: Math.PI * 0.5,
    patrolWaypoints: [
      { x: -350, z: -600 },
      { x: -90, z: -600 },
      { x: -90, z: -390 },
      { x: -350, z: -390 },
    ],
    bonusBase: 10000,
    championshipLength: 3,
    crew: [
      { id: 'crew-igor', name: 'Igor "Graxa"', vehicleId: 'fiamma-sereno', paintColor: '#94a3b8' },
      { id: 'crew-nando', name: 'Nando "Biela"', vehicleId: 'volker-vertice', paintColor: '#2563eb' },
    ],
    eventIds: [],
  },
  {
    id: 'imaculada-turbo',
    name: 'Patrícia Nogueira',
    nickname: 'Turbo',
    cityId: 'imaculada',
    cityName: 'Imaculada das Pedras',
    accentColor: '#06b6d4',
    difficulty: 'Médio',
    specialty: 'Sprints & Rodovia',
    championshipName: 'Série Expresso Industrial',
    quote: 'Do galpão à rodovia em segundos. Tenta acompanhar o assovio da turbina.',
    vehicleId: 'volker-sprint-gte',
    paintColor: '#0891b2',
    bodyKit: 'wide',
    rimStyle: 'turbo',
    rimColor: '#f8fafc',
    spoiler: 'gt',
    decal: 'stripe',
    decalColor: '#f8fafc',
    neonColor: '#06b6d4',
    spawnPos: { x: -90, z: -485 },
    spawnHeading: 0,
    patrolWaypoints: [
      { x: -90, z: -485 },
      { x: 40, z: -485 },
      { x: 40, z: -830 },
      { x: -220, z: -830 },
    ],
    bonusBase: 15000,
    championshipLength: 5,
    crew: [
      { id: 'crew-rafaela', name: 'Rafaela "Escape"', vehicleId: 'fiamma-granvia', paintColor: '#3b82f6' },
      { id: 'crew-wesley', name: 'Wesley "Corte"', vehicleId: 'norland-axis', paintColor: '#1e293b' },
    ],
    eventIds: [],
  },
  {
    id: 'imaculada-v8',
    name: 'Gilberto Ferreira',
    nickname: 'V8',
    cityId: 'imaculada',
    cityName: 'Imaculada das Pedras',
    accentColor: '#ef4444',
    difficulty: 'Difícil',
    specialty: 'Alta Rotação',
    championshipName: 'Copa do Aço',
    quote: 'No Distrito Norte o asfalto é pesado e os rivais não aliviam.',
    vehicleId: 'guara-tempest',
    paintColor: '#dc2626',
    bodyKit: 'wide',
    rimStyle: 'mesh',
    rimColor: '#f8fafc',
    spoiler: 'wing',
    decal: 'number',
    decalColor: '#ffffff',
    neonColor: '#ef4444',
    spawnPos: { x: -610, z: -715 },
    spawnHeading: -Math.PI * 0.5,
    patrolWaypoints: [
      { x: -610, z: -715 },
      { x: -740, z: -390 },
      { x: -480, z: -390 },
      { x: -480, z: -830 },
    ],
    bonusBase: 23500,
    championshipLength: 10,
    crew: [
      { id: 'crew-paulo', name: 'Paulo "Torque"', vehicleId: 'guara-supremo', paintColor: '#0f172a' },
      { id: 'crew-sergio', name: 'Sérgio "Forja"', vehicleId: 'fiamma-furia', paintColor: '#eab308' },
    ],
    eventIds: [],
  },

  // ==================== BARRA DOS MANGUES (3 Corredores) ====================
  {
    id: 'barra-mare',
    name: 'Marina Vieira',
    nickname: 'Maré',
    cityId: 'barra-mangues',
    cityName: 'Barra dos Mangues',
    accentColor: '#14b8a6',
    difficulty: 'Fácil',
    specialty: 'Orla & Brisa',
    championshipName: 'Circuito Praia do Sol',
    quote: 'Curvas abertas perto da marina. Vem disputar um campeonato no litoral.',
    vehicleId: 'rivelle-lino',
    paintColor: '#0d9488',
    bodyKit: 'street',
    rimStyle: 'spoke5',
    rimColor: '#ffffff',
    spoiler: 'lip',
    decal: 'side',
    decalColor: '#fef9c3',
    neonColor: '#14b8a6',
    spawnPos: { x: 945, z: -605 },
    spawnHeading: Math.PI * 0.5,
    patrolWaypoints: [
      { x: 945, z: -605 },
      { x: 1275, z: -605 },
      { x: 1275, z: -395 },
      { x: 945, z: -395 },
    ],
    bonusBase: 9500,
    championshipLength: 3,
    crew: [
      { id: 'crew-lara', name: 'Lara "Brisa"', vehicleId: 'fiamma-vitta', paintColor: '#f97316' },
      { id: 'crew-vini', name: 'Vini "Siri"', vehicleId: 'guara-brisa', paintColor: '#38bdf8' },
    ],
    eventIds: [],
  },
  {
    id: 'barra-mangue',
    name: 'João Barros',
    nickname: 'Mangue',
    cityId: 'barra-mangues',
    cityName: 'Barra dos Mangues',
    accentColor: '#10b981',
    difficulty: 'Médio',
    specialty: 'Trilhas & Pontes',
    championshipName: 'Desafio do Manguezal',
    quote: 'Misturo areia, ponte e asfalto liso. Quero ver consistência até o fim.',
    vehicleId: 'fiamma-dardo',
    paintColor: '#059669',
    bodyKit: 'street',
    rimStyle: 'turbo',
    rimColor: '#e2e8f0',
    spoiler: 'gt',
    decal: 'stripe',
    decalColor: '#fef08a',
    neonColor: '#10b981',
    spawnPos: { x: 715, z: -395 },
    spawnHeading: 0,
    patrolWaypoints: [
      { x: 715, z: -395 },
      { x: 600, z: -710 },
      { x: 945, z: -710 },
      { x: 830, z: -305 },
    ],
    bonusBase: 14500,
    championshipLength: 5,
    crew: [
      { id: 'crew-kauan', name: 'Kauan "Delta"', vehicleId: 'volker-monarca', paintColor: '#64748b' },
      { id: 'crew-aline', name: 'Aline "Maré"', vehicleId: 'bellier-elan', paintColor: '#ec4899' },
    ],
    eventIds: [],
  },
  {
    id: 'barra-tubarao',
    name: 'Vitor Pires',
    nickname: 'Tubarão',
    cityId: 'barra-mangues',
    cityName: 'Barra dos Mangues',
    accentColor: '#3b82f6',
    difficulty: 'Difícil',
    specialty: 'Litoral Completo',
    championshipName: 'Gran Turismo Litoral',
    quote: 'Campeonato longo é onde se separa curioso de campeão. Aceita?',
    vehicleId: 'guara-vektor-rs',
    paintColor: '#1d4ed8',
    bodyKit: 'wide',
    rimStyle: 'mesh',
    rimColor: '#f8fafc',
    spoiler: 'wing',
    decal: 'stripe',
    decalColor: '#38bdf8',
    neonColor: '#3b82f6',
    spawnPos: { x: 1175, z: -395 },
    spawnHeading: -Math.PI * 0.5,
    patrolWaypoints: [
      { x: 1175, z: -395 },
      { x: 1275, z: -710 },
      { x: 830, z: -710 },
      { x: 830, z: -395 },
    ],
    bonusBase: 24000,
    championshipLength: 10,
    crew: [
      { id: 'crew-andre', name: 'André "Farol"', vehicleId: 'austrino-lobia', paintColor: '#facc15' },
      { id: 'crew-felipe', name: 'Felipe "Cabo"', vehicleId: 'guara-tempest', paintColor: '#dc2626' },
    ],
    eventIds: [],
  },
];

// Verified ordered road rectangles (strictly CW loops with ZERO backtracking U-turns)
const CITY_RECT_LOOPS: Record<CityZone['id'], Vec2[][]> = {
  aramar: [
    [{ x: -120, z: 250 }, { x: 190, z: 250 }, { x: 190, z: 455 }, { x: -120, z: 455 }],
    [{ x: 190, z: 250 }, { x: 620, z: 250 }, { x: 620, z: 455 }, { x: 190, z: 455 }],
    [{ x: -120, z: 455 }, { x: 190, z: 455 }, { x: 190, z: 655 }, { x: -120, z: 655 }],
    [{ x: 190, z: 455 }, { x: 520, z: 455 }, { x: 520, z: 655 }, { x: 190, z: 655 }],
    [{ x: -20, z: 250 }, { x: 410, z: 250 }, { x: 410, z: 555 }, { x: -20, z: 555 }],
    [{ x: 80, z: 355 }, { x: 520, z: 355 }, { x: 520, z: 655 }, { x: 80, z: 655 }],
    [{ x: -120, z: 250 }, { x: 620, z: 250 }, { x: 620, z: 555 }, { x: 520, z: 555 }, { x: 520, z: 655 }, { x: -120, z: 655 }],
    [{ x: 80, z: 250 }, { x: 410, z: 250 }, { x: 410, z: 655 }, { x: 80, z: 655 }],
    [{ x: -120, z: 355 }, { x: 300, z: 355 }, { x: 300, z: 655 }, { x: -120, z: 655 }],
    [{ x: -20, z: 355 }, { x: 620, z: 355 }, { x: 620, z: 455 }, { x: 520, z: 455 }, { x: 520, z: 555 }, { x: -20, z: 555 }],
  ],
  'sao-jeronimo': [
    [{ x: -1180, z: -245 }, { x: -820, z: -245 }, { x: -820, z: -45 }, { x: -1180, z: -45 }],
    [{ x: -820, z: -245 }, { x: -470, z: -245 }, { x: -470, z: -45 }, { x: -820, z: -45 }],
    [{ x: -1180, z: -45 }, { x: -820, z: -45 }, { x: -820, z: 155 }, { x: -1180, z: 155 }],
    [{ x: -820, z: -45 }, { x: -470, z: -45 }, { x: -470, z: 155 }, { x: -820, z: 155 }],
    [{ x: -1060, z: -245 }, { x: -585, z: -245 }, { x: -585, z: 55 }, { x: -1060, z: 55 }],
    [{ x: -1060, z: -145 }, { x: -585, z: -145 }, { x: -585, z: 155 }, { x: -1060, z: 155 }],
    [{ x: -1180, z: -245 }, { x: -470, z: -245 }, { x: -470, z: 155 }, { x: -1180, z: 155 }],
    [{ x: -940, z: -245 }, { x: -470, z: -245 }, { x: -470, z: 55 }, { x: -940, z: 55 }],
    [{ x: -1180, z: -145 }, { x: -700, z: -145 }, { x: -700, z: 155 }, { x: -1180, z: 155 }],
    [{ x: -940, z: -145 }, { x: -470, z: -145 }, { x: -470, z: 155 }, { x: -940, z: 155 }],
  ],
  imaculada: [
    [{ x: -740, z: -830 }, { x: -350, z: -830 }, { x: -350, z: -600 }, { x: -740, z: -600 }],
    [{ x: -350, z: -830 }, { x: 40, z: -830 }, { x: 40, z: -600 }, { x: -350, z: -600 }],
    [{ x: -740, z: -600 }, { x: -350, z: -600 }, { x: -350, z: -390 }, { x: -740, z: -390 }],
    [{ x: -350, z: -600 }, { x: 40, z: -600 }, { x: 40, z: -390 }, { x: -350, z: -390 }],
    [{ x: -610, z: -830 }, { x: -90, z: -830 }, { x: -90, z: -485 }, { x: -610, z: -485 }],
    [{ x: -610, z: -715 }, { x: -90, z: -715 }, { x: -90, z: -390 }, { x: -610, z: -390 }],
    [{ x: -740, z: -830 }, { x: 40, z: -830 }, { x: 40, z: -390 }, { x: -740, z: -390 }],
    [{ x: -480, z: -830 }, { x: 40, z: -830 }, { x: 40, z: -485 }, { x: -480, z: -485 }],
    [{ x: -740, z: -715 }, { x: -220, z: -715 }, { x: -220, z: -390 }, { x: -740, z: -390 }],
    [{ x: -480, z: -715 }, { x: 40, z: -715 }, { x: 40, z: -390 }, { x: -480, z: -390 }],
  ],
  'barra-mangues': [
    [{ x: 715, z: -710 }, { x: 945, z: -710 }, { x: 945, z: -500 }, { x: 715, z: -500 }],
    [{ x: 830, z: -710 }, { x: 945, z: -710 }, { x: 945, z: -395 }, { x: 830, z: -395 }],
    [{ x: 945, z: -605 }, { x: 1275, z: -605 }, { x: 1275, z: -395 }, { x: 945, z: -395 }],
    [{ x: 830, z: -605 }, { x: 1175, z: -605 }, { x: 1175, z: -395 }, { x: 830, z: -395 }],
    [{ x: 715, z: -710 }, { x: 945, z: -710 }, { x: 1275, z: -605 }, { x: 1275, z: -500 }, { x: 715, z: -500 }],
    [{ x: 945, z: -605 }, { x: 1275, z: -605 }, { x: 1275, z: -305 }, { x: 945, z: -305 }],
    [{ x: 830, z: -710 }, { x: 945, z: -710 }, { x: 1275, z: -605 }, { x: 1275, z: -395 }, { x: 830, z: -395 }],
    [{ x: 600, z: -710 }, { x: 830, z: -710 }, { x: 830, z: -605 }, { x: 600, z: -605 }],
    [{ x: 830, z: -500 }, { x: 1175, z: -500 }, { x: 1175, z: -395 }, { x: 830, z: -395 }],
    [{ x: 1060, z: -605 }, { x: 1275, z: -605 }, { x: 1275, z: -305 }, { x: 1060, z: -305 }],
  ],
};

// Monotonic point-to-point corridors (strictly forward L / Z / diagonal paths with ZERO U-turns)
const CITY_SPRINTS: Record<CityZone['id'], Vec2[][]> = {
  aramar: [
    [{ x: -120, z: 250 }, { x: 190, z: 250 }, { x: 190, z: 455 }, { x: 520, z: 455 }, { x: 520, z: 655 }],
    [{ x: 620, z: 250 }, { x: 410, z: 250 }, { x: 410, z: 455 }, { x: 80, z: 455 }, { x: -120, z: 655 }],
    [{ x: -120, z: 655 }, { x: 190, z: 655 }, { x: 190, z: 355 }, { x: 620, z: 355 }],
    [{ x: 520, z: 655 }, { x: 300, z: 655 }, { x: 300, z: 355 }, { x: -120, z: 355 }, { x: -120, z: 250 }],
  ],
  'sao-jeronimo': [
    [{ x: -1180, z: -245 }, { x: -820, z: -245 }, { x: -820, z: -45 }, { x: -470, z: -45 }, { x: -470, z: 155 }],
    [{ x: -470, z: -245 }, { x: -700, z: -245 }, { x: -700, z: 55 }, { x: -1180, z: 55 }, { x: -1180, z: 155 }],
    [{ x: -1180, z: 155 }, { x: -940, z: 155 }, { x: -940, z: -145 }, { x: -470, z: -145 }],
    [{ x: -470, z: 155 }, { x: -820, z: 155 }, { x: -820, z: -45 }, { x: -1180, z: -45 }, { x: -1180, z: -245 }],
  ],
  imaculada: [
    [{ x: -740, z: -830 }, { x: -350, z: -830 }, { x: -350, z: -600 }, { x: 40, z: -600 }, { x: 40, z: -390 }],
    [{ x: 40, z: -830 }, { x: -220, z: -830 }, { x: -220, z: -485 }, { x: -740, z: -485 }, { x: -740, z: -390 }],
    [{ x: -740, z: -390 }, { x: -480, z: -390 }, { x: -480, z: -715 }, { x: 40, z: -715 }],
    [{ x: 40, z: -390 }, { x: -90, z: -390 }, { x: -90, z: -600 }, { x: -740, z: -600 }, { x: -740, z: -830 }],
  ],
  'barra-mangues': [
    [{ x: 600, z: -710 }, { x: 945, z: -710 }, { x: 1275, z: -605 }, { x: 1275, z: -395 }, { x: 830, z: -395 }],
    [{ x: 1275, z: -305 }, { x: 1060, z: -305 }, { x: 1060, z: -605 }, { x: 600, z: -605 }, { x: 600, z: -710 }],
    [{ x: 715, z: -500 }, { x: 830, z: -500 }, { x: 830, z: -605 }, { x: 1275, z: -605 }, { x: 1275, z: -305 }],
    [{ x: 945, z: -710 }, { x: 715, z: -710 }, { x: 715, z: -500 }, { x: 1275, z: -500 }, { x: 1275, z: -305 }],
  ],
};

const CITY_STAGE_THEMES: Record<CityZone['id'], string[]> = {
  aramar: [
    'Volta da Orla',
    'Sprint do Porto',
    'Circuito do Centro',
    'Anel da Avenida',
    'Duelo das Docas',
    'Curvas do Bulevar',
    'Expressa do Aeroporto',
    'Reta do Calçadão',
    'Noite de Aramar',
    'Grande Final da Orla',
  ],
  'sao-jeronimo': [
    'Ladeira da Matriz',
    'Volta dos Sobrados',
    'Sprint Colonial',
    'Curvas da Encosta',
    'Subida da Serra',
    'Trecho do Casario',
    'Trilha do Mirante',
    'Descida da Pedra',
    'Noite Serrana',
    'Grande Final da Serra',
  ],
  imaculada: [
    'Anel dos Galpões',
    'Sprint da Usina',
    'Circuito da Logística',
    'Volta do Pátio',
    'Duelo do Aço',
    'Reta das Fábricas',
    'Curvas do Viaduto',
    'Expresso Industrial',
    'Noite de Imaculada',
    'Grande Final do Distrito',
  ],
  'barra-mangues': [
    'Volta da Marina',
    'Sprint da Praia',
    'Circuito do Mangue',
    'Anel dos Canais',
    'Duelo do Farol',
    'Curvas da Restinga',
    'Reta do Píer',
    'Trecho do Delta',
    'Noite no Litoral',
    'Grande Final da Barra',
  ],
};

function buildUniqueEventsForRacer(racer: CityRacer, racerIdx: number): RaceEvent[] {
  const loops = CITY_RECT_LOOPS[racer.cityId];
  const sprints = CITY_SPRINTS[racer.cityId];
  const themes = CITY_STAGE_THEMES[racer.cityId];
  const total = racer.championshipLength;
  const cityObj = CITIES.find((c) => c.id === racer.cityId);
  const cityLabel = cityObj?.name ?? racer.cityName;
  const isRallySpecialist = racer.id === 'sj-cascalho' || racer.id === 'barra-mangue';
  const baseReward =
    racer.difficulty === 'Difícil' ? 6800 : racer.difficulty === 'Médio' ? 5200 : 3800;

  const events: RaceEvent[] = [];
  for (let round = 0; round < total; round++) {
    // 2/3 smooth closed city-block loops, 1/3 monotonic point-to-point corridors (ZERO backtracking!)
    const closed = round % 3 !== 1;
    let rawCps: Vec2[];

    if (closed) {
      const baseLoop = loops[(racerIdx * 3 + round) % loops.length];
      const reverse = (racerIdx + round) % 2 === 1;
      const oriented = reverse ? [...baseLoop].reverse() : [...baseLoop];
      const rot = (racerIdx + round) % oriented.length;
      rawCps = oriented
        .slice(rot)
        .concat(oriented.slice(0, rot))
        .map((p) => snapToRoadNode(p.x, p.z));
    } else {
      const baseSprint = sprints[(racerIdx + round) % sprints.length];
      const reverse = (racerIdx + Math.floor(round / 2)) % 2 === 1;
      rawCps = (reverse ? [...baseSprint].reverse() : [...baseSprint]).map((p) => snapToRoadNode(p.x, p.z));
    }

    // Deduplicate any coincident snapped vertices
    const dedupCps: Vec2[] = [];
    for (const p of rawCps) {
      const last = dedupCps[dedupCps.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.z - last.z) >= 24) {
        dedupCps.push(p);
      }
    }
    if (closed && dedupCps.length > 2) {
      const first = dedupCps[0];
      const last = dedupCps[dedupCps.length - 1];
      if (Math.hypot(first.x - last.x, first.z - last.z) < 24) {
        dedupCps.pop();
      }
    }

    const routePath = computeRoadRoute(dedupCps, closed);
    const checkpoints = enrichCheckpointsWithCurves(dedupCps, routePath, closed);
    const p0 = routePath[0] ?? checkpoints[0];
    const p1 = routePath[1] ?? checkpoints[1] ?? { x: p0.x, z: p0.z + 10 };
    const startHeading = Math.atan2(p1.x - p0.x, p1.z - p0.z);

    // Check if the track hits dirt/sand/grass to tag Rallye nicely for rally specialists
    const dirtSamples = routePath.filter((p) => {
      const s = getSurfaceAt(p.x, p.z);
      return s === 'dirt' || s === 'sand' || s === 'grass';
    }).length;
    const isRally = isRallySpecialist && (dirtSamples > 0 || round % 2 === 0);
    const evType: RaceEvent['type'] = isRally ? 'Off-Road' : closed ? 'Circuito' : 'Ponto a Ponto';
    const laps = closed ? (round === total - 1 ? 2 : total >= 10 && round < 4 ? 1 : 2) : 1;
    const theme = themes[round % themes.length];
    const evId = `champ-${racer.id}-etapa-${round + 1}`;

    events.push({
      id: evId,
      name: `${theme} · ${racer.nickname}`,
      city: cityLabel,
      type: evType,
      difficulty: racer.difficulty,
      laps,
      reward: baseReward + round * 450,
      description: `Etapa exclusiva #${round + 1}/${total} de ${racer.name} "${racer.nickname}" pelas ruas de ${cityLabel}.`,
      checkpoints,
      routePath,
      closed,
      startHeading,
      opponents: [racer.vehicleId, racer.crew[0].vehicleId, racer.crew[1].vehicleId],
      mapPos: checkpoints[0],
    });
  }

  return events;
}

export const RACER_UNIQUE_EVENTS: RaceEvent[] = [];
const RACER_UNIQUE_EVENT_MAP = new Map<string, RaceEvent>();

CITY_RACERS.forEach((racer, idx) => {
  const unique = buildUniqueEventsForRacer(racer, idx);
  racer.eventIds = unique.map((e) => e.id);
  unique.forEach((ev) => {
    RACER_UNIQUE_EVENTS.push(ev);
    RACER_UNIQUE_EVENT_MAP.set(ev.id, ev);
  });
});

export function getChampionshipEventById(id: string): RaceEvent | undefined {
  return RACER_UNIQUE_EVENT_MAP.get(id) ?? RACE_EVENTS.find((r) => r.id === id);
}

export function getCityRacerById(id: string): CityRacer | undefined {
  return CITY_RACERS.find((r) => r.id === id);
}

export function buildRacerConfig(racer: CityRacer): VehicleConfig {
  const spec = getVehicleById(racer.vehicleId);
  const base = createDefaultConfig(spec);
  return {
    ...base,
    paintColor: racer.paintColor,
    paintFinish: 'metallic',
    bodyKit: racer.bodyKit,
    rimStyle: racer.rimStyle,
    rimColor: racer.rimColor,
    spoiler: racer.spoiler,
    decal: racer.decal,
    decalColor: racer.decalColor,
    neonColor: racer.neonColor,
    upgrades:
      racer.difficulty === 'Difícil'
        ? { engine: 2, transmission: 2, suspension: 2, brakes: 2, turbo: 2 }
        : racer.difficulty === 'Médio'
        ? { engine: 1, transmission: 1, suspension: 1, brakes: 1, turbo: 1 }
        : { engine: 0, transmission: 0, suspension: 0, brakes: 0, turbo: 0 },
  };
}

export function getChampionshipBonus(racer: CityRacer, length: ChampionshipLength): number {
  const mult = length === 3 ? 1.5 : length === 5 ? 2.8 : 6.0;
  return Math.round((racer.bonusBase * mult) / 500) * 500;
}

export function resolveChampionshipEvents(racer: CityRacer, length: ChampionshipLength = racer.championshipLength): RaceEvent[] {
  const picked: RaceEvent[] = [];
  for (const id of racer.eventIds) {
    if (picked.length >= length) break;
    const ev = getChampionshipEventById(id);
    if (ev) picked.push(ev);
  }
  return picked;
}

export function createChampionship(
  racer: CityRacer,
  length: ChampionshipLength,
  playerSpec: VehicleSpec
): ChampionshipState {
  const events = resolveChampionshipEvents(racer, length);
  const bossSpec = getVehicleById(racer.vehicleId);
  const standings: ChampionshipStanding[] = [
    {
      id: 'player',
      name: 'Você',
      vehicleName: playerSpec.name,
      color: '#f59e0b',
      isPlayer: true,
      isBoss: false,
      points: 0,
      wins: 0,
      podiums: 0,
      totalTimeSec: 0,
      lastPointsDelta: 0,
    },
    {
      id: racer.id,
      name: `${racer.name} "${racer.nickname}"`,
      vehicleName: bossSpec.name,
      color: racer.paintColor,
      isPlayer: false,
      isBoss: true,
      points: 0,
      wins: 0,
      podiums: 0,
      totalTimeSec: 0,
      lastPointsDelta: 0,
    },
    ...racer.crew.map((member) => {
      const sp = getVehicleById(member.vehicleId);
      return {
        id: member.id,
        name: member.name,
        vehicleName: sp.name,
        color: member.paintColor,
        isPlayer: false,
        isBoss: false,
        points: 0,
        wins: 0,
        podiums: 0,
        totalTimeSec: 0,
        lastPointsDelta: 0,
      };
    }),
  ];

  return {
    racerId: racer.id,
    racerName: racer.name,
    racerNickname: racer.nickname,
    cityId: racer.cityId,
    cityName: racer.cityName,
    championshipName: racer.championshipName,
    accentColor: racer.accentColor,
    difficulty: racer.difficulty,
    length,
    eventIds: events.map((e) => e.id),
    currentRound: 0,
    bonusReward: getChampionshipBonus(racer, length),
    bonusClaimed: false,
    completed: false,
    standings,
    roundHistory: [],
  };
}

export function sortChampionshipStandings(standings: ChampionshipStanding[]): ChampionshipStanding[] {
  return [...standings].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.podiums !== a.podiums) return b.podiums - a.podiums;
    return a.totalTimeSec - b.totalTimeSec;
  });
}

export function applyChampionshipRoundResult(
  champ: ChampionshipState,
  event: RaceEvent,
  raceStandings: RacerProgress[],
  playerPos: number,
  playerTimeSec: number
): { next: ChampionshipState; playerPointsEarned: number; playerFinalRank: number; justCompleted: boolean } {
  const updatedStandings = champ.standings.map((entry) => {
    const raceRow = raceStandings.find((r) => (entry.isPlayer ? r.isPlayer : r.id === entry.id));
    const pos = raceRow ? raceRow.position : entry.isPlayer ? playerPos : 4;
    const pts = CHAMPIONSHIP_POINTS[Math.max(0, Math.min(3, pos - 1))] ?? 2;
    const timeAdd = raceRow?.finishTime ?? (entry.isPlayer ? playerTimeSec : playerTimeSec + pos * 2.4);
    return {
      ...entry,
      points: entry.points + pts,
      wins: entry.wins + (pos === 1 ? 1 : 0),
      podiums: entry.podiums + (pos <= 3 ? 1 : 0),
      totalTimeSec: entry.totalTimeSec + timeAdd,
      lastPointsDelta: pts,
    };
  });

  const sorted = sortChampionshipStandings(updatedStandings);
  const playerPointsEarned = CHAMPIONSHIP_POINTS[Math.max(0, Math.min(3, playerPos - 1))] ?? 2;
  const roundHistory: ChampionshipRoundResult[] = [
    ...champ.roundHistory,
    {
      round: champ.currentRound + 1,
      eventId: event.id,
      eventName: event.name,
      playerPos,
      pointsEarned: playerPointsEarned,
    },
  ];
  const nextRound = champ.currentRound + 1;
  const completed = nextRound >= champ.length;
  const playerFinalRank = sorted.findIndex((s) => s.isPlayer) + 1;

  return {
    next: {
      ...champ,
      currentRound: completed ? champ.length - 1 : nextRound,
      completed,
      standings: sorted,
      roundHistory,
    },
    playerPointsEarned,
    playerFinalRank: playerFinalRank > 0 ? playerFinalRank : 4,
    justCompleted: completed && !champ.completed,
  };
}
