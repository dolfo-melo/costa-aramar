export type ManufacturerId =
  | 'fiamma'
  | 'guara'
  | 'volker'
  | 'norland'
  | 'rivelle'
  | 'bellier'
  | 'austrino';

export type VehicleCategory =
  | 'Compacto'
  | 'Sedan'
  | 'Hatch Premium'
  | 'Sedan Luxo'
  | 'Esportivo'
  | 'Clássico';

export type BodyArchetype =
  | 'compact_box'     // Uno, Supermini
  | 'compact_round'   // Corsa, Palio, Ka, Fiesta, Clio, 106, Gol
  | 'hatch_hot'       // Kadett, Astra, Tipo, Escort, 306, Golf GTI
  | 'sedan_classic'   // Premio, Classic, Opala
  | 'sedan_modern'    // Siena, Polo Classic, Logus, Tempra, Omega, Passat, Focus
  | 'coupe'           // Fiat Coupe, Calibra, Vectra GSI, Puma, Bianco S
  | 'supercar'        // Lobini H1
  | 'beetle'          // Fusca
  | 'van';            // Kombi

export type SoundProfile = 'inline4' | 'boxer' | 'v6' | 'v8' | 'turbo4' | 'van';

export interface VehicleStats {
  vel: number;   // Velocidade
  ace: number;   // Aceleração
  ctr: number;   // Controle
  ade: number;   // Aderência
  fre: number;   // Frenagem
  est: number;   // Estabilidade
  geral: number; // Geral
}

export interface VehicleSpec {
  id: string;
  brand: ManufacturerId;
  brandName: string;
  name: string;
  inspiration: string;
  category: VehicleCategory;
  year: number;
  archetype: BodyArchetype;
  soundProfile: SoundProfile;
  drivetrain: 'FWD' | 'RWD' | 'AWD';
  stats: VehicleStats;
  price: number;
  defaultColor: string;
  dimensions: {
    length: number;
    width: number;
    height: number;
    wheelbase: number;
    wheelRadius: number;
    clearance: number;
  };
}

export interface ManufacturerInfo {
  id: ManufacturerId;
  name: string;
  inspiredBy: string;
  signature: string;
}

export const MANUFACTURERS: ManufacturerInfo[] = [
  {
    id: 'guara',
    name: 'Guará Motors',
    inspiredBy: 'Chevrolet',
    signature: 'Grande variedade de veículos, esportivos fortes e sedãs de alto desempenho.',
  },
  {
    id: 'fiamma',
    name: 'Fiamma Automobili',
    inspiredBy: 'Fiat',
    signature: 'Carros populares acessíveis, intermediários versáteis e um esportivo de destaque.',
  },
  {
    id: 'volker',
    name: 'Volker Motoren',
    inspiredBy: 'Volkswagen',
    signature: 'Equilíbrio, robustez e esportividade entre populares e clássicos.',
  },
  {
    id: 'norland',
    name: 'Norland Automobili',
    inspiredBy: 'Ford',
    signature: 'Dirigibilidade, controle preciso e equilíbrio dinâmico.',
  },
  {
    id: 'rivelle',
    name: 'Rivelle Véhicules',
    inspiredBy: 'Renault',
    signature: 'Compactos ágeis e fáceis de conduzir.',
  },
  {
    id: 'bellier',
    name: 'Bellier Voitures',
    inspiredBy: 'Peugeot',
    signature: 'Leveza, controle e excelente entrada de curva.',
  },
  {
    id: 'austrino',
    name: 'Austrino Automóveis',
    inspiredBy: 'Independentes',
    signature: 'Esportividade exclusiva e personalidade nacional independente.',
  },
];

export const VEHICLE_CATEGORIES: VehicleCategory[] = [
  'Compacto',
  'Sedan',
  'Hatch Premium',
  'Sedan Luxo',
  'Esportivo',
  'Clássico',
];

