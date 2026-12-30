import type { VehicleSpec } from './vehiclesData';

export type GrilleStyle =
  | 'rect_slat'     // Uno, Prêmio, Gol, Kadett
  | 'oval'          // Fiesta, Escort, Ka (small)
  | 'trapezoid'     // Astra, Focus, Tempra
  | 'dual_slot'     // Clio Mk2
  | 'egg_crate'     // Opala classic chrome mesh
  | 'chrome_slat'   // Omega, Passat
  | 'gti_red'       // Golf GTI black w/ red pinstripe
  | 'center_bar'    // Peugeot 306, Palio, Siena
  | 'slit'          // Calibra, Vectra GSI, Tipo, Logus
  | 'wide_intake'   // Lobini H1, Fiat Coupé, Bianco S
  | 'v_nose'        // Kombi classic V fascia
  | 'none';         // Fusca, Puma GT (rear-engine smooth nose)

export type HeadlightStyle =
  | 'rect'          // Classic boxy (Uno, Prêmio, Opala, Passat, Kadett, Logus, Kombi?)
  | 'round'         // Fusca, Kombi
  | 'quad_round'    // Opala Diplomata alt / classic twin
  | 'oval'          // Corsa B, Classic, Fiesta
  | 'teardrop'      // Palio, Siena, Clio
  | 'slim'          // Tipo, Tempra, Calibra, Vectra GSI, Escort
  | 'triangular'    // Ka, Focus
  | 'feline'        // Peugeot 106, 306, Astra G
  | 'faired_round'  // Fiat Coupé, Puma GT
  | 'popup_pod'     // Bianco S
  | 'projector_twin'; // Lobini H1

export type TaillightStyle =
  | 'rect_wide'     // Prêmio, Opala, Polo Classic, Kadett
  | 'full_bar'      // Tipo, Tempra, Calibra, Logus
  | 'vertical'      // Uno, Palio, Corsa B, Ka, Fiesta, Clio
  | 'vertical_oval' // Fusca, Kombi
  | 'round_twin'    // Fiat Coupé, Puma GT
  | 'round_quad'    // Opala, Bianco S, Lobini H1
  | 'trapezoid'     // Gol G3, Peugeot 106, 306
  | 'triangular'    // Focus Sedan
  | 'wrap_exec'     // Omega, Passat, Vectra GSI, Astra G, Golf GTI, Siena, Classic, Escort
  | 'tiny_square';  // Supermini

export type BumperStyle = 'dark' | 'body' | 'chrome' | 'pod_grey' | 'splitter';
export type FenderStyle = 'none' | 'flared' | 'beetle_bulge' | 'kadett_skirt' | 'cladding' | 'side_scoop';
export type SideTrimStyle = 'none' | 'black_strip' | 'chrome_strip' | 'running_board' | 'bangle_slash';
export type ExhaustStyle = 'single' | 'dual' | 'dual_center' | 'pea_shooter' | 'square_dual';

/**
 * Normalized side profile key points:
 * - z: fraction along half-length (-1 = rear bumper edge, +1 = front bumper edge)
 * - y: fraction from clearance (0) to full height (1)
 */
export interface ProfilePt {
  z: number;
  y: number;
}

export interface CarBlueprint {
  /** Smooth lower body side profile (from rear bottom up around nose/beltline/deck) */
  bodyProfile: ProfilePt[];
  /** Greenhouse profile sitting inside the upper roof/pillars */
  cabinProfile: ProfilePt[];
  /** Fraction of body width at waist of greenhouse (0.72..0.96) */
  cabinWidthRatio: number;
  /** Fraction to taper the upper roof inward (tumblehome) */
  roofTaper: number;
  /** Optional lower nose taper (width multiplier at front tip) */
  frontTaper?: number;
  /** Wheel arch cut radius multiplier relative to spec wheelRadius */
  archScale?: number;
  grille: GrilleStyle;
  headlight: HeadlightStyle;
  taillight: TaillightStyle;
  bumper: BumperStyle;
  fender: FenderStyle;
  sideTrim: SideTrimStyle;
  exhaust: ExhaustStyle;
  twoToneRoof?: string;
  chromeWindowTrim?: boolean;
  fogLights?: boolean;
  roofSpoiler?: boolean;
  deckLip?: boolean;
  rearLouvers?: boolean;
  /** Painted hood height ratio (used for front fascia placement) */
  frontFasciaY: number;
  /** Rear fascia height ratio */
  rearFasciaY: number;
  /** Painted rear roof pillar thickness ratio (visual cue: thick C-pillar on Golf/hatch) */
  thickCPillar?: boolean;
  /** Round corner bevel intensity (0.015 = razor sharp 80s box, 0.08 = bubbly 90s) */
  bevelSize?: number;
}

/**
 * Shared profile helpers keep blueprints readable and accurately proportioned
 * while preserving every car's distinct real-life silhouette.
 */
function hatchBody(
  noseY: number,
  hoodZ: number,
  hoodY: number,
  rearBeltY: number,
  tailSlopeZ: number,
  tailLipY: number
): ProfilePt[] {
  return [
    { z: -0.98, y: 0.04 },
    { z: 0.96, y: 0.02 },
    { z: 1.0, y: noseY * 0.56 },
    { z: 0.95, y: noseY },
    { z: hoodZ, y: hoodY },
    { z: -0.82, y: rearBeltY },
    { z: tailSlopeZ, y: tailLipY },
    { z: -1.0, y: 0.24 },
  ];
}

