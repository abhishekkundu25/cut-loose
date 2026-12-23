type Rgb = readonly [number, number, number];

export interface Flavour {
  readonly id: string;
  /** CSS colour */
  readonly swatch: string;
  /** The colour of a light that comes from it, as the screen shows it. */
  readonly glow: Rgb;
  /** Absorption and scattering on a way as long as a whole jelly at rest is wide from its middle, linear rgb. */
  readonly absorb: Rgb;
  readonly scatter: Rgb;
  /** Blur of what is seen through it, in mip levels. */
  readonly haze: number;
  /** Forward scattering, 0 to 1. */
  readonly anisotropy: number;
}

/** What a jelly can be made of. */
export const FLAVOURS: readonly Flavour[] = [
  { id: "strawberry", swatch: "#d8162f", glow: [1, 0.24, 0.30], absorb: [0.4, 2.9, 2.15], scatter: [0.22, 0.05, 0.05], haze: 0.5, anisotropy: 0.55 },
  { id: "lime", swatch: "#5fb81e", glow: [0.62, 0.96, 0.24], absorb: [0.74, 0.25, 2.4], scatter: [0.1, 0.17, 0.05], haze: 0.45, anisotropy: 0.55 },
  { id: "orange", swatch: "#f57c0a", glow: [1, 0.58, 0.14], absorb: [0.09, 0.72, 3.4], scatter: [0.2, 0.09, 0.03], haze: 0.6, anisotropy: 0.5 },
  { id: "blueberry", swatch: "#4b3ab8", glow: [0.54, 0.44, 1], absorb: [0.98, 1.9, 0.42], scatter: [0.07, 0.06, 0.18], haze: 0.5, anisotropy: 0.55 },
  { id: "lychee", swatch: "#f4ece2", glow: [1, 0.94, 0.88], absorb: [0.05, 0.24, 0.27], scatter: [4.2, 3.9, 4.0], haze: 3, anisotropy: 0.35 },
  { id: "cola", swatch: "#5a230c", glow: [0.88, 0.45, 0.20], absorb: [0.55, 1.7, 3.8], scatter: [0.09, 0.05, 0.02], haze: 0.4, anisotropy: 0.6 },
];

export function flavourIndex({ id }: Flavour): number {
  const index = FLAVOURS.findIndex((flavour) => flavour.id === id);
  if (index < 0) throw new Error(`Unknown flavour: ${id}`);
  return index;
}