export const VEHICLES: VehicleSpec[] = [
  // ================= FIAMMA AUTOMOBILI (FIAT) =================
  {
    id: 'fiamma-vitta',
    brand: 'fiamma',
    brandName: 'Fiamma Automobili',
    name: 'Vitta',
    inspiration: 'Uno',
    category: 'Compacto',
    year: 1994,
    archetype: 'compact_box',
    soundProfile: 'inline4',
    drivetrain: 'FWD',
    stats: { vel: 48, ace: 55, ctr: 76, ade: 65, fre: 65, est: 75, geral: 64 },
    price: 8500,
    defaultColor: '#dc2626',
    dimensions: { length: 3.7, width: 1.62, height: 1.44, wheelbase: 2.36, wheelRadius: 0.30, clearance: 0.20 },
  },
  {
    id: 'fiamma-polia',
    brand: 'fiamma',
    brandName: 'Fiamma Automobili',
    name: 'Polia',
    inspiration: 'Palio',
    category: 'Compacto',
    year: 2001,
    archetype: 'compact_round',
    soundProfile: 'inline4',
    drivetrain: 'FWD',
    stats: { vel: 54, ace: 59, ctr: 75, ade: 68, fre: 67, est: 74, geral: 66 },
    price: 12000,
    defaultColor: '#1d4ed8',
    dimensions: { length: 3.82, width: 1.66, height: 1.44, wheelbase: 2.38, wheelRadius: 0.31, clearance: 0.19 },
  },
  {
    id: 'fiamma-praemia',
    brand: 'fiamma',
    brandName: 'Fiamma Automobili',
    name: 'Praemia',
    inspiration: 'Prêmio',
    category: 'Sedan',
    year: 1992,
    archetype: 'sedan_classic',
    soundProfile: 'inline4',
    drivetrain: 'FWD',
    stats: { vel: 52, ace: 50, ctr: 66, ade: 57, fre: 61, est: 64, geral: 58 },
    price: 7500,
    defaultColor: '#7f1d1d',
    dimensions: { length: 4.06, width: 1.64, height: 1.42, wheelbase: 2.40, wheelRadius: 0.30, clearance: 0.20 },
  },
  {
    id: 'fiamma-sereno',
    brand: 'fiamma',
    brandName: 'Fiamma Automobili',
    name: 'Sereno',
    inspiration: 'Siena',
    category: 'Sedan',
    year: 2000,
    archetype: 'sedan_modern',
    soundProfile: 'inline4',
    drivetrain: 'FWD',
    stats: { vel: 58, ace: 57, ctr: 70, ade: 63, fre: 66, est: 69, geral: 64 },
    price: 11500,
    defaultColor: '#cbd5e1',
    dimensions: { length: 4.14, width: 1.66, height: 1.43, wheelbase: 2.42, wheelRadius: 0.31, clearance: 0.19 },
  },
  {
    id: 'fiamma-dardo',
    brand: 'fiamma',
    brandName: 'Fiamma Automobili',
    name: 'Dardo',
    inspiration: 'Tipo',
    category: 'Hatch Premium',
    year: 1997,
    archetype: 'hatch_hot',
    soundProfile: 'inline4',
    drivetrain: 'FWD',
    stats: { vel: 65, ace: 66, ctr: 69, ade: 70, fre: 68, est: 70, geral: 68 },
    price: 17500,
    defaultColor: '#b91c1c',
    dimensions: { length: 4.02, width: 1.72, height: 1.40, wheelbase: 2.54, wheelRadius: 0.32, clearance: 0.17 },
  },
  {
    id: 'fiamma-granvia',
    brand: 'fiamma',
    brandName: 'Fiamma Automobili',
    name: 'Granvia',
    inspiration: 'Tempra',
    category: 'Sedan Luxo',
    year: 1996,
    archetype: 'sedan_modern',
    soundProfile: 'turbo4',
    drivetrain: 'FWD',
    stats: { vel: 72, ace: 70, ctr: 67, ade: 68, fre: 70, est: 73, geral: 70 },
    price: 24000,
    defaultColor: '#1e3a8a',
    dimensions: { length: 4.38, width: 1.74, height: 1.42, wheelbase: 2.58, wheelRadius: 0.32, clearance: 0.17 },
  },
  {
    id: 'fiamma-furia',
    brand: 'fiamma',
    brandName: 'Fiamma Automobili',
    name: 'Furia',
    inspiration: 'Coupé',
    category: 'Esportivo',
    year: 1995,
    archetype: 'coupe',
    soundProfile: 'turbo4',
    drivetrain: 'FWD',
    stats: { vel: 80, ace: 82, ctr: 77, ade: 80, fre: 77, est: 79, geral: 79 },
    price: 54000,
    defaultColor: '#eab308',
    dimensions: { length: 4.28, width: 1.79, height: 1.32, wheelbase: 2.56, wheelRadius: 0.33, clearance: 0.15 },
  },
  {
    id: 'fiamma-stello',
    brand: 'fiamma',
    brandName: 'Fiamma Automobili',
    name: 'Stello',
    inspiration: 'Stilo Abarth',
    category: 'Hatch Premium',
    year: 2003,
    archetype: 'hatch_hot',
    soundProfile: 'turbo4',
    drivetrain: 'FWD',
    stats: { vel: 77, ace: 78, ctr: 78, ade: 77, fre: 76, est: 79, geral: 78 },
    price: 42000,
    defaultColor: '#facc15',
    dimensions: { length: 4.18, width: 1.76, height: 1.43, wheelbase: 2.60, wheelRadius: 0.33, clearance: 0.16 },
  },

  // ================= GUARÁ MOTORS (CHEVROLET) =================
  {
    id: 'guara-brisa',
    brand: 'guara',
    brandName: 'Guará Motors',
    name: 'Brisa',
    inspiration: 'Corsa',
    category: 'Compacto',
    year: 1999,
    archetype: 'compact_round',
    soundProfile: 'inline4',
    drivetrain: 'FWD',
    stats: { vel: 50, ace: 56, ctr: 78, ade: 66, fre: 68, est: 76, geral: 66 },
    price: 9200,
    defaultColor: '#f59e0b',
    dimensions: { length: 3.78, width: 1.66, height: 1.42, wheelbase: 2.44, wheelRadius: 0.31, clearance: 0.18 },
  },
  {
    id: 'guara-classico',
    brand: 'guara',
    brandName: 'Guará Motors',
    name: 'Clássico',
    inspiration: 'Classic',
    category: 'Sedan',
    year: 2003,
    archetype: 'sedan_modern',
    soundProfile: 'inline4',
    drivetrain: 'FWD',
    stats: { vel: 53, ace: 52, ctr: 69, ade: 59, fre: 64, est: 67, geral: 61 },
    price: 9800,
    defaultColor: '#94a3b8',
    dimensions: { length: 4.16, width: 1.65, height: 1.43, wheelbase: 2.44, wheelRadius: 0.31, clearance: 0.19 },
  },
  {
    id: 'guara-nexus',
    brand: 'guara',
    brandName: 'Guará Motors',
    name: 'Nexus',
    inspiration: 'Kadett',
    category: 'Hatch Premium',
    year: 1992,
    archetype: 'hatch_hot',
    soundProfile: 'inline4',
    drivetrain: 'FWD',
    stats: { vel: 62, ace: 64, ctr: 69, ade: 67, fre: 66, est: 68, geral: 66 },
    price: 15500,
    defaultColor: '#0284c7',
    dimensions: { length: 4.02, width: 1.70, height: 1.38, wheelbase: 2.52, wheelRadius: 0.32, clearance: 0.17 },
  },
  {
    id: 'guara-astrikos',
    brand: 'guara',
    brandName: 'Guará Motors',
    name: 'Astrikos',
    inspiration: 'Astra',
    category: 'Hatch Premium',
    year: 1998,
    archetype: 'hatch_hot',
    soundProfile: 'turbo4',
    drivetrain: 'FWD',
    stats: { vel: 69, ace: 70, ctr: 73, ade: 72, fre: 72, est: 74, geral: 72 },
    price: 26000,
    defaultColor: '#1e293b',
    dimensions: { length: 4.14, width: 1.74, height: 1.40, wheelbase: 2.60, wheelRadius: 0.33, clearance: 0.16 },
  },
  {
    id: 'guara-supremo',
    brand: 'guara',
    brandName: 'Guará Motors',
    name: 'Supremo',
    inspiration: 'Omega',
    category: 'Sedan Luxo',
    year: 1996,
    archetype: 'sedan_modern',
    soundProfile: 'v6',
    drivetrain: 'RWD',
    stats: { vel: 78, ace: 76, ctr: 68, ade: 70, fre: 73, est: 77, geral: 74 },
    price: 36000,
    defaultColor: '#0f172a',
    dimensions: { length: 4.74, width: 1.78, height: 1.42, wheelbase: 2.74, wheelRadius: 0.33, clearance: 0.17 },
  },
  {
    id: 'guara-tempest',
    brand: 'guara',
    brandName: 'Guará Motors',
    name: 'Tempest',
    inspiration: 'Calibra',
    category: 'Esportivo',
    year: 1995,
    archetype: 'coupe',
    soundProfile: 'turbo4',
    drivetrain: 'AWD',
    stats: { vel: 82, ace: 83, ctr: 77, ade: 82, fre: 78, est: 80, geral: 80 },
    price: 62000,
    defaultColor: '#0ea5e9',
    dimensions: { length: 4.48, width: 1.78, height: 1.29, wheelbase: 2.60, wheelRadius: 0.33, clearance: 0.14 },
  },
  {
    id: 'guara-vektor-rs',
    brand: 'guara',
    brandName: 'Guará Motors',
    name: 'Vektor RS',
    inspiration: 'Vectra GSI',
    category: 'Esportivo',
    year: 1994,
    archetype: 'coupe',
    soundProfile: 'v6',
    drivetrain: 'FWD',
    stats: { vel: 81, ace: 84, ctr: 80, ade: 83, fre: 80, est: 82, geral: 82 },
    price: 71000,
    defaultColor: '#e11d48',
    dimensions: { length: 4.44, width: 1.78, height: 1.33, wheelbase: 2.64, wheelRadius: 0.33, clearance: 0.14 },
  },
  {
    id: 'guara-imperador',
    brand: 'guara',
    brandName: 'Guará Motors',
    name: 'Imperador',
    inspiration: 'Opala',
    category: 'Clássico',
    year: 1985,
    archetype: 'sedan_classic',
    soundProfile: 'v8',
    drivetrain: 'RWD',
    stats: { vel: 68, ace: 66, ctr: 61, ade: 59, fre: 62, est: 65, geral: 64 },
    price: 29000,
    defaultColor: '#14532d',
    dimensions: { length: 4.78, width: 1.80, height: 1.40, wheelbase: 2.72, wheelRadius: 0.34, clearance: 0.18 },
  },
  {
    id: 'guara-cheva',
    brand: 'guara',
    brandName: 'Guará Motors',
    name: 'Cheva SR',
    inspiration: 'Chevette',
    category: 'Clássico',
    year: 1986,
    archetype: 'sedan_classic',
    soundProfile: 'inline4',
    drivetrain: 'RWD',
    stats: { vel: 55, ace: 58, ctr: 74, ade: 64, fre: 62, est: 68, geral: 64 },
    price: 11200,
    defaultColor: '#b91c1c',
    dimensions: { length: 4.18, width: 1.58, height: 1.36, wheelbase: 2.40, wheelRadius: 0.30, clearance: 0.19 },
  },
  {
    id: 'guara-monzera',
    brand: 'guara',
    brandName: 'Guará Motors',
    name: 'Monzera',
    inspiration: 'Monza S/R',
    category: 'Clássico',
    year: 1988,
    archetype: 'hatch_hot',
    soundProfile: 'inline4',
    drivetrain: 'FWD',
    stats: { vel: 66, ace: 65, ctr: 69, ade: 68, fre: 66, est: 70, geral: 67 },
    price: 21500,
    defaultColor: '#1e3a8a',
    dimensions: { length: 4.26, width: 1.68, height: 1.36, wheelbase: 2.57, wheelRadius: 0.31, clearance: 0.17 },
  },

  // ================= VOLKER MOTOREN (VOLKSWAGEN) =================
  {
    id: 'volker-foot',
    brand: 'volker',
    brandName: 'Volker Motoren',
    name: 'Foot',
    inspiration: 'Gol',
    category: 'Compacto',
    year: 2002,
    archetype: 'compact_round',
    soundProfile: 'inline4',
    drivetrain: 'FWD',
    stats: { vel: 56, ace: 59, ctr: 75, ade: 67, fre: 67, est: 72, geral: 66 },
    price: 13000,
    defaultColor: '#e2e8f0',
    dimensions: { length: 3.88, width: 1.66, height: 1.41, wheelbase: 2.46, wheelRadius: 0.31, clearance: 0.18 },
  },
  {
    id: 'volker-tuli',
    brand: 'volker',
    brandName: 'Volker Motoren',
    name: 'Tuli',
    inspiration: 'Polo Classic',
    category: 'Sedan',
    year: 1999,
    archetype: 'sedan_modern',
    soundProfile: 'inline4',
    drivetrain: 'FWD',
    stats: { vel: 60, ace: 58, ctr: 70, ade: 65, fre: 67, est: 70, geral: 65 },
    price: 14500,
    defaultColor: '#334155',
    dimensions: { length: 4.18, width: 1.68, height: 1.42, wheelbase: 2.48, wheelRadius: 0.31, clearance: 0.18 },
  },
  {
    id: 'volker-vertice',
    brand: 'volker',
    brandName: 'Volker Motoren',
    name: 'Vértice',
    inspiration: 'Logus',
    category: 'Sedan',
    year: 1996,
    archetype: 'sedan_classic',
    soundProfile: 'inline4',
    drivetrain: 'FWD',
    stats: { vel: 62, ace: 61, ctr: 69, ade: 65, fre: 66, est: 69, geral: 65 },
    price: 15000,
    defaultColor: '#6d28d9',
    dimensions: { length: 4.26, width: 1.70, height: 1.38, wheelbase: 2.52, wheelRadius: 0.31, clearance: 0.17 },
  },
  {
    id: 'volker-monarca',
    brand: 'volker',
    brandName: 'Volker Motoren',
    name: 'Monarca',
    inspiration: 'Passat',
    category: 'Sedan Luxo',
    year: 2000,
    archetype: 'sedan_modern',
    soundProfile: 'v6',
    drivetrain: 'AWD',
    stats: { vel: 75, ace: 72, ctr: 71, ade: 72, fre: 75, est: 78, geral: 74 },
    price: 38000,
    defaultColor: '#475569',
    dimensions: { length: 4.68, width: 1.78, height: 1.44, wheelbase: 2.70, wheelRadius: 0.33, clearance: 0.17 },
  },
  {
    id: 'volker-sprint-gte',
    brand: 'volker',
    brandName: 'Volker Motoren',
    name: 'Sprint GTE',
    inspiration: 'Golf GTI',
    category: 'Esportivo',
    year: 1994,
    archetype: 'hatch_hot',
    soundProfile: 'turbo4',
    drivetrain: 'FWD',
    stats: { vel: 82, ace: 83, ctr: 79, ade: 82, fre: 80, est: 82, geral: 81 },
    price: 66000,
    defaultColor: '#dc2626',
    dimensions: { length: 4.06, width: 1.75, height: 1.40, wheelbase: 2.50, wheelRadius: 0.33, clearance: 0.15 },
  },
  {
    id: 'volker-crisolina',
    brand: 'volker',
    brandName: 'Volker Motoren',
    name: 'Crisolina',
    inspiration: 'Fusca',
    category: 'Clássico',
    year: 1975,
    archetype: 'beetle',
    soundProfile: 'boxer',
    drivetrain: 'RWD',
    stats: { vel: 50, ace: 53, ctr: 64, ade: 58, fre: 60, est: 62, geral: 58 },
    price: 10500,
    defaultColor: '#38bdf8',
    dimensions: { length: 4.04, width: 1.58, height: 1.50, wheelbase: 2.40, wheelRadius: 0.32, clearance: 0.22 },
  },
  {
    id: 'volker-cargo',
    brand: 'volker',
    brandName: 'Volker Motoren',
    name: 'Cargo',
    inspiration: 'Kombi',
    category: 'Clássico',
    year: 1980,
    archetype: 'van',
    soundProfile: 'van',
    drivetrain: 'RWD',
    stats: { vel: 43, ace: 45, ctr: 61, ade: 52, fre: 58, est: 55, geral: 52 },
    price: 9000,
    defaultColor: '#f8fafc',
    dimensions: { length: 4.46, width: 1.76, height: 1.94, wheelbase: 2.46, wheelRadius: 0.34, clearance: 0.24 },
  },
  {
    id: 'volker-soberano',
    brand: 'volker',
    brandName: 'Volker Motoren',
    name: 'Soberano',
    inspiration: 'Santana',
    category: 'Sedan Luxo',
    year: 1995,
    archetype: 'sedan_modern',
    soundProfile: 'inline4',
    drivetrain: 'FWD',
    stats: { vel: 69, ace: 67, ctr: 71, ade: 69, fre: 71, est: 74, geral: 70 },
    price: 25500,
    defaultColor: '#475569',
    dimensions: { length: 4.56, width: 1.72, height: 1.40, wheelbase: 2.55, wheelRadius: 0.32, clearance: 0.18 },
  },
  {
    id: 'volker-alvorada',
    brand: 'volker',
    brandName: 'Volker Motoren',
    name: 'Alvorada SP',
    inspiration: 'SP2',
    category: 'Clássico',
    year: 1974,
    archetype: 'coupe',
    soundProfile: 'boxer',
    drivetrain: 'RWD',
    stats: { vel: 71, ace: 72, ctr: 80, ade: 76, fre: 70, est: 74, geral: 74 },
    price: 49000,
    defaultColor: '#f59e0b',
    dimensions: { length: 4.21, width: 1.61, height: 1.16, wheelbase: 2.40, wheelRadius: 0.31, clearance: 0.15 },
  },

  // ================= NORLAND AUTOMOBILI (FORD) =================
  {
    id: 'norland-kabo',
    brand: 'norland',
    brandName: 'Norland Automobili',
    name: 'Kabo',
    inspiration: 'Ka',
    category: 'Compacto',
    year: 1998,
    archetype: 'compact_round',
    soundProfile: 'inline4',
    drivetrain: 'FWD',
    stats: { vel: 53, ace: 57, ctr: 80, ade: 68, fre: 67, est: 75, geral: 67 },
    price: 12500,
    defaultColor: '#f97316',
    dimensions: { length: 3.62, width: 1.64, height: 1.42, wheelbase: 2.44, wheelRadius: 0.30, clearance: 0.18 },
  },
  {
    id: 'norland-flor',
    brand: 'norland',
    brandName: 'Norland Automobili',
    name: 'Flor',
    inspiration: 'Fiesta',
    category: 'Compacto',
    year: 2000,
    archetype: 'compact_round',
    soundProfile: 'inline4',
    drivetrain: 'FWD',
    stats: { vel: 58, ace: 61, ctr: 77, ade: 70, fre: 69, est: 75, geral: 68 },
    price: 14800,
    defaultColor: '#0f766e',
    dimensions: { length: 3.84, width: 1.66, height: 1.42, wheelbase: 2.45, wheelRadius: 0.31, clearance: 0.18 },
  },
  {
    id: 'norland-convoy',
    brand: 'norland',
    brandName: 'Norland Automobili',
    name: 'Convoy',
    inspiration: 'Escort',
    category: 'Hatch Premium',
    year: 1995,
    archetype: 'hatch_hot',
    soundProfile: 'inline4',
    drivetrain: 'FWD',
    stats: { vel: 65, ace: 66, ctr: 70, ade: 69, fre: 68, est: 70, geral: 68 },
    price: 18500,
    defaultColor: '#2563eb',
    dimensions: { length: 4.14, width: 1.72, height: 1.39, wheelbase: 2.52, wheelRadius: 0.32, clearance: 0.17 },
  },
  {
    id: 'norland-axis',
    brand: 'norland',
    brandName: 'Norland Automobili',
    name: 'Axis',
    inspiration: 'Focus Sedan',
    category: 'Sedan Luxo',
    year: 2004,
    archetype: 'sedan_modern',
    soundProfile: 'v6',
    drivetrain: 'FWD',
    stats: { vel: 73, ace: 72, ctr: 75, ade: 73, fre: 74, est: 77, geral: 74 },
    price: 35000,
    defaultColor: '#1e40af',
    dimensions: { length: 4.46, width: 1.76, height: 1.43, wheelbase: 2.64, wheelRadius: 0.33, clearance: 0.17 },
  },
  {
    id: 'norland-valkir',
    brand: 'norland',
    brandName: 'Norland Automobili',
    name: 'Valkir V8',
    inspiration: 'Maverick GT',
    category: 'Esportivo',
    year: 1976,
    archetype: 'coupe',
    soundProfile: 'v8',
    drivetrain: 'RWD',
    stats: { vel: 83, ace: 85, ctr: 72, ade: 74, fre: 72, est: 76, geral: 77 },
    price: 68000,
    defaultColor: '#ea580c',
    dimensions: { length: 4.56, width: 1.79, height: 1.33, wheelbase: 2.62, wheelRadius: 0.33, clearance: 0.16 },
  },

  // ================= RIVELLE VÉHICULES (RENAULT) =================
  {
    id: 'rivelle-lino',
    brand: 'rivelle',
    brandName: 'Rivelle Véhicules',
    name: 'Lino',
    inspiration: 'Clio',
    category: 'Compacto',
    year: 2000,
    archetype: 'compact_round',
    soundProfile: 'inline4',
    drivetrain: 'FWD',
    stats: { vel: 57, ace: 60, ctr: 78, ade: 69, fre: 68, est: 74, geral: 68 },
    price: 14200,
    defaultColor: '#16a34a',
    dimensions: { length: 3.78, width: 1.66, height: 1.42, wheelbase: 2.46, wheelRadius: 0.31, clearance: 0.18 },
  },
  {
    id: 'rivelle-megan',
    brand: 'rivelle',
    brandName: 'Rivelle Véhicules',
    name: 'Mégan RS',
    inspiration: 'Mégane Coupé',
    category: 'Esportivo',
    year: 2000,
    archetype: 'coupe',
    soundProfile: 'turbo4',
    drivetrain: 'FWD',
    stats: { vel: 81, ace: 82, ctr: 82, ade: 83, fre: 79, est: 81, geral: 81 },
    price: 59000,
    defaultColor: '#eab308',
    dimensions: { length: 4.18, width: 1.74, height: 1.35, wheelbase: 2.52, wheelRadius: 0.33, clearance: 0.15 },
  },

  // ================= BELLIER VOITURES (PEUGEOT) =================
  {
    id: 'bellier-mini',
    brand: 'bellier',
    brandName: 'Bellier Voitures',
    name: 'Mini',
    inspiration: 'Supermini',
    category: 'Compacto',
    year: 1992,
    archetype: 'compact_box',
    soundProfile: 'inline4',
    drivetrain: 'RWD',
    stats: { vel: 42, ace: 47, ctr: 77, ade: 61, fre: 62, est: 68, geral: 60 },
    price: 6800,
    defaultColor: '#fafafa',
    dimensions: { length: 3.42, width: 1.56, height: 1.48, wheelbase: 2.18, wheelRadius: 0.28, clearance: 0.20 },
  },
  {
    id: 'bellier-67',
    brand: 'bellier',
    brandName: 'Bellier Voitures',
    name: '67',
    inspiration: '106',
    category: 'Compacto',
    year: 1997,
    archetype: 'compact_round',
    soundProfile: 'inline4',
    drivetrain: 'FWD',
    stats: { vel: 55, ace: 60, ctr: 79, ade: 68, fre: 66, est: 73, geral: 67 },
    price: 12800,
    defaultColor: '#db2777',
    dimensions: { length: 3.68, width: 1.62, height: 1.38, wheelbase: 2.38, wheelRadius: 0.30, clearance: 0.17 },
  },
  {
    id: 'bellier-elan',
    brand: 'bellier',
    brandName: 'Bellier Voitures',
    name: 'Elan',
    inspiration: '306',
    category: 'Hatch Premium',
    year: 1999,
    archetype: 'hatch_hot',
    soundProfile: 'turbo4',
    drivetrain: 'FWD',
    stats: { vel: 67, ace: 69, ctr: 77, ade: 74, fre: 72, est: 76, geral: 72 },
    price: 27000,
    defaultColor: '#3b82f6',
    dimensions: { length: 4.04, width: 1.72, height: 1.38, wheelbase: 2.58, wheelRadius: 0.32, clearance: 0.16 },
  },

  // ================= AUSTRINO AUTOMÓVEIS (INDEPENDENTES) =================
  {
    id: 'austrino-cuguar',
    brand: 'austrino',
    brandName: 'Austrino Automóveis',
    name: 'Cuguar',
    inspiration: 'Puma GT',
    category: 'Clássico',
    year: 1984,
    archetype: 'coupe',
    soundProfile: 'boxer',
    drivetrain: 'RWD',
    stats: { vel: 70, ace: 73, ctr: 78, ade: 75, fre: 68, est: 72, geral: 73 },
    price: 41000,
    defaultColor: '#ea580c',
    dimensions: { length: 3.98, width: 1.68, height: 1.22, wheelbase: 2.18, wheelRadius: 0.31, clearance: 0.15 },
  },
  {
    id: 'austrino-boreal-s',
    brand: 'austrino',
    brandName: 'Austrino Automóveis',
    name: 'Boreal S',
    inspiration: 'Bianco S',
    category: 'Clássico',
    year: 1975,
    archetype: 'coupe',
    soundProfile: 'boxer',
    drivetrain: 'RWD',
    stats: { vel: 72, ace: 75, ctr: 77, ade: 73, fre: 69, est: 71, geral: 73 },
    price: 44000,
    defaultColor: '#facc15',
    dimensions: { length: 4.18, width: 1.78, height: 1.18, wheelbase: 2.38, wheelRadius: 0.32, clearance: 0.14 },
  },
  {
    id: 'austrino-lobia',
    brand: 'austrino',
    brandName: 'Austrino Automóveis',
    name: 'Lobia',
    inspiration: 'Lobini H1',
    category: 'Esportivo',
    year: 2003,
    archetype: 'supercar',
    soundProfile: 'v6',
    drivetrain: 'RWD',
    stats: { vel: 86, ace: 88, ctr: 84, ade: 85, fre: 82, est: 84, geral: 85 },
    price: 98000,
    defaultColor: '#f59e0b',
    dimensions: { length: 3.96, width: 1.84, height: 1.14, wheelbase: 2.40, wheelRadius: 0.33, clearance: 0.13 },
  },
];