function sedanBody(
  noseY: number,
  hoodZ: number,
  hoodY: number,
  rearDeckZ: number,
  rearDeckY: number,
  tailY: number
): ProfilePt[] {
  return [
    { z: -0.98, y: 0.04 },
    { z: 0.96, y: 0.02 },
    { z: 1.0, y: noseY * 0.58 },
    { z: 0.94, y: noseY },
    { z: hoodZ, y: hoodY },
    { z: rearDeckZ, y: rearDeckY },
    { z: -0.96, y: tailY },
    { z: -1.0, y: 0.24 },
  ];
}

function cabin(
  wsBaseZ: number,
  wsTopZ: number,
  roofRearZ: number,
  rearBaseZ: number,
  baseY: number,
  topY = 1.0
): ProfilePt[] {
  return [
    { z: rearBaseZ, y: baseY },
    { z: wsBaseZ, y: baseY },
    { z: wsTopZ, y: topY },
    { z: roofRearZ, y: topY },
  ];
}

const BLUEPRINTS: Record<string, CarBlueprint> = {
  // ================= FIAMMA AUTOMOBILI (FIAT) =================
  'fiamma-vitta': {
    // Uno (1994) — unmistakable tall boxy Italian wedge hatch
    bodyProfile: hatchBody(0.42, 0.44, 0.51, 0.54, -0.97, 0.44),
    cabinProfile: cabin(0.42, 0.14, -0.83, -0.95, 0.5, 1.0),
    cabinWidthRatio: 0.94,
    roofTaper: 0.91,
    grille: 'rect_slat',
    headlight: 'rect',
    taillight: 'vertical',
    bumper: 'dark',
    fender: 'cladding',
    sideTrim: 'black_strip',
    exhaust: 'single',
    frontFasciaY: 0.31,
    rearFasciaY: 0.38,
    bevelSize: 0.02,
  },
  'fiamma-polia': {
    // Palio (2001) — compact rounded Giugiaro hatch
    bodyProfile: hatchBody(0.44, 0.42, 0.53, 0.56, -0.96, 0.46),
    cabinProfile: cabin(0.4, 0.06, -0.76, -0.93, 0.52, 1.0),
    cabinWidthRatio: 0.91,
    roofTaper: 0.87,
    grille: 'center_bar',
    headlight: 'teardrop',
    taillight: 'vertical',
    bumper: 'body',
    fender: 'none',
    sideTrim: 'black_strip',
    exhaust: 'single',
    frontFasciaY: 0.32,
    rearFasciaY: 0.42,
    bevelSize: 0.045,
  },
  'fiamma-praemia': {
    // Prêmio (1992) — boxy Uno-based 3-box sedan with high flat trunk
    bodyProfile: sedanBody(0.42, 0.46, 0.51, -0.58, 0.55, 0.48),
    cabinProfile: cabin(0.44, 0.16, -0.46, -0.6, 0.5, 1.0),
    cabinWidthRatio: 0.93,
    roofTaper: 0.9,
    grille: 'rect_slat',
    headlight: 'rect',
    taillight: 'rect_wide',
    bumper: 'dark',
    fender: 'none',
    sideTrim: 'black_strip',
    exhaust: 'single',
    frontFasciaY: 0.31,
    rearFasciaY: 0.38,
    bevelSize: 0.02,
  },
  'fiamma-sereno': {
    // Siena (2000) — rounded compact sedan derived from Palio
    bodyProfile: sedanBody(0.43, 0.44, 0.53, -0.62, 0.57, 0.5),
    cabinProfile: cabin(0.41, 0.08, -0.38, -0.64, 0.52, 1.0),
    cabinWidthRatio: 0.9,
    roofTaper: 0.86,
    grille: 'center_bar',
    headlight: 'teardrop',
    taillight: 'wrap_exec',
    bumper: 'body',
    fender: 'none',
    sideTrim: 'black_strip',
    exhaust: 'single',
    frontFasciaY: 0.31,
    rearFasciaY: 0.42,
    bevelSize: 0.042,
  },
  'fiamma-dardo': {
    // Tipo (1997) — wide sharp-wedge Italian hatch with full-width tail bar
    bodyProfile: hatchBody(0.4, 0.4, 0.51, 0.56, -0.96, 0.47),
    cabinProfile: cabin(0.38, 0.03, -0.74, -0.94, 0.5, 1.0),
    cabinWidthRatio: 0.91,
    roofTaper: 0.86,
    grille: 'slit',
    headlight: 'slim',
    taillight: 'full_bar',
    bumper: 'dark',
    fender: 'none',
    sideTrim: 'black_strip',
    exhaust: 'single',
    fogLights: true,
    frontFasciaY: 0.29,
    rearFasciaY: 0.42,
    bevelSize: 0.028,
  },
  'fiamma-granvia': {
    // Tempra (1996) — sleek 90s Italian luxury wedge sedan
    bodyProfile: sedanBody(0.38, 0.43, 0.5, -0.58, 0.56, 0.48),
    cabinProfile: cabin(0.4, 0.06, -0.34, -0.6, 0.49, 1.0),
    cabinWidthRatio: 0.9,
    roofTaper: 0.85,
    grille: 'trapezoid',
    headlight: 'slim',
    taillight: 'full_bar',
    bumper: 'body',
    fender: 'none',
    sideTrim: 'black_strip',
    exhaust: 'single',
    fogLights: true,
    deckLip: true,
    frontFasciaY: 0.28,
    rearFasciaY: 0.42,
    bevelSize: 0.03,
  },
  'fiamma-furia': {
    // Fiat Coupé (1995) — iconic Chris Bangle slashes + twin round taillights
    bodyProfile: [
      { z: -0.98, y: 0.04 },
      { z: 0.96, y: 0.02 },
      { z: 1.0, y: 0.24 },
      { z: 0.93, y: 0.4 },
      { z: 0.4, y: 0.51 },
      { z: -0.65, y: 0.58 },
      { z: -0.97, y: 0.54 },
      { z: -1.0, y: 0.25 },
    ],
    cabinProfile: cabin(0.37, 0.0, -0.4, -0.82, 0.5, 1.0),
    cabinWidthRatio: 0.86,
    roofTaper: 0.82,
    frontTaper: 0.92,
    grille: 'wide_intake',
    headlight: 'faired_round',
    taillight: 'round_twin',
    bumper: 'body',
    fender: 'flared',
    sideTrim: 'bangle_slash',
    exhaust: 'dual',
    fogLights: true,
    frontFasciaY: 0.28,
    rearFasciaY: 0.44,
    bevelSize: 0.05,
  },
  'fiamma-stello': {
    // Fiat Stilo Abarth (2003) — crisp angular Italian 3-door hot hatch
    bodyProfile: hatchBody(0.42, 0.42, 0.54, 0.58, -0.96, 0.47),
    cabinProfile: cabin(0.4, 0.05, -0.74, -0.92, 0.52, 1.0),
    cabinWidthRatio: 0.91,
    roofTaper: 0.87,
    grille: 'trapezoid',
    headlight: 'feline',
    taillight: 'wrap_exec',
    bumper: 'splitter',
    fender: 'flared',
    sideTrim: 'black_strip',
    fogLights: true,
    roofSpoiler: true,
    exhaust: 'dual',
    frontFasciaY: 0.32,
    rearFasciaY: 0.43,
    bevelSize: 0.025,
  },

  // ================= GUARÁ MOTORS (CHEVROLET) =================
  'guara-brisa': {
    // Corsa B (1999) — rounded cute bubble hatch with big oval headlights
    bodyProfile: hatchBody(0.45, 0.44, 0.54, 0.56, -0.92, 0.42),
    cabinProfile: cabin(0.42, 0.08, -0.68, -0.9, 0.52, 1.0),
    cabinWidthRatio: 0.9,
    roofTaper: 0.84,
    frontTaper: 0.92,
    grille: 'center_bar',
    headlight: 'oval',
    taillight: 'vertical',
    bumper: 'body',
    fender: 'cladding',
    sideTrim: 'black_strip',
    exhaust: 'single',
    frontFasciaY: 0.34,
    rearFasciaY: 0.42,
    bevelSize: 0.06,
  },
  'guara-classico': {
    // Classic / Corsa Sedan (2003) — Corsa rounded nose + squared trunk
    bodyProfile: sedanBody(0.44, 0.45, 0.53, -0.58, 0.57, 0.47),
    cabinProfile: cabin(0.43, 0.1, -0.34, -0.6, 0.52, 1.0),
    cabinWidthRatio: 0.89,
    roofTaper: 0.84,
    frontTaper: 0.93,
    grille: 'center_bar',
    headlight: 'oval',
    taillight: 'wrap_exec',
    bumper: 'body',
    fender: 'none',
    sideTrim: 'chrome_strip',
    exhaust: 'single',
    frontFasciaY: 0.33,
    rearFasciaY: 0.41,
    bevelSize: 0.05,
  },
  'guara-nexus': {
    // Kadett (1992) — sleek teardrop aero hatch w/ iconic rear wheel skirt
    bodyProfile: hatchBody(0.37, 0.38, 0.49, 0.56, -0.95, 0.48),
    cabinProfile: cabin(0.36, 0.0, -0.66, -0.92, 0.48, 1.0),
    cabinWidthRatio: 0.89,
    roofTaper: 0.84,
    frontTaper: 0.9,
    grille: 'rect_slat',
    headlight: 'rect',
    taillight: 'rect_wide',
    bumper: 'dark',
    fender: 'kadett_skirt',
    sideTrim: 'black_strip',
    exhaust: 'single',
    deckLip: true,
    frontFasciaY: 0.28,
    rearFasciaY: 0.42,
    bevelSize: 0.04,
  },
  'guara-astrikos': {
    // Astra G (1998) — crisp angular late-90s German sport hatch
    bodyProfile: hatchBody(0.41, 0.4, 0.53, 0.57, -0.96, 0.46),
    cabinProfile: cabin(0.38, 0.02, -0.68, -0.92, 0.51, 1.0),
    cabinWidthRatio: 0.9,
    roofTaper: 0.86,
    grille: 'trapezoid',
    headlight: 'feline',
    taillight: 'wrap_exec',
    bumper: 'body',
    fender: 'flared',
    sideTrim: 'black_strip',
    exhaust: 'square_dual',
    fogLights: true,
    roofSpoiler: true,
    frontFasciaY: 0.31,
    rearFasciaY: 0.42,
    bevelSize: 0.032,
  },
  'guara-supremo': {
    // Omega (1996) — long imposing executive RWD sedan
    bodyProfile: sedanBody(0.39, 0.39, 0.51, -0.58, 0.56, 0.47),
    cabinProfile: cabin(0.36, 0.02, -0.36, -0.62, 0.5, 1.0),
    cabinWidthRatio: 0.9,
    roofTaper: 0.86,
    grille: 'chrome_slat',
    headlight: 'rect',
    taillight: 'wrap_exec',
    bumper: 'body',
    fender: 'none',
    sideTrim: 'chrome_strip',
    chromeWindowTrim: true,
    fogLights: true,
    exhaust: 'dual',
    frontFasciaY: 0.29,
    rearFasciaY: 0.41,
    bevelSize: 0.036,
  },
  'guara-tempest': {
    // Calibra (1995) — razor-sleek low wedge European coupe
    bodyProfile: [
      { z: -0.98, y: 0.04 },
      { z: 0.96, y: 0.02 },
      { z: 1.0, y: 0.2 },
      { z: 0.94, y: 0.36 },
      { z: 0.38, y: 0.5 },
      { z: -0.68, y: 0.58 },
      { z: -0.98, y: 0.52 },
      { z: -1.0, y: 0.24 },
    ],
    cabinProfile: cabin(0.35, -0.04, -0.42, -0.86, 0.49, 1.0),
    cabinWidthRatio: 0.86,
    roofTaper: 0.82,
    frontTaper: 0.9,
    grille: 'slit',
    headlight: 'slim',
    taillight: 'full_bar',
    bumper: 'body',
    fender: 'none',
    sideTrim: 'none',
    fogLights: true,
    exhaust: 'dual',
    frontFasciaY: 0.26,
    rearFasciaY: 0.42,
    bevelSize: 0.04,
  },
  'guara-vektor-rs': {
    // Vectra GSI (1994) — sporty Euro sedan-coupe with crisp wing/lip
    bodyProfile: sedanBody(0.38, 0.4, 0.5, -0.62, 0.57, 0.49),
    cabinProfile: cabin(0.38, 0.03, -0.36, -0.64, 0.49, 1.0),
    cabinWidthRatio: 0.88,
    roofTaper: 0.84,
    grille: 'slit',
    headlight: 'slim',
    taillight: 'wrap_exec',
    bumper: 'splitter',
    fender: 'flared',
    sideTrim: 'black_strip',
    chromeWindowTrim: true,
    fogLights: true,
    deckLip: true,
    exhaust: 'square_dual',
    frontFasciaY: 0.28,
    rearFasciaY: 0.42,
    bevelSize: 0.032,
  },
  'guara-imperador': {
    // Opala Diplomata (1985) — iconic Brazilian classic muscle executive
    bodyProfile: [
      { z: -0.98, y: 0.05 },
      { z: 0.98, y: 0.04 },
      { z: 1.0, y: 0.24 },
      { z: 0.97, y: 0.44 },
      { z: 0.26, y: 0.5 },
      { z: -0.46, y: 0.52 },
      { z: -0.98, y: 0.47 },
      { z: -1.0, y: 0.26 },
    ],
    cabinProfile: cabin(0.26, 0.0, -0.34, -0.58, 0.48, 1.0),
    cabinWidthRatio: 0.9,
    roofTaper: 0.86,
    grille: 'egg_crate',
    headlight: 'quad_round',
    taillight: 'round_quad',
    bumper: 'chrome',
    fender: 'none',
    sideTrim: 'chrome_strip',
    chromeWindowTrim: true,
    exhaust: 'dual',
    frontFasciaY: 0.31,
    rearFasciaY: 0.37,
    bevelSize: 0.022,
  },
  'guara-cheva': {
    // Chevette (1986) — classic Brazilian boxy RWD compact sedan
    bodyProfile: sedanBody(0.4, 0.42, 0.5, -0.58, 0.54, 0.46),
    cabinProfile: cabin(0.38, 0.08, -0.36, -0.62, 0.49, 1.0),
    cabinWidthRatio: 0.9,
    roofTaper: 0.86,
    grille: 'rect_slat',
    headlight: 'rect',
    taillight: 'rect_wide',
    bumper: 'dark',
    fender: 'none',
    sideTrim: 'black_strip',
    exhaust: 'single',
    frontFasciaY: 0.3,
    rearFasciaY: 0.37,
    bevelSize: 0.022,
  },
  'guara-monzera': {
    // Monza S/R (1988) — iconic 80s fastback hatch-sedan with rear spoiler
    bodyProfile: hatchBody(0.38, 0.4, 0.5, 0.55, -0.94, 0.48),
    cabinProfile: cabin(0.38, 0.04, -0.58, -0.9, 0.49, 1.0),
    cabinWidthRatio: 0.89,
    roofTaper: 0.85,
    grille: 'slit',
    headlight: 'rect',
    taillight: 'full_bar',
    bumper: 'dark',
    fender: 'flared',
    sideTrim: 'black_strip',
    deckLip: true,
    fogLights: true,
    exhaust: 'dual',
    frontFasciaY: 0.28,
    rearFasciaY: 0.41,
    bevelSize: 0.024,
  },

  // ================= VOLKER MOTOREN (VOLKSWAGEN) =================
  'volker-foot': {
    // Gol G3 (2002) — crisp Brazilian compact hatch
    bodyProfile: hatchBody(0.44, 0.42, 0.54, 0.57, -0.95, 0.45),
    cabinProfile: cabin(0.4, 0.06, -0.72, -0.92, 0.52, 1.0),
    cabinWidthRatio: 0.91,
    roofTaper: 0.86,
    grille: 'rect_slat',
    headlight: 'rect',
    taillight: 'trapezoid',
    bumper: 'body',
    fender: 'none',
    sideTrim: 'black_strip',
    exhaust: 'single',
    frontFasciaY: 0.33,
    rearFasciaY: 0.42,
    bevelSize: 0.036,
  },
  'volker-tuli': {
    // Polo Classic (1999) — tidy upright German compact sedan
    bodyProfile: sedanBody(0.44, 0.43, 0.53, -0.6, 0.58, 0.5),
    cabinProfile: cabin(0.42, 0.1, -0.34, -0.62, 0.52, 1.0),
    cabinWidthRatio: 0.91,
    roofTaper: 0.87,
    grille: 'rect_slat',
    headlight: 'rect',
    taillight: 'rect_wide',
    bumper: 'body',
    fender: 'none',
    sideTrim: 'black_strip',
    exhaust: 'single',
    frontFasciaY: 0.33,
    rearFasciaY: 0.42,
    bevelSize: 0.03,
  },
  'volker-vertice': {
    // Logus (1996) — sleek angled fastback 2-door sedan
    bodyProfile: sedanBody(0.39, 0.41, 0.5, -0.66, 0.58, 0.51),
    cabinProfile: cabin(0.4, 0.04, -0.4, -0.7, 0.49, 1.0),
    cabinWidthRatio: 0.89,
    roofTaper: 0.85,
    grille: 'slit',
    headlight: 'slim',
    taillight: 'full_bar',
    bumper: 'dark',
    fender: 'none',
    sideTrim: 'black_strip',
    exhaust: 'single',
    deckLip: true,
    frontFasciaY: 0.29,
    rearFasciaY: 0.43,
    bevelSize: 0.028,
  },
  'volker-monarca': {
    // Passat B5 (2000) — unmistakable smooth Bauhaus dome roof executive sedan
    bodyProfile: sedanBody(0.42, 0.42, 0.53, -0.6, 0.56, 0.48),
    cabinProfile: [
      { z: -0.66, y: 0.52 },
      { z: 0.42, y: 0.52 },
      { z: 0.14, y: 0.92 },
      { z: -0.06, y: 1.0 },
      { z: -0.28, y: 0.99 },
      { z: -0.48, y: 0.86 },
    ],
    cabinWidthRatio: 0.9,
    roofTaper: 0.84,
    grille: 'chrome_slat',
    headlight: 'rect',
    taillight: 'wrap_exec',
    bumper: 'body',
    fender: 'none',
    sideTrim: 'chrome_strip',
    chromeWindowTrim: true,
    fogLights: true,
    exhaust: 'dual',
    frontFasciaY: 0.31,
    rearFasciaY: 0.41,
    bevelSize: 0.048,
  },
  'volker-sprint-gte': {
    // Golf GTI Mk3 (1994) — thick C-pillar hot hatch with red GTI grille accent
    bodyProfile: hatchBody(0.43, 0.42, 0.53, 0.57, -0.96, 0.46),
    cabinProfile: cabin(0.4, 0.08, -0.74, -0.92, 0.51, 1.0),
    cabinWidthRatio: 0.91,
    roofTaper: 0.86,
    grille: 'gti_red',
    headlight: 'rect',
    taillight: 'wrap_exec',
    bumper: 'splitter',
    fender: 'cladding',
    sideTrim: 'black_strip',
    thickCPillar: true,
    roofSpoiler: true,
    fogLights: true,
    exhaust: 'dual',
    frontFasciaY: 0.32,
    rearFasciaY: 0.42,
    bevelSize: 0.032,
  },
  'volker-crisolina': {
    // Fusca (1975) — ICONIC Beetle dome + bulbous fenders + running boards!
    bodyProfile: [
      { z: -0.92, y: 0.08 },
      { z: 0.92, y: 0.08 },
      { z: 0.96, y: 0.25 },
      { z: 0.82, y: 0.36 },
      { z: 0.44, y: 0.52 },
      { z: -0.62, y: 0.54 },
      { z: -0.94, y: 0.38 },
      { z: -0.96, y: 0.2 },
    ],
    cabinProfile: [
      { z: -0.64, y: 0.5 },
      { z: 0.42, y: 0.5 },
      { z: 0.18, y: 0.9 },
      { z: -0.06, y: 1.0 },
      { z: -0.34, y: 0.95 },
      { z: -0.58, y: 0.72 },
    ],
    cabinWidthRatio: 0.84,
    roofTaper: 0.72,
    frontTaper: 0.7,
    grille: 'none',
    headlight: 'round',
    taillight: 'vertical_oval',
    bumper: 'chrome',
    fender: 'beetle_bulge',
    sideTrim: 'running_board',
    chromeWindowTrim: true,
    rearLouvers: true,
    exhaust: 'pea_shooter',
    frontFasciaY: 0.32,
    rearFasciaY: 0.32,
    bevelSize: 0.075,
  },
  'volker-cargo': {
    // Kombi (1980) — ICONIC VW Bus tall flat-front two-tone cab-over!
    bodyProfile: [
      { z: -0.98, y: 0.03 },
      { z: 0.98, y: 0.03 },
      { z: 1.0, y: 0.36 },
      { z: 0.98, y: 0.56 },
      { z: -0.98, y: 0.56 },
      { z: -1.0, y: 0.3 },
    ],
    cabinProfile: [
      { z: -0.95, y: 0.54 },
      { z: 0.95, y: 0.54 },
      { z: 0.84, y: 0.96 },
      { z: 0.7, y: 1.0 },
      { z: -0.82, y: 1.0 },
      { z: -0.96, y: 0.9 },
    ],
    cabinWidthRatio: 0.97,
    roofTaper: 0.95,
    grille: 'v_nose',
    headlight: 'round',
    taillight: 'vertical_oval',
    bumper: 'chrome',
    fender: 'none',
    sideTrim: 'chrome_strip',
    twoToneRoof: '#f8fafc',
    chromeWindowTrim: true,
    exhaust: 'single',
    frontFasciaY: 0.25,
    rearFasciaY: 0.25,
    bevelSize: 0.05,
  },
  'volker-soberano': {
    // Santana (1995) — upright classic executive sedan
    bodyProfile: sedanBody(0.41, 0.42, 0.52, -0.58, 0.56, 0.48),
    cabinProfile: cabin(0.4, 0.08, -0.36, -0.6, 0.5, 1.0),
    cabinWidthRatio: 0.91,
    roofTaper: 0.87,
    grille: 'chrome_slat',
    headlight: 'rect',
    taillight: 'rect_wide',
    bumper: 'body',
    fender: 'none',
    sideTrim: 'black_strip',
    chromeWindowTrim: true,
    fogLights: true,
    exhaust: 'single',
    frontFasciaY: 0.3,
    rearFasciaY: 0.4,
    bevelSize: 0.026,
  },
  'volker-alvorada': {
    // VW SP2 (1974) — ultra-low sweeping Brazilian wedge grand tourer
    bodyProfile: [
      { z: -0.98, y: 0.05 },
      { z: 0.96, y: 0.04 },
      { z: 1.0, y: 0.16 },
      { z: 0.93, y: 0.34 },
      { z: 0.36, y: 0.48 },
      { z: -0.82, y: 0.54 },
      { z: -0.98, y: 0.42 },
      { z: -1.0, y: 0.2 },
    ],
    cabinProfile: cabin(0.32, -0.02, -0.38, -0.86, 0.47, 1.0),
    cabinWidthRatio: 0.84,
    roofTaper: 0.78,
    frontTaper: 0.88,
    grille: 'none',
    headlight: 'quad_round',
    taillight: 'full_bar',
    bumper: 'chrome',
    fender: 'none',
    sideTrim: 'chrome_strip',
    rearLouvers: true,
    exhaust: 'dual_center',
    frontFasciaY: 0.24,
    rearFasciaY: 0.38,
    bevelSize: 0.036,
  },

  // ================= NORLAND AUTOMOBILI (FORD) =================
  'norland-kabo': {
    // Ford Ka Mk1 (1998) — unmistakable New Edge egg pod w/ big grey bumper pods!
    bodyProfile: [
      { z: -0.96, y: 0.04 },
      { z: 0.95, y: 0.03 },
      { z: 1.0, y: 0.32 },
      { z: 0.9, y: 0.47 },
      { z: 0.46, y: 0.55 },
      { z: -0.86, y: 0.56 },
      { z: -0.96, y: 0.45 },
      { z: -1.0, y: 0.25 },
    ],
    cabinProfile: [
      { z: -0.88, y: 0.53 },
      { z: 0.44, y: 0.53 },
      { z: 0.08, y: 0.95 },
      { z: -0.28, y: 1.0 },
      { z: -0.66, y: 0.85 },
    ],
    cabinWidthRatio: 0.88,
    roofTaper: 0.82,
    frontTaper: 0.9,
    grille: 'oval',
    headlight: 'triangular',
    taillight: 'vertical',
    bumper: 'pod_grey',
    fender: 'cladding',
    sideTrim: 'none',
    exhaust: 'single',
    frontFasciaY: 0.35,
    rearFasciaY: 0.44,
    bevelSize: 0.068,
  },
  'norland-flor': {
    // Fiesta Mk4/5 (2000) — friendly rounded hatch w/ Ford oval grille
    bodyProfile: hatchBody(0.44, 0.43, 0.54, 0.56, -0.94, 0.45),
    cabinProfile: cabin(0.42, 0.08, -0.7, -0.91, 0.52, 1.0),
    cabinWidthRatio: 0.9,
    roofTaper: 0.85,
    grille: 'oval',
    headlight: 'oval',
    taillight: 'vertical',
    bumper: 'body',
    fender: 'none',
    sideTrim: 'black_strip',
    exhaust: 'single',
    frontFasciaY: 0.33,
    rearFasciaY: 0.42,
    bevelSize: 0.052,
  },
  'norland-convoy': {
    // Escort Zetec (1995) — low sporty 90s hatch w/ XR3 deck spoiler
    bodyProfile: hatchBody(0.39, 0.42, 0.5, 0.55, -0.94, 0.49),
    cabinProfile: cabin(0.4, 0.04, -0.68, -0.88, 0.49, 1.0),
    cabinWidthRatio: 0.89,
    roofTaper: 0.85,
    grille: 'oval',
    headlight: 'slim',
    taillight: 'wrap_exec',
    bumper: 'body',
    fender: 'flared',
    sideTrim: 'black_strip',
    fogLights: true,
    deckLip: true,
    exhaust: 'single',
    frontFasciaY: 0.29,
    rearFasciaY: 0.43,
    bevelSize: 0.038,
  },
  'norland-axis': {
    // Focus Sedan Mk1 (2004) — sharp New Edge geometric sedan w/ triangular lights
    bodyProfile: sedanBody(0.43, 0.42, 0.54, -0.62, 0.59, 0.51),
    cabinProfile: cabin(0.4, 0.04, -0.36, -0.64, 0.52, 1.0),
    cabinWidthRatio: 0.9,
    roofTaper: 0.85,
    grille: 'trapezoid',
    headlight: 'triangular',
    taillight: 'triangular',
    bumper: 'body',
    fender: 'flared',
    sideTrim: 'black_strip',
    fogLights: true,
    exhaust: 'single',
    frontFasciaY: 0.32,
    rearFasciaY: 0.44,
    bevelSize: 0.032,
  },
  'norland-valkir': {
    // Maverick GT (1976) — long-hood fastback V8 Brazilian muscle coupe
    bodyProfile: [
      { z: -0.98, y: 0.05 },
      { z: 0.98, y: 0.04 },
      { z: 1.0, y: 0.22 },
      { z: 0.95, y: 0.42 },
      { z: 0.22, y: 0.5 },
      { z: -0.78, y: 0.55 },
      { z: -0.98, y: 0.46 },
      { z: -1.0, y: 0.24 },
    ],
    cabinProfile: cabin(0.2, -0.06, -0.34, -0.82, 0.48, 1.0),
    cabinWidthRatio: 0.88,
    roofTaper: 0.83,
    grille: 'egg_crate',
    headlight: 'quad_round',
    taillight: 'rect_wide',
    bumper: 'chrome',
    fender: 'flared',
    sideTrim: 'chrome_strip',
    deckLip: true,
    exhaust: 'dual',
    frontFasciaY: 0.3,
    rearFasciaY: 0.39,
    bevelSize: 0.028,
  },

  // ================= RIVELLE VÉHICULES (RENAULT) =================
  'rivelle-lino': {
    // Clio Mk2 (2000) — sloped French hatch + signature dual-slot Renault nose!
    bodyProfile: hatchBody(0.44, 0.42, 0.53, 0.55, -0.92, 0.44),
    cabinProfile: cabin(0.4, 0.06, -0.64, -0.89, 0.51, 1.0),
    cabinWidthRatio: 0.9,
    roofTaper: 0.84,
    frontTaper: 0.91,
    grille: 'dual_slot',
    headlight: 'teardrop',
    taillight: 'vertical',
    bumper: 'body',
    fender: 'none',
    sideTrim: 'black_strip',
    exhaust: 'single',
    frontFasciaY: 0.34,
    rearFasciaY: 0.41,
    bevelSize: 0.056,
  },
  'rivelle-megan': {
    // Mégane Coupé (2000) — sleek compact French sports coupe
    bodyProfile: [
      { z: -0.98, y: 0.04 },
      { z: 0.96, y: 0.02 },
      { z: 1.0, y: 0.24 },
      { z: 0.93, y: 0.41 },
      { z: 0.42, y: 0.52 },
      { z: -0.7, y: 0.58 },
      { z: -0.97, y: 0.51 },
      { z: -1.0, y: 0.25 },
    ],
    cabinProfile: cabin(0.39, 0.03, -0.44, -0.84, 0.51, 1.0),
    cabinWidthRatio: 0.88,
    roofTaper: 0.84,
    frontTaper: 0.91,
    grille: 'dual_slot',
    headlight: 'feline',
    taillight: 'wrap_exec',
    bumper: 'splitter',
    fender: 'flared',
    sideTrim: 'black_strip',
    fogLights: true,
    deckLip: true,
    exhaust: 'dual',
    frontFasciaY: 0.3,
    rearFasciaY: 0.43,
    bevelSize: 0.046,
  },

  // ================= BELLIER VOITURES (PEUGEOT / GURGEL) =================
  'bellier-mini': {
    // Gurgel Supermini (1992) — tiny tall boxy kei-style Brazilian microcar
    bodyProfile: [
      { z: -0.98, y: 0.04 },
      { z: 0.98, y: 0.04 },
      { z: 1.0, y: 0.34 },
      { z: 0.94, y: 0.47 },
      { z: 0.52, y: 0.51 },
      { z: -0.96, y: 0.51 },
      { z: -0.99, y: 0.42 },
    ],
    cabinProfile: cabin(0.5, 0.24, -0.86, -0.96, 0.49, 1.0),
    cabinWidthRatio: 0.95,
    roofTaper: 0.93,
    grille: 'rect_slat',
    headlight: 'rect',
    taillight: 'tiny_square',
    bumper: 'dark',
    fender: 'cladding',
    sideTrim: 'black_strip',
    exhaust: 'single',
    frontFasciaY: 0.32,
    rearFasciaY: 0.32,
    bevelSize: 0.02,
  },
  'bellier-67': {
    // Peugeot 106 (1997) — featherweight low sleek French pocket rocket
    bodyProfile: hatchBody(0.4, 0.42, 0.51, 0.55, -0.96, 0.46),
    cabinProfile: cabin(0.4, 0.06, -0.7, -0.92, 0.5, 1.0),
    cabinWidthRatio: 0.9,
    roofTaper: 0.85,
    grille: 'center_bar',
    headlight: 'feline',
    taillight: 'trapezoid',
    bumper: 'body',
    fender: 'none',
    sideTrim: 'black_strip',
    exhaust: 'single',
    frontFasciaY: 0.3,
    rearFasciaY: 0.41,
    bevelSize: 0.04,
  },
  'bellier-elan': {
    // Peugeot 306 (1999) — crisp Pininfarina sculpted French hatch
    bodyProfile: hatchBody(0.4, 0.41, 0.52, 0.56, -0.96, 0.47),
    cabinProfile: cabin(0.39, 0.04, -0.72, -0.92, 0.5, 1.0),
    cabinWidthRatio: 0.9,
    roofTaper: 0.86,
    grille: 'center_bar',
    headlight: 'feline',
    taillight: 'trapezoid',
    bumper: 'body',
    fender: 'flared',
    sideTrim: 'black_strip',
    fogLights: true,
    roofSpoiler: true,
    exhaust: 'single',
    frontFasciaY: 0.3,
    rearFasciaY: 0.42,
    bevelSize: 0.036,
  },

  // ================= AUSTRINO AUTOMÓVEIS (INDEPENDENTES) =================
  'austrino-cuguar': {
    // Puma GT (1984) — ICONIC low curvy Brazilian fiberglass coupe!
    bodyProfile: [
      { z: -0.96, y: 0.05 },
      { z: 0.94, y: 0.05 },
      { z: 1.0, y: 0.22 },
      { z: 0.88, y: 0.38 },
      { z: 0.36, y: 0.52 },
      { z: -0.8, y: 0.56 },
      { z: -0.98, y: 0.48 },
      { z: -1.0, y: 0.24 },
    ],
    cabinProfile: cabin(0.34, 0.02, -0.28, -0.82, 0.5, 1.0),
    cabinWidthRatio: 0.84,
    roofTaper: 0.78,
    frontTaper: 0.82,
    grille: 'none',
    headlight: 'faired_round',
    taillight: 'round_twin',
    bumper: 'chrome',
    fender: 'beetle_bulge',
    sideTrim: 'none',
    chromeWindowTrim: true,
    rearLouvers: true,
    exhaust: 'dual_center',
    frontFasciaY: 0.28,
    rearFasciaY: 0.38,
    bevelSize: 0.065,
  },
  'austrino-boreal-s': {
    // Bianco S (1975) — razor-low 70s wedge GT w/ pop-up pods & quad round tails
    bodyProfile: [
      { z: -0.98, y: 0.05 },
      { z: 0.96, y: 0.04 },
      { z: 1.0, y: 0.16 },
      { z: 0.92, y: 0.34 },
      { z: 0.38, y: 0.49 },
      { z: -0.9, y: 0.56 },
      { z: -1.0, y: 0.38 },
      { z: -1.0, y: 0.2 },
    ],
    cabinProfile: cabin(0.36, -0.02, -0.32, -0.88, 0.48, 1.0),
    cabinWidthRatio: 0.82,
    roofTaper: 0.75,
    frontTaper: 0.88,
    grille: 'wide_intake',
    headlight: 'popup_pod',
    taillight: 'round_quad',
    bumper: 'body',
    fender: 'flared',
    sideTrim: 'none',
    rearLouvers: true,
    exhaust: 'dual',
    frontFasciaY: 0.22,
    rearFasciaY: 0.42,
    bevelSize: 0.048,
  },
  'austrino-lobia': {
    // Lobini H1 (2003) — Brazilian mid-engine supercar w/ side scoops & diffuser!
    bodyProfile: [
      { z: -0.98, y: 0.03 },
      { z: 0.98, y: 0.02 },
      { z: 1.0, y: 0.16 },
      { z: 0.93, y: 0.32 },
      { z: 0.46, y: 0.49 },
      { z: -0.74, y: 0.62 },
      { z: -0.98, y: 0.54 },
      { z: -1.0, y: 0.2 },
    ],
    cabinProfile: cabin(0.44, 0.06, -0.28, -0.68, 0.48, 1.0),
    cabinWidthRatio: 0.8,
    roofTaper: 0.74,
    frontTaper: 0.88,
    grille: 'wide_intake',
    headlight: 'projector_twin',
    taillight: 'round_quad',
    bumper: 'splitter',
    fender: 'side_scoop',
    sideTrim: 'none',
    fogLights: true,
    rearLouvers: true,
    exhaust: 'dual_center',
    frontFasciaY: 0.24,
    rearFasciaY: 0.44,
    bevelSize: 0.055,
  },
};

export function getCarBlueprint(spec: VehicleSpec): CarBlueprint {
  const exact = BLUEPRINTS[spec.id];
  if (exact) return exact;
  // Safe archetype fallback for any future vehicle
  switch (spec.archetype) {
    case 'van':
      return BLUEPRINTS['volker-cargo'];
    case 'beetle':
      return BLUEPRINTS['volker-crisolina'];
    case 'supercar':
      return BLUEPRINTS['austrino-lobia'];
    case 'coupe':
      return BLUEPRINTS['guara-tempest'];
    case 'compact_box':
      return BLUEPRINTS['fiamma-vitta'];
    case 'hatch_hot':
      return BLUEPRINTS['guara-astrikos'];
    case 'sedan_classic':
      return BLUEPRINTS['guara-imperador'];
    case 'sedan_modern':
      return BLUEPRINTS['guara-supremo'];
    default:
      return BLUEPRINTS['guara-brisa'];
  }
}
