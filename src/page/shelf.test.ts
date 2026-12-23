import { expect, it } from "vitest";
import { FLAVOURS } from "../render/flavours.ts";
import { JELLIES } from "../rules/tuning.ts";

it("has a place for each jelly that the rules deal out", () => {
  expect(new Set(FLAVOURS.map(({ id }) => id))).toEqual(new Set(JELLIES));
});