// ================= MODULAR CUSTOMIZATION =================

export type PaintFinish = 'metallic' | 'matte' | 'gloss' | 'pearl';
export type BodyKitStyle = 'stock' | 'street' | 'wide';
export type RimStyle = 'stock' | 'spoke5' | 'mesh' | 'turbo';
export type SpoilerStyle = 'none' | 'lip' | 'gt' | 'wing';
export type DecalStyle = 'none' | 'stripe' | 'side' | 'number';
export type LightColor = 'white' | 'yellow' | 'ice' | 'purple';

export interface VehicleConfig {
  paintColor: string;
  paintFinish: PaintFinish;
  bodyKit: BodyKitStyle;
  rimStyle: RimStyle;
  rimColor: string;
  spoiler: SpoilerStyle;
  decal: DecalStyle;
  decalColor: string;
  headlightColor: LightColor;
  neonColor: string; // 'none' or hex
  windowTint: number; // 0.25 to 0.92
  upgrades: {
    engine: number;       // 0..3
    transmission: number; // 0..3
    suspension: number;   // 0..3
    brakes: number;       // 0..3
    turbo: number;        // 0..3
  };
}

export function createDefaultConfig(vehicle: VehicleSpec): VehicleConfig {
  return {
    paintColor: vehicle.defaultColor,
    paintFinish: 'metallic',
    bodyKit: 'stock',
    rimStyle: 'stock',
    rimColor: '#cbd5e1',
    spoiler: vehicle.archetype === 'supercar' ? 'wing' : 'none',
    decal: 'none',
    decalColor: '#f8fafc',
    headlightColor: 'white',
    neonColor: 'none',
    windowTint: 0.55,
    upgrades: {
      engine: 0,
      transmission: 0,
      suspension: 0,
      brakes: 0,
      turbo: 0,
    },
  };
}

