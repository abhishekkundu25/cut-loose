import { describe, expect, it } from "vitest";
import { readSettings, safely, writeSettings, type Store } from "./settings.ts";

const memory = (start: Record<string, string> = {}): Store => {
  const all = new Map(Object.entries(start));
  return { getItem: (key) => all.get(key) ?? null, setItem: (key, text) => void all.set(key, text) };
};

describe("settings", () => {
  it("come back as they were left", () => {
    const store = memory(), keep = safely(() => store), wanted = { music: 0.3, effects: 0, muted: true, calm: true, buzz: false };
    writeSettings(keep, wanted);
    expect(readSettings(keep, false)).toEqual(wanted);
  });

  it("are the usual ones without a storage, and with nonsense in it", () => {
    const usual = { music: 0.8, effects: 1, muted: false, calm: false, buzz: true };
    const forbidden = safely(() => { throw new Error("no"); });
    writeSettings(forbidden, usual);
    expect(readSettings(forbidden, false)).toEqual(usual);
    for (const text of ["", "null", "[1]", "{", '{"music":7,"effects":"loud","muted":1}']) expect(readSettings(safely(() => memory({ "cut-loose.settings": text })), false)).toEqual(usual);
  });

  it("begin with less movement for whom the device asks for that, and quiet for who had turned the sound off before there were settings", () => {
    expect(readSettings(safely(() => memory()), true).calm).toBe(true);
    expect(readSettings(safely(() => memory({ "cut-loose.muted": "yes" })), false).muted).toBe(true);
  });
});
