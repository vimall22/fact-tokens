import { describe, expect, it } from "vitest";
import { checkProse } from "../src/index.js";
import { expectRejected, storeFacts } from "./helpers.js";

describe("digits outside tokens", () => {
  it.each([
    ["ASCII digits", "Order 5 boxes."],
    ["a date", "Due 4 Dec 2026."],
    ["a label and a count", "Count 3."],
    ["a decimal", "It costs 12.50."],
    ["a digit inside a word", "Use the B2 shelf."],
    ["fullwidth digits", "An order ２."],
    ["Arabic-Indic digits", "Order ٣ boxes."],
    ["Extended Arabic-Indic digits", "Order ۳ boxes."],
    ["Devanagari digits", "Order ३ boxes."],
    ["Thai digits", "Order ๓ boxes."],
    ["a superscript", "Floor space in m²."],
    ["a vulgar fraction", "Allow ½ a day."],
    ["a Roman numeral character", "See chapter Ⅻ."],
    ["a circled number", "Step ③ is late."],
    ["the ideographic zero", "仓库〇号。"],
  ])("rejects %s: %s", (_name, text) => {
    expectRejected(text, "digits");
  });

  it("names the digits it found", () => {
    expect(() => checkProse("Order ２ boxes by day ٣.", storeFacts())).toThrow("Digits outside fact tokens: ２, ٣.");
  });

  it("does not see digits inside a token's id", () => {
    expect(checkProse("{f1} left.", storeFacts())).toBe("14 tins left.");
  });

  it("rejects a token written in fullwidth characters, which is not a token", () => {
    expectRejected("Order ｛ｆ１｝ today.", "digits");
  });
});