export const PAINT_SWATCHES = [
  { name: 'Âmbar Aramar', hex: '#f59e0b' },
  { name: 'Vermelho Corsa', hex: '#dc2626' },
  { name: 'Azul Atlântico', hex: '#0284c7' },
  { name: 'Amarelo Sol', hex: '#eab308' },
  { name: 'Verde Mangue', hex: '#15803d' },
  { name: 'Branco Pérola', hex: '#f1f5f9' },
  { name: 'Prata Metálico', hex: '#94a3b8' },
  { name: 'Preto Obsidiana', hex: '#111827' },
  { name: 'Laranja Sunset', hex: '#ea580c' },
  { name: 'Azul Noite', hex: '#1e3a8a' },
  { name: 'Roxo Dub', hex: '#6d28d9' },
  { name: 'Grafite Fosco', hex: '#334155' },
  { name: 'Vinho Clássico', hex: '#7f1d1d' },
  { name: 'Turquesa Barra', hex: '#0d9488' },
];

export const NEON_OPTIONS = [
  { name: 'Desligado', hex: 'none' },
  { name: 'Âmbar', hex: '#f59e0b' },
  { name: 'Ciano', hex: '#06b6d4' },
  { name: 'Vermelho', hex: '#ef4444' },
  { name: 'Verde', hex: '#22c55e' },
  { name: 'Violeta', hex: '#a855f7' },
];

