type Rgb = readonly [number, number, number];

export interface Flavour {
  readonly id: string;
  readonly name: string;
  /** CSS colour */
  readonly swatch: string;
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
  { id: "strawberry", name: "Strawberry", swatch: "#d8162f", absorb: [0.4, 2.9, 2.15], scatter: [0.22, 0.05, 0.05], haze: 0.5, anisotropy: 0.55 },
  { id: "lime", name: "Lime", swatch: "#5fb81e", absorb: [0.74, 0.25, 2.4], scatter: [0.1, 0.17, 0.05], haze: 0.45, anisotropy: 0.55 },
  { id: "orange", name: "Orange", swatch: "#f57c0a", absorb: [0.09, 0.72, 3.4], scatter: [0.2, 0.09, 0.03], haze: 0.6, anisotropy: 0.5 },
  { id: "blueberry", name: "Blueberry", swatch: "#4b3ab8", absorb: [0.98, 1.9, 0.42], scatter: [0.07, 0.06, 0.18], haze: 0.5, anisotropy: 0.55 },
  { id: "lychee", name: "Lychee milk", swatch: "#f4ece2", absorb: [0.05, 0.24, 0.27], scatter: [4.2, 3.9, 4.0], haze: 3, anisotropy: 0.35 },
  { id: "cola", name: "Cola", swatch: "#5a230c", absorb: [0.55, 1.7, 3.8], scatter: [0.09, 0.05, 0.02], haze: 0.4, anisotropy: 0.6 },
  { id: "glass", name: "Clear", swatch: "#dfe9ec", absorb: [0.10, 0.05, 0.045], scatter: [0.05, 0.05, 0.05], haze: 0.2, anisotropy: 0.6 },
  { id: "rose", name: "Rose", swatch: "#f0a9b8", absorb: [0.03, 0.44, 0.22], scatter: [0.05, 0.05, 0.05], haze: 0.2, anisotropy: 0.6 },
  { id: "mint", name: "Mint", swatch: "#9fdcc4", absorb: [0.48, 0.05, 0.20], scatter: [0.05, 0.05, 0.05], haze: 0.2, anisotropy: 0.6 },
  { id: "lilac", name: "Lilac", swatch: "#b9aee6", absorb: [0.22, 0.42, 0.03], scatter: [0.05, 0.05, 0.05], haze: 0.2, anisotropy: 0.6 },
  { id: "sea", name: "Sea", swatch: "#8fcfe0", absorb: [0.60, 0.13, 0.04], scatter: [0.05, 0.05, 0.05], haze: 0.2, anisotropy: 0.6 },
  { id: "smoke", name: "Smoke", swatch: "#8f8a86", absorb: [0.30, 0.32, 0.36], scatter: [0.05, 0.05, 0.05], haze: 0.2, anisotropy: 0.6 },
];

export function flavourIndex({ id }: Flavour): number {
  const index = FLAVOURS.findIndex((flavour) => flavour.id === id);
  if (index < 0) throw new Error(`Unknown flavour: ${id}`);
  return index;
}
