/** Deals all of a list in a random order, and then all of it again, but never the same one twice running. */
export function dealer<T>(all: readonly T[], random: () => number = Math.random): () => T {
  let left: readonly T[] = [], last: T | undefined;
  return () => {
    if (left.length === 0) left = all;
    const free = left.length > 1 ? left.filter((one) => one !== last) : left, one = free[Math.floor(random() * free.length)]!;
    left = left.filter((other) => other !== one);
    return (last = one);
  };
}