export const RIM_COLORS = [
  { name: 'Prata', hex: '#cbd5e1' },
  { name: 'Cromo', hex: '#f8fafc' },
  { name: 'Bronze', hex: '#b45309' },
  { name: 'Dourado', hex: '#eab308' },
  { name: 'Grafite', hex: '#475569' },
  { name: 'Preto', hex: '#0f172a' },
];

export const UPGRADE_COSTS = [0, 3500, 8000, 16000];

export const STARTER_VEHICLE_CATEGORY: VehicleCategory = 'Compacto';

/** Maps Autódromo track races to the 7 Sports cars unlocked on victory */
export const SPORTS_UNLOCK_BY_EVENT: Record<
  string,
  { vehicleId: string; vehicleIds?: string[]; raceLabel: string }
> = {
  // Real Autódromo Costa de Aramar race events (all 6 distinct events in RACE_EVENTS)
  'autodromo-nacional-leste': {
    vehicleId: 'volker-sprint-gte',
    vehicleIds: ['volker-sprint-gte'],
    raceLabel: 'Copa Nacional Leste',
  },
  'autodromo-club-drift': {
    vehicleId: 'guara-tempest',
    vehicleIds: ['guara-tempest'],
    raceLabel: 'Copa Club & Drift Oeste',
  },
  'autodromo-misto-utilitarios': {
    vehicleId: 'fiamma-furia',
    vehicleIds: ['fiamma-furia'],
    raceLabel: 'Desafio Utilitários & SUVs',
  },
  'autodromo-gp-tecnico': {
    vehicleId: 'rivelle-megan',
    vehicleIds: ['rivelle-megan'],
    raceLabel: 'GP Técnico da Baía',
  },
  'autodromo-alta-velocidade': {
    vehicleId: 'norland-valkir',
    vehicleIds: ['norland-valkir', 'guara-vektor-rs'],
    raceLabel: 'GP Alta Velocidade',
  },
  'autodromo-endurance': {
    vehicleId: 'austrino-lobia',
    vehicleIds: ['austrino-lobia', 'guara-vektor-rs'],
    raceLabel: 'Endurance da Costa',
  },

  // Legacy road & landmark IDs for retroactive backwards compatibility
  'autodromo-externo': { vehicleId: 'norland-valkir', raceLabel: 'GP Alta Velocidade' },
  'autodromo-miolo-leste': { vehicleId: 'volker-sprint-gte', raceLabel: 'Copa Nacional Leste' },
  'autodromo-chicane-leste': { vehicleId: 'rivelle-megan', raceLabel: 'GP Técnico da Baía' },
  'autodromo-aramar': { vehicleId: 'guara-vektor-rs', raceLabel: 'Autódromo Costa de Aramar' },
};

