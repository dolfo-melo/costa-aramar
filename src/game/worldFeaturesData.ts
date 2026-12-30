export interface SpeedTrap {
  id: string;
  name: string;
  region: string;
  x: number;
  z: number;
  /** Road travel alignment rotation (radians) */
  yaw: number;
  targetKmh: number;
  reward: number;
}

export interface PursuitBreaker {
  id: string;
  name: string;
  region: string;
  x: number;
  z: number;
  yaw: number;
  /** Takedown blast radius when smashed (meters) */
  radius: number;
}

export const SPEED_TRAPS: SpeedTrap[] = [
  { id: 'radar-se200-sul', name: 'Radar SE-200 Sul', region: 'Aramar', x: 190, z: 790, yaw: 0, targetKmh: 165, reward: 2200 },
  { id: 'radar-orla-sul', name: 'Radar Av. Atlântica (Orla)', region: 'Orla de Aramar', x: 545, z: 948, yaw: Math.PI * 0.5, targetKmh: 175, reward: 2400 },
  { id: 'radar-ponte-ar-sj', name: 'Radar Ponte Aramar–SJ', region: 'Aramar', x: -295, z: 152, yaw: -1.06, targetKmh: 155, reward: 2000 },
  { id: 'radar-ponte-central', name: 'Radar Ponte Rio Aramar', region: 'Aramar', x: 112, z: -20, yaw: -0.24, targetKmh: 170, reward: 2400 },
  { id: 'radar-ponte-mangue', name: 'Radar Ponte do Manguezal', region: 'Barra dos Mangues', x: 735, z: -15, yaw: 0.42, targetKmh: 165, reward: 2200 },
  { id: 'radar-aeroporto', name: 'Radar Reta do Aeroporto', region: 'Aeroporto', x: -495, z: 680, yaw: -1.28, targetKmh: 210, reward: 3200 },
  { id: 'radar-autodromo-ext', name: 'Radar Acesso Autódromo', region: 'Autódromo', x: -245, z: 540, yaw: -1.28, targetKmh: 185, reward: 2600 },
  { id: 'radar-costa-sw', name: 'Radar Beira-Mar Sudoeste', region: 'Costa Sudoeste', x: -890, z: 1068, yaw: -Math.PI * 0.5, targetKmh: 160, reward: 2200 },
  { id: 'radar-sj-norte', name: 'Radar Estrada SJ–Imaculada', region: 'São Jerônimo', x: -475, z: -315, yaw: -0.05, targetKmh: 150, reward: 1900 },
  { id: 'radar-imac-se100', name: 'Radar SE-100 Industrial', region: 'Imaculada', x: -340, z: -875, yaw: Math.PI * 0.5, targetKmh: 195, reward: 2800 },
  { id: 'radar-sertao-norte', name: 'Radar Reta do Sertão', region: 'Sertão Norte', x: 65, z: -1010, yaw: Math.PI * 0.48, targetKmh: 155, reward: 2100 },
  { id: 'radar-barra-oeste', name: 'Radar Acesso Barra Oeste', region: 'Barra dos Mangues', x: 505, z: -635, yaw: 1.25, targetKmh: 175, reward: 2400 },
  { id: 'radar-praia-sol', name: 'Radar Av. Praia do Sol', region: 'Barra dos Mangues', x: 1150, z: -665, yaw: 1.18, targetKmh: 155, reward: 2000 },
];

export const PURSUIT_BREAKERS: PursuitBreaker[] = [
  { id: 'pb-aramar-leste', name: 'Andaime SE-100 Leste', region: 'Aramar', x: 655, z: 540, yaw: 0.4, radius: 44 },
  { id: 'pb-aramar-sul', name: 'Pórtico de Obra SE-200', region: 'Aramar', x: 130, z: 936, yaw: 0, radius: 44 },
  { id: 'pb-aramar-aero', name: 'Torre de Contêineres Aero', region: 'Aeroporto', x: -335, z: 562, yaw: -1.28, radius: 46 },
  { id: 'pb-costa-sw', name: 'Deck Quebrável Sudoeste', region: 'Costa Sudoeste', x: -735, z: 1068, yaw: Math.PI * 0.5, radius: 44 },
  { id: 'pb-sj-centro', name: 'Caramanchão Colonial SJ', region: 'São Jerônimo', x: -535, z: 18, yaw: -1.06, radius: 44 },
  { id: 'pb-sj-serra', name: 'Pilha de Toras da Serra', region: 'São Jerônimo', x: -1290, z: -45, yaw: Math.PI * 0.5, radius: 44 },
  { id: 'pb-imac-norte', name: 'Estrutura Industrial Norte', region: 'Imaculada', x: 80, z: -830, yaw: Math.PI * 0.5, radius: 46 },
  { id: 'pb-imac-oeste', name: 'Guindaste de Obra Oeste', region: 'Imaculada', x: -780, z: -842, yaw: 0.3, radius: 46 },
  { id: 'pb-barra-sul', name: 'Arco de Madeira Mangue', region: 'Barra dos Mangues', x: 830, z: -348, yaw: 0, radius: 44 },
  { id: 'pb-barra-praia', name: 'Quiosque de Aço Praia', region: 'Barra dos Mangues', x: 1275, z: -552, yaw: 0, radius: 44 },
];
