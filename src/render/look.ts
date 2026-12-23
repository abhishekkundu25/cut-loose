import type { Flavour } from "./flavours";

/** What a jelly is made of. */
export interface Look {
  readonly flavour: Flavour;
  /** It was cut off and given up. Its light goes out, so that nobody takes it for the one that is played. */
  readonly isLost?: boolean;
}