export const SPORTS_UNLOCK_EVENT_BY_VEHICLE: Record<string, { eventId: string; raceLabel: string }> = {
  'volker-sprint-gte': { eventId: 'autodromo-nacional-leste', raceLabel: 'Copa Nacional Leste (Autódromo)' },
  'guara-tempest': { eventId: 'autodromo-club-drift', raceLabel: 'Copa Club & Drift Oeste (Autódromo)' },
  'fiamma-furia': { eventId: 'autodromo-misto-utilitarios', raceLabel: 'Desafio Utilitários & SUVs (Autódromo)' },
  'rivelle-megan': { eventId: 'autodromo-gp-tecnico', raceLabel: 'GP Técnico da Baía (Autódromo)' },
  'norland-valkir': { eventId: 'autodromo-alta-velocidade', raceLabel: 'GP Alta Velocidade (Autódromo)' },
  'guara-vektor-rs': { eventId: 'autodromo-alta-velocidade', raceLabel: 'GP Alta Velocidade (Autódromo)' },
  'austrino-lobia': { eventId: 'autodromo-endurance', raceLabel: 'Endurance da Costa (Autódromo)' },
};

/** Returns all vehicle IDs unlocked when finishing in 1st place in a race event */
export function getUnlockedVehiclesForEvent(eventId: string, alreadyUnlocked: string[] = []): string[] {
  const info = SPORTS_UNLOCK_BY_EVENT[eventId];
  const list: string[] = [];
  if (info) {
    if (info.vehicleIds && info.vehicleIds.length > 0) {
      list.push(...info.vehicleIds);
    } else if (info.vehicleId) {
      list.push(info.vehicleId);
    }
  }
  // Guarantee: Any victory in an Autódromo race always unlocks an unearned Sports car!
  if (eventId.startsWith('autodromo-')) {
    const allSports = VEHICLES.filter((v) => v.category === 'Esportivo').map((v) => v.id);
    const locked = allSports.filter((id) => !alreadyUnlocked.includes(id) && !list.includes(id));
    if (locked.length > 0 && (list.length === 0 || list.every((id) => alreadyUnlocked.includes(id)))) {
      list.push(locked[0]);
    }
  }
  return Array.from(new Set(list));
}

export function getVehicleUnlockHint(spec: VehicleSpec): {
  kind: 'free' | 'classic_collectible' | 'sport_race';
  label: string;
} {
  if (spec.category === 'Clássico') {
    return { kind: 'classic_collectible', label: 'Encontre na Veículopédia' };
  }
  if (spec.category === 'Esportivo') {
    const req = SPORTS_UNLOCK_EVENT_BY_VEHICLE[spec.id];
    return {
      kind: 'sport_race',
      label: req ? `Vença: ${req.raceLabel}` : 'Vença corrida no Autódromo',
    };
  }
  return { kind: 'free', label: '' };
}

export function isVehicleUnlocked(
  spec: VehicleSpec,
  ownedIds: string[],
  unlockedVehicleIds: string[]
): boolean {
  if (ownedIds.includes(spec.id)) return true;
  if (spec.category === 'Clássico' || spec.category === 'Esportivo') {
    return unlockedVehicleIds.includes(spec.id);
  }
  return true;
}

export const CUSTOMIZATION_PRICES = {
  paintColor: 850,
  paintFinish: {
    metallic: 0,
    gloss: 400,
    pearl: 1200,
    matte: 1400,
  } as Record<PaintFinish, number>,
  bodyKit: {
    stock: 0,
    street: 2800,
    wide: 5600,
  } as Record<BodyKitStyle, number>,
  windowTint: 450,
  rimStyle: {
    stock: 0,
    spoke5: 1800,
    mesh: 2600,
    turbo: 3200,
  } as Record<RimStyle, number>,
  rimColor: 600,
  spoiler: {
    none: 0,
    lip: 1200,
    gt: 2900,
    wing: 4400,
  } as Record<SpoilerStyle, number>,
  decal: {
    none: 0,
    stripe: 950,
    side: 1100,
    number: 1350,
  } as Record<DecalStyle, number>,
  decalColor: 350,
  headlightColor: {
    white: 0,
    yellow: 550,
    ice: 950,
    purple: 1250,
  } as Record<LightColor, number>,
  neonColor: 1500,
};

export interface CustomizationDeltaItem {
  id: string;
  label: string;
  price: number;
}

