type Rgb = readonly [number, number, number];

/** What light meets on a way as long as a whole jelly at rest is wide from its middle: how much is taken, and how much is thrown back. Linear rgb. */
interface Dye {
  readonly absorb: Rgb;
  readonly scatter: Rgb;
}

/** The pictures of slices that there are. slices.frag.glsl has the same numbers. */
const SLICES = { strawberry: 0, melon: 1, kiwi: 2, orange: 3, dragon: 4, rainbow: 5, marble: 6, galaxy: 7, mint: 8, lollipop: 9, egg: 10, soda: 11, duo: 12 } as const;

export interface Flavour {
  /** Its name in the contract. */
  readonly id: string;
  /** CSS colour */
  readonly swatch: string;
  /** The colour of a light that comes from it, as the screen shows it. */
  readonly glow: Rgb;
  /** The colours of its drops, as the screen shows them. */
  readonly juice: readonly Rgb[];
  /** Its slice, and the four dyes of which that is painted. */
  readonly slice: number;
  readonly dyes: readonly [Dye, Dye, Dye, Dye];
  /** Blur of what is seen through it, in mip levels. */
  readonly haze: number;
  /** Forward scattering, 0 to 1. */
  readonly anisotropy: number;
  /** Parts of the cells inside that hold a bubble, and a flake of gold. Both together are at most 1. */
  readonly bubbles: number;
  readonly flakes: number;
}

const dye = (absorb: Rgb, scatter: Rgb): Dye => ({ absorb, scatter });
const CREAM = dye([0.08, 0.2, 0.42], [4.6, 4.4, 4.0]), BLACK = dye([26, 26, 26], [0.25, 0.2, 0.22]);

