export interface CutsceneChapter {
  id: string;
  tag: string;
  title: string;
  subtitle: string;
  description: string;
  duration: number;
  camStart: [number, number, number];
  camEnd: [number, number, number];
  lookStart: [number, number, number];
  lookEnd: [number, number, number];
  fovStart: number;
  fovEnd: number;
  mode: 'flyover' | 'street-race' | 'drag' | 'rally';
  terrainRelative?: boolean;
}

export const INTRO_CUTSCENE_CHAPTERS: CutsceneChapter[] = [
  {
    id: 'aramar-city',
    tag: '01 · A Cidade',
    title: 'Aramar · Orla & Centro',
    subtitle: 'Metrópole Costeira & Porto Histórico',
    description: 'Avenidas iluminadas, arranha-céus na orla, oficina modular e a rodovia circular SE-100.',
    duration: 4.8,
    camStart: [480, 36, 690],
    camEnd: [130, 20, 560],
    lookStart: [245, 9, 430],
    lookEnd: [250, 7, 385],
    fovStart: 56,
    fovEnd: 50,
    mode: 'flyover',
  },
  {
    id: 'street-races',
    tag: '02 · Corridas de Rua',
    title: 'Circuitos & Rachas Urbanos',
    subtitle: 'Disputas no Asfalto & Pontos a Pontos',
    description: 'Enfrente rivais por circuitos urbanos e rodovias ligando as quatro cidades do litoral.',
    duration: 4.8,
    camStart: [160, 4.4, 570],
    camEnd: [410, 6.2, 542],
    lookStart: [95, 1.5, 555],
    lookEnd: [335, 1.5, 555],
    fovStart: 58,
    fovEnd: 54,
    mode: 'street-race',
  },
  {
    id: 'drag-airport',
    tag: '03 · Desafios de Arrancada',
    title: 'Aeroporto de Aramar',
    subtitle: 'Duelos Lado a Lado em Visão 2D de Cima',
    description: 'Aceleração pura na pista do aeroporto. Troque as marchas e dispare o nitro na reta.',
    duration: 4.8,
    camStart: [-540, 26, 706],
    camEnd: [-240, 48, 795],
    lookStart: [-490, 0.8, 721],
    lookEnd: [-220, 0.8, 801],
    fovStart: 50,
    fovEnd: 46,
    mode: 'drag',
  },
  {
    id: 'rally-rural',
    tag: '04 · Rallye & Zona Rural',
    title: 'Trilhas da Serra & Chácaras',
    subtitle: 'Estágios Off-Road com Notas de Navegação',
    description: 'Estradas de terra batida entre sítios, cercas e curvas fechadas com placas de rallye.',
    duration: 5.0,
    camStart: [-1335, 8.5, -342],
    camEnd: [-1015, 7.2, -468],
    lookStart: [-1260, 1.6, -365],
    lookEnd: [-985, 1.6, -485],
    fovStart: 56,
    fovEnd: 52,
    mode: 'rally',
    terrainRelative: true,
  },
  {
    id: 'sao-jeronimo',
    tag: '05 · Cidade Histórica',
    title: 'São Jerônimo',
    subtitle: 'Paralelepípedos, Sobrados & Igreja Matriz',
    description: 'Ruas estreitas de pedra na serra oeste que exigem precisão na entrada e saída de curva.',
    duration: 4.6,
    camStart: [-530, 19, 95],
    camEnd: [-740, 22, -95],
    lookStart: [-655, 6, 5],
    lookEnd: [-770, 5, -15],
    fovStart: 54,
    fovEnd: 50,
    mode: 'flyover',
  },
  {
    id: 'imaculada',
    tag: '06 · Polo Industrial',
    title: 'Imaculada das Pedras',
    subtitle: 'Fábricas, Galpões & Eixo Norte',
    description: 'Retas largas entre chaminés, galpões logísticos e cruzamentos rápidos ao norte do mapa.',
    duration: 4.6,
    camStart: [-650, 32, -830],
    camEnd: [-260, 24, -520],
    lookStart: [-450, 8, -700],
    lookEnd: [-390, 7, -640],
    fovStart: 55,
    fovEnd: 50,
    mode: 'flyover',
  },
  {
    id: 'barra-mangues',
    tag: '07 · Litoral Leste',
    title: 'Barra dos Mangues',
    subtitle: 'Praia do Sol, Marina & Reserva de Mangue',
    description: 'Curvas costeiras à beira-mar ligadas por pontes sobre o manguezal até o porto.',
    duration: 4.8,
    camStart: [1230, 28, -770],
    camEnd: [800, 19, -380],
    lookStart: [1030, 5, -640],
    lookEnd: [920, 5, -510],
    fovStart: 54,
    fovEnd: 48,
    mode: 'flyover',
  },
];