export function computeCustomizationDelta(
  saved: VehicleConfig,
  draft: VehicleConfig
): { items: CustomizationDeltaItem[]; totalCost: number } {
  const items: CustomizationDeltaItem[] = [];

  if (draft.paintColor.toLowerCase() !== saved.paintColor.toLowerCase()) {
    const paintName =
      PAINT_SWATCHES.find((s) => s.hex.toLowerCase() === draft.paintColor.toLowerCase())?.name ??
      'Personalizada';
    items.push({ id: 'paintColor', label: `Pintura (${paintName})`, price: CUSTOMIZATION_PRICES.paintColor });
  }

  if (draft.paintFinish !== saved.paintFinish) {
    const finishNames: Record<PaintFinish, string> = {
      metallic: 'Metálico',
      gloss: 'Brilho',
      pearl: 'Pérola',
      matte: 'Fosco',
    };
    items.push({
      id: 'paintFinish',
      label: `Acabamento (${finishNames[draft.paintFinish]})`,
      price: CUSTOMIZATION_PRICES.paintFinish[draft.paintFinish],
    });
  }

  if (draft.bodyKit !== saved.bodyKit) {
    const kitNames: Record<BodyKitStyle, string> = {
      stock: 'Original',
      street: 'Street',
      wide: 'Widebody',
    };
    items.push({
      id: 'bodyKit',
      label: `Bodykit (${kitNames[draft.bodyKit]})`,
      price: CUSTOMIZATION_PRICES.bodyKit[draft.bodyKit],
    });
  }

  if (Math.abs(draft.windowTint - saved.windowTint) > 0.01) {
    items.push({
      id: 'windowTint',
      label: `Insulfilm (${Math.round(draft.windowTint * 100)}%)`,
      price: CUSTOMIZATION_PRICES.windowTint,
    });
  }

  if (draft.rimStyle !== saved.rimStyle) {
    const rimNames: Record<RimStyle, string> = {
      stock: 'Original',
      spoke5: '5 Raios',
      mesh: 'BBS Mesh',
      turbo: 'Turbo Fan',
    };
    items.push({
      id: 'rimStyle',
      label: `Rodas (${rimNames[draft.rimStyle]})`,
      price: CUSTOMIZATION_PRICES.rimStyle[draft.rimStyle],
    });
  }

  if (draft.rimColor.toLowerCase() !== saved.rimColor.toLowerCase()) {
    const rimColName =
      RIM_COLORS.find((r) => r.hex.toLowerCase() === draft.rimColor.toLowerCase())?.name ?? 'Personalizada';
    items.push({
      id: 'rimColor',
      label: `Cor do Aro (${rimColName})`,
      price: CUSTOMIZATION_PRICES.rimColor,
    });
  }

  if (draft.spoiler !== saved.spoiler) {
    const spNames: Record<SpoilerStyle, string> = {
      none: 'Sem Aerofólio',
      lip: 'Lip Traseiro',
      gt: 'Asa GT',
      wing: 'Asa Dupla',
    };
    items.push({
      id: 'spoiler',
      label: `Aerofólio (${spNames[draft.spoiler]})`,
      price: CUSTOMIZATION_PRICES.spoiler[draft.spoiler],
    });
  }

  if (draft.decal !== saved.decal) {
    const dNames: Record<DecalStyle, string> = {
      none: 'Sem Adesivo',
      stripe: 'Faixas Duplas',
      side: 'Faixa Lateral',
      number: 'Placa de Corrida',
    };
    items.push({
      id: 'decal',
      label: `Adesivo (${dNames[draft.decal]})`,
      price: CUSTOMIZATION_PRICES.decal[draft.decal],
    });
  }

  if (draft.decal !== 'none' && draft.decalColor.toLowerCase() !== saved.decalColor.toLowerCase()) {
    items.push({
      id: 'decalColor',
      label: 'Cor do Grafismo',
      price: CUSTOMIZATION_PRICES.decalColor,
    });
  }

  if (draft.headlightColor !== saved.headlightColor) {
    const hlNames: Record<LightColor, string> = {
      white: 'Halógeno',
      yellow: 'Amarelo',
      ice: 'Xenon Gelo',
      purple: 'Super LED',
    };
    items.push({
      id: 'headlightColor',
      label: `Faróis (${hlNames[draft.headlightColor]})`,
      price: CUSTOMIZATION_PRICES.headlightColor[draft.headlightColor],
    });
  }

  if (draft.neonColor.toLowerCase() !== saved.neonColor.toLowerCase()) {
    const neonName =
      NEON_OPTIONS.find((n) => n.hex.toLowerCase() === draft.neonColor.toLowerCase())?.name ?? 'Personalizado';
    items.push({
      id: 'neonColor',
      label: `Neon (${neonName})`,
      price: draft.neonColor === 'none' ? 0 : CUSTOMIZATION_PRICES.neonColor,
    });
  }

  const totalCost = items.reduce((sum, item) => sum + item.price, 0);
  return { items, totalCost };
}

export function computeEffectiveStats(spec: VehicleSpec, config: VehicleConfig): VehicleStats {
  const { engine, transmission, suspension, brakes, turbo } = config.upgrades;
  const aeroBonus = config.spoiler === 'gt' ? 2 : config.spoiler === 'wing' ? 3 : config.spoiler === 'lip' ? 1 : 0;
  const kitBonus = config.bodyKit === 'wide' ? 2 : config.bodyKit === 'street' ? 1 : 0;

  const vel = Math.min(99, spec.stats.vel + engine * 4 + transmission * 3 + turbo * 3);
  const ace = Math.min(99, spec.stats.ace + engine * 4 + transmission * 2 + turbo * 5);
  const ctr = Math.min(99, spec.stats.ctr + suspension * 3 + aeroBonus + kitBonus);
  const ade = Math.min(99, spec.stats.ade + suspension * 4 + aeroBonus + kitBonus * 2);
  const fre = Math.min(99, spec.stats.fre + brakes * 6);
  const est = Math.min(99, spec.stats.est + suspension * 3 + aeroBonus * 2 + kitBonus);
  const geral = Math.round((vel + ace + ctr + ade + fre + est) / 6);

  return { vel, ace, ctr, ade, fre, est, geral };
}

export function getVehicleById(id: string): VehicleSpec {
  return VEHICLES.find((v) => v.id === id) ?? VEHICLES.find((v) => v.id === 'guara-brisa')!;
}

/**
 * Computes realistic stock/tuned top speed (km/h) derived directly from
 * MatrizCarrosCostaAramar (VEL stat) & ListaVeiculos (category/archetype).
 */
export function getVehicleTopSpeedKmh(spec: VehicleSpec, effectiveVel = spec.stats.vel): number {
  const catBase: Record<VehicleCategory, number> = {
    Compacto: 34,
    Sedan: 40,
    'Hatch Premium': 48,
    'Sedan Luxo': 54,
    Esportivo: 66,
    Clássico: 38,
  };
  let base = catBase[spec.category] ?? 38;
  // Archetype & signature realism adjustments (ListaVeiculos-CostaAramar)
  if (spec.archetype === 'van') base = 18; // Volker Cargo (Kombi) ~114 km/h
  else if (spec.archetype === 'beetle') base = 24; // Volker Crisolina (Fusca) ~136 km/h
  else if (spec.archetype === 'supercar') base = 70; // Austrino Lobia (Lobini H1) ~263 km/h
  else if (spec.id === 'bellier-mini') base = 24; // Bellier Mini (Supermini) ~118 km/h
  else if (spec.id === 'guara-imperador') base = 40; // Opala ~192 km/h

  const stockVel = spec.stats.vel;
  const stockTop = base + stockVel * 2.24;
  // Tuned bonus scales proportionally without squashing sports cars together
  const upgradeGain = Math.max(0, effectiveVel - stockVel) * 1.45;
  const top = stockTop + Math.min(36, upgradeGain);
  return Math.round(Math.max(110, Math.min(308, top)));
}

/** Realistic forward acceleration rate (m/s^2) scaled to vehicle ACE & category */
export function getVehicleAccelRate(spec: VehicleSpec, effectiveAce = spec.stats.ace): number {
  const catFactor =
    spec.category === 'Esportivo'
      ? 1.12
      : spec.category === 'Sedan Luxo'
      ? 1.04
      : spec.category === 'Hatch Premium'
      ? 1.02
      : spec.archetype === 'van'
      ? 0.72
      : 0.94;
  // Produces ~0-100 km/h in ~13s for Kombi/Uno, ~9s for Golf/Astra/Tempra, ~4.8s for Lobini H1
  return (4.2 + Math.pow(effectiveAce / 100, 1.45) * 11.4) * catFactor;
}