/** What a jelly can be made of. A run has another one each time. */
export const FLAVOURS: readonly Flavour[] = [
  {
    id: "melon", slice: SLICES.melon, swatch: "#e8334a", glow: [1, 0.26, 0.32], juice: [[1, 0.24, 0.30], [1, 0.24, 0.30], [1, 0.36, 0.38], [0.36, 0.86, 0.30]], haze: 1.2, anisotropy: 0.4, bubbles: 0, flakes: 0,
    dyes: [dye([0.12, 2.7, 1.9], [1.5, 0.22, 0.22]), dye([0.35, 0.18, 0.6], [3.4, 3.8, 2.6]), dye([6, 0.9, 7], [1.2, 5, 0.8]), BLACK],
  },
  {
    id: "kiwi", slice: SLICES.kiwi, swatch: "#86b81f", glow: [0.54, 0.88, 0.16], juice: [[0.60, 0.92, 0.20], [0.74, 0.98, 0.34]], haze: 1.2, anisotropy: 0.4, bubbles: 0, flakes: 0,
    dyes: [dye([1.15, 0.22, 3.0], [0.75, 1.9, 0.12]), dye([0.2, 0.16, 0.8], [3.4, 3.5, 2.2]), dye([5, 8.5, 15], [6, 3.7, 1.6]), BLACK],
  },
  {
    id: "orange", slice: SLICES.orange, swatch: "#ff8a14", glow: [1, 0.54, 0.10], juice: [[1, 0.58, 0.10], [1, 0.70, 0.22]], haze: 1.0, anisotropy: 0.4, bubbles: 0, flakes: 0,
    dyes: [dye([0.03, 1.1, 6], [3.4, 1.25, 0.05]), dye([0.08, 0.22, 0.6], [6, 5.4, 4.0]), dye([0.05, 2.0, 14], [8, 3.2, 0.10]), dye([0.02, 0.6, 5], [3.8, 1.9, 0.08])],
  },
  {
    id: "dragon", slice: SLICES.dragon, swatch: "#e5207c", glow: [1, 0.34, 0.68], juice: [[1, 0.26, 0.60], [1, 0.92, 0.96]], haze: 1.6, anisotropy: 0.35, bubbles: 0, flakes: 0,
    dyes: [dye([0.12, 0.16, 0.14], [3.0, 2.9, 3.0]), dye([0.1, 1.6, 0.6], [2.6, 0.9, 1.9]), dye([0.2, 9, 2.4], [6, 0.2, 2.2]), BLACK],
  },
  {
    id: "rainbow", slice: SLICES.rainbow, swatch: "#e8457a", glow: [1, 0.50, 0.62], juice: [[1, 0.24, 0.26], [1, 0.62, 0.12], [1, 0.88, 0.20], [0.40, 0.90, 0.30], [0.16, 0.78, 0.92], [0.62, 0.40, 1]], haze: 0.5, anisotropy: 0.5, bubbles: 0.12, flakes: 0,
    dyes: [dye([0.25, 3.0, 2.6], [0.75, 0.07, 0.07]), dye([0.06, 0.28, 3.2], [0.8, 0.62, 0.05]), dye([2.8, 0.3, 0.5], [0.05, 0.62, 0.6]), dye([1.0, 2.7, 0.35], [0.32, 0.08, 0.75])],
  },
  {
    id: "marble", slice: SLICES.marble, swatch: "#d52447", glow: [1, 0.42, 0.56], juice: [[0.92, 0.12, 0.30], [1, 0.90, 0.86]], haze: 1, anisotropy: 0.45, bubbles: 0, flakes: 0,
    dyes: [dye([0.2, 3.6, 2.0], [2.0, 0.08, 0.30]), CREAM, dye([0.06, 1.1, 0.6], [4.2, 1.6, 2.0]), BLACK],
  },
  {
    id: "galaxy", slice: SLICES.galaxy, swatch: "#5a3cff", glow: [0.62, 0.46, 1], juice: [[0.42, 0.30, 1], [0.76, 0.36, 1], [0.30, 0.86, 1]], haze: 0.4, anisotropy: 0.55, bubbles: 0, flakes: 0.8,
    dyes: [dye([2.2, 1.9, 0.28], [0.08, 0.12, 0.85]), dye([0.7, 2.2, 0.25], [0.6, 0.12, 1.0]), dye([2.4, 0.35, 0.3], [0.08, 1.3, 1.6]), dye([0.5, 0.25, 0.02], [2.4, 3.2, 4.6])],
  },
  {
    id: "mint", slice: SLICES.mint, swatch: "#53d6ae", glow: [0.26, 0.86, 0.64], juice: [[0.46, 0.98, 0.80], [0.46, 0.98, 0.80], [0.36, 0.20, 0.13]], haze: 2, anisotropy: 0.4, bubbles: 0, flakes: 0,
    dyes: [dye([1.0, 0.12, 0.38], [1.0, 2.6, 2.0]), CREAM, dye([5, 11, 18], [0.7, 0.3, 0.16]), BLACK],
  },
  {
    id: "lollipop", slice: SLICES.lollipop, swatch: "#ff5fa8", glow: [1, 0.50, 0.80], juice: [[1, 0.36, 0.68], [1, 0.95, 0.97], [0.30, 0.76, 1]], haze: 1, anisotropy: 0.45, bubbles: 0, flakes: 0,
    dyes: [dye([0.08, 2.2, 0.75], [1.7, 0.25, 0.9]), CREAM, dye([2.4, 0.5, 0.06], [0.3, 1.3, 2.4]), BLACK],
  },
  {
    id: "egg", slice: SLICES.egg, swatch: "#ffc21c", glow: [1, 0.74, 0.18], juice: [[1, 0.76, 0.10], [1, 0.97, 0.90]], haze: 2.4, anisotropy: 0.35, bubbles: 0, flakes: 0,
    dyes: [dye([0.05, 0.10, 0.16], [3.8, 3.7, 3.5]), dye([0.01, 0.66, 9], [9, 4.8, 0.05]), dye([0.03, 0.35, 2.4], [5, 3.8, 1.0]), BLACK],
  },
  {
    id: "soda", slice: SLICES.soda, swatch: "#27b8f0", glow: [0.18, 0.68, 1], juice: [[0.32, 0.84, 1], [0.62, 0.95, 1]], haze: 0.3, anisotropy: 0.6, bubbles: 0.85, flakes: 0,
    dyes: [dye([2.1, 0.42, 0.10], [0.06, 0.34, 0.62]), dye([0.7, 0.10, 0.05], [0.3, 0.7, 0.8]), CREAM, BLACK],
  },
  {
    id: "duo", slice: SLICES.duo, swatch: "#b6e02a", glow: [0.64, 0.92, 0.18], juice: [[0.68, 0.96, 0.18], [1, 0.22, 0.52]], haze: 0.5, anisotropy: 0.5, bubbles: 0.1, flakes: 0,
    dyes: [dye([0.62, 0.14, 2.6], [0.62, 0.95, 0.06]), dye([0.12, 2.6, 0.95], [1.0, 0.08, 0.42]), CREAM, BLACK],
  },
  {
    id: "strawberry", slice: SLICES.strawberry, swatch: "#d8162f", glow: [1, 0.24, 0.30], juice: [[0.95, 0.10, 0.18], [1, 0.34, 0.36]], haze: 0.8, anisotropy: 0.5, bubbles: 0.14, flakes: 0,
    dyes: [dye([0.3, 2.9, 2.15], [0.6, 0.07, 0.07]), dye([0.06, 0.55, 0.42], [4.4, 2.7, 2.5]), dye([0.5, 6, 4.6], [1.3, 0.04, 0.05]), dye([0.05, 0.7, 6], [12, 7.0, 0.6])],
  },
];

export function flavourIndex({ id }: Flavour): number {
  const index = FLAVOURS.findIndex((flavour) => flavour.id === id);
  if (index < 0) throw new Error(`Unknown flavour: ${id}`);
  return index;
}
