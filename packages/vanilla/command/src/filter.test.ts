import { describe, expect, it } from "vitest";
import { exactScore, fuzzyScore, normalizeText } from "./filter.js";

describe("normalizeText", () => {
  it("normalizes case, accents and outer whitespace", () =>
    expect(normalizeText("  ÁÉ ñ ")).toBe("ae n"));

  it("collapses inner whitespace", () =>
    expect(normalizeText("New\n   File\t menu")).toBe("new file menu"));
});

describe("fuzzyScore", () => {
  it.each([
    ["Creación", "creacion"],
    ["New File", "nf"],
    ["New File", "  NEW "],
    ["New File", "new  file"],
    ["C++ (beta)", "+ ("],
    ["🚀 Deploy", "🚀"],
  ])("fuzzy matches %s with %j", (text, query) =>
    expect(fuzzyScore(text, query)).toBeGreaterThan(0),
  );

  it.each([
    ["New File", "fn"],
    ["New File", "newx"],
    ["New File", "file new"],
    ["", "a"],
  ])("fuzzy rejects %s with %j", (text, query) => expect(fuzzyScore(text, query)).toBe(0));

  it.each([
    ["set", "Settings", "Reset"], // word start
    ["set", "Reset", "Resent"], // contiguous run, all else equal
    ["nf", "New File", "Info"], // two word starts
    ["nf", "Info New File", "Info"], // best alignment, not the first one
    ["file", "File menu", "Open recent file"], // earlier
    ["new file", "New File", "Newfile"], // a typed space continues the run
  ])("ranks %j: %s above %s", (query, better, worse) =>
    expect(fuzzyScore(better, query)).toBeGreaterThan(fuzzyScore(worse, query)),
  );
});

describe("exactScore", () => {
  it("exact requires a contiguous substring", () => {
    expect(exactScore("New File", "w f")).toBeGreaterThan(0);
    expect(exactScore("New File", "nf")).toBe(0);
  });

  it.each([
    ["C++ (beta)", "+ ("],
    ["🚀 Deploy", "🚀"],
  ])("exact matches %s with %j literally", (text, query) => {
    expect(exactScore(text, query)).toBeGreaterThan(0);
    expect(exactScore("Cc beta", query)).toBe(0);
  });

  it("exact ignores line breaks and indentation in the text", () =>
    expect(exactScore("New\n   File", "new file")).toBeGreaterThan(0));

  it("exact gives every match the same score", () =>
    expect(exactScore("Settings", "set")).toBe(exactScore("Reset", "set")));
});

describe("empty query", () => {
  it.each(["", "   "])("matches any text with %j", (query) => {
    expect(fuzzyScore("New File", query)).toBeGreaterThan(0);
    expect(fuzzyScore("", query)).toBeGreaterThan(0);
    expect(exactScore("New File", query)).toBeGreaterThan(0);
    expect(exactScore("", query)).toBeGreaterThan(0);
  });
});