/** Dynamic 5-speed or 6-speed transmission shift points matched to each car's top speed */
export function getVehicleGearSpeeds(spec: VehicleSpec, topSpeedKmh: number): number[] {
  const isSixSpeed = spec.category === 'Esportivo' || spec.category === 'Sedan Luxo' || topSpeedKmh >= 210;
  if (isSixSpeed) {
    return [
      0,
      topSpeedKmh * 0.21,
      topSpeedKmh * 0.38,
      topSpeedKmh * 0.56,
      topSpeedKmh * 0.73,
      topSpeedKmh * 0.89,
      topSpeedKmh * 1.18,
    ];
  }
  return [
    0,
    topSpeedKmh * 0.25,
    topSpeedKmh * 0.44,
    topSpeedKmh * 0.64,
    topSpeedKmh * 0.84,
    topSpeedKmh * 1.18,
  ];
}

export interface MatchedOpponent {
  spec: VehicleSpec;
  config: VehicleConfig;
  effectiveStats: VehicleStats;
  topSpeedKmh: number;
  accelRate: number;
}

/**
 * Selects race rivals compatible with the player's current vehicle in
 * top speed, acceleration, category, and staggered upgrade tuning.
 */
export function pickCompatibleOpponents(
  playerSpec: VehicleSpec,
  playerConfig: VehicleConfig,
  preferredIds: string[] = [],
  count = 3
): MatchedOpponent[] {
  const playerEffective = computeEffectiveStats(playerSpec, playerConfig);
  const playerStockTop = getVehicleTopSpeedKmh(playerSpec);
  const playerTunedTop = getVehicleTopSpeedKmh(playerSpec, playerEffective.vel);
  const preferredSet = new Set(preferredIds);

  const scored = VEHICLES.filter((v) => v.id !== playerSpec.id)
    .map((v) => {
      const candStockTop = getVehicleTopSpeedKmh(v);
      const topDiff = Math.abs(candStockTop - playerStockTop);
      const aceDiff = Math.abs(v.stats.ace - playerSpec.stats.ace);
      const geralDiff = Math.abs(v.stats.geral - playerSpec.stats.geral);
      const sameCategory = v.category === playerSpec.category;
      const preferredBonus = preferredSet.has(v.id) && topDiff <= 16 && aceDiff <= 12 ? -7 : 0;
      const score = topDiff * 2.3 + aceDiff * 1.45 + geralDiff * 1.15 + (sameCategory ? 0 : 7) + preferredBonus;
      return { spec: v, score };
    })
    .sort((a, b) => a.score - b.score);

  // Pick close-scoring rivals while favoring distinct brands for grid variety
  const chosen: VehicleSpec[] = [];
  const usedBrands = new Set<ManufacturerId>([playerSpec.brand]);
  const pool = scored.slice(0, Math.min(scored.length, Math.max(8, count * 3)));

  for (const item of pool) {
    if (chosen.length >= count) break;
    if (!usedBrands.has(item.spec.brand)) {
      chosen.push(item.spec);
      usedBrands.add(item.spec.brand);
    }
  }
  for (const item of scored) {
    if (chosen.length >= count) break;
    if (!chosen.some((c) => c.id === item.spec.id)) {
      chosen.push(item.spec);
    }
  }

  const pUp = playerConfig.upgrades;
  const avgUpgrade = (pUp.engine + pUp.transmission + pUp.suspension + pUp.brakes + pUp.turbo) / 5;
  const usedColors = new Set<string>([playerConfig.paintColor.toLowerCase()]);
  const targetTopOffsets = [-11, -5, -1];

  return chosen.map((spec, idx) => {
    const config = createDefaultConfig(spec);

    // Ensure distinct paint colors on the starting grid
    if (usedColors.has(config.paintColor.toLowerCase())) {
      const alt = PAINT_SWATCHES.find((sw) => !usedColors.has(sw.hex.toLowerCase()));
      if (alt) config.paintColor = alt.hex;
    }
    usedColors.add(config.paintColor.toLowerCase());

    const clampLvl = (n: number) => Math.max(0, Math.min(3, Math.round(n)));
    const slotOffset = idx === 0 ? -0.8 : idx === 2 ? 0.0 : -0.35;
    config.upgrades = {
      engine: clampLvl(pUp.engine + slotOffset),
      transmission: clampLvl(pUp.transmission + slotOffset),
      suspension: clampLvl(pUp.suspension + slotOffset),
      brakes: clampLvl(pUp.brakes + slotOffset),
      turbo: clampLvl(pUp.turbo + slotOffset),
    };

    const desiredTop = playerTunedTop + (targetTopOffsets[idx % targetTopOffsets.length] ?? 0);
    const powerKeys: Array<'engine' | 'turbo' | 'transmission'> = ['engine', 'turbo', 'transmission'];
    for (let step = 0; step < 9; step++) {
      const eff = computeEffectiveStats(spec, config);
      const top = getVehicleTopSpeedKmh(spec, eff.vel);
      if (top < desiredTop - 5) {
        const key = powerKeys.find((k) => config.upgrades[k] < 3);
        if (!key) break;
        config.upgrades[key]++;
      } else if (top > desiredTop + 5) {
        const key = powerKeys.find((k) => config.upgrades[k] > 0);
        if (!key) break;
        config.upgrades[key]--;
      } else {
        break;
      }
    }

    if (avgUpgrade >= 1.2) {
      config.rimStyle = (['spoke5', 'mesh', 'turbo'] as RimStyle[])[idx % 3];
      config.bodyKit = avgUpgrade >= 2.2 ? 'street' : 'stock';
      if (config.spoiler === 'none') {
        config.spoiler = avgUpgrade >= 2.2 ? 'gt' : 'lip';
      }
    }

    const effectiveStats = computeEffectiveStats(spec, config);
    const topSpeedKmh = getVehicleTopSpeedKmh(spec, effectiveStats.vel);
    const accelRate = getVehicleAccelRate(spec, effectiveStats.ace);
    return { spec, config, effectiveStats, topSpeedKmh, accelRate };
  });
}

export const STARTER_BUDGET = 15000;

/**
 * Picks `count` random low-tier ("manco") starter vehicles from distinct brands
 * so every New Game offers a fresh trio of slow classic cars within STARTER_BUDGET.
 */
export function pickRandomStarterVehicles(count = 3): VehicleSpec[] {
  const pool = VEHICLES.filter(
    (v) => v.stats.vel <= 56 && v.stats.geral <= 67 && v.price > 0 && v.price <= STARTER_BUDGET - 1500
  ).slice();

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const picked: VehicleSpec[] = [];
  const usedBrands = new Set<ManufacturerId>();

  for (const v of pool) {
    if (picked.length >= count) break;
    if (!usedBrands.has(v.brand)) {
      picked.push(v);
      usedBrands.add(v.brand);
    }
  }
  for (const v of pool) {
    if (picked.length >= count) break;
    if (!picked.some((p) => p.id === v.id)) {
      picked.push(v);
    }
  }

  return picked;
}

