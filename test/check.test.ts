import { describe, expect, it } from "vitest";
import { FactTokenError, Facts, checkProse } from "../src/index.js";
import { expectRejected, expectUnchanged, problemsIn, storeFacts } from "./helpers.js";

describe("filling tokens", () => {
  it("fills money, dates and counts", () => {
    const facts = storeFacts();
    expect(checkProse("Order {f2} by {f3}: only {f1} are left.", facts)).toBe(
      "Order USD 1,240.50 by May 4, 2027: only 14 tins are left.",
    );
  });

  it("returns a string for a string and an array for an array", () => {
    const facts = storeFacts();
    expect(checkProse("{f1} left.", facts)).toBe("14 tins left.");
    expect(checkProse(["{f1} left.", "Due {f3}."], facts)).toEqual(["14 tins left.", "Due May 4, 2027."]);
    expect(checkProse([], facts)).toEqual([]);
  });

  it("fills the same token every time it appears", () => {
    expect(checkProse("{f1} today, {f1} tomorrow.", storeFacts())).toBe("14 tins today, 14 tins tomorrow.");
  });

  it("drops a lead word that the sentence already says", () => {
    const facts = new Facts();
    const total = facts.add("Restock order total", "about USD 230");
    expect(checkProse(`About {${total.id}} is due.`, facts)).toBe("About USD 230 is due.");
    expect(checkProse(`It comes to about {${total.id}}.`, facts)).toBe("It comes to about USD 230.");
  });

  it("drops a repeated word only when whitespace follows it in both the text and the display", () => {
    const facts = new Facts();
    const single = facts.add("Status word", "about");
    expect(checkProse(`It is about {${single.id}}.`, facts)).toBe("It is about about.");
  });

  it("keeps the lead word when the sentence says something else", () => {
    const facts = new Facts();
    const total = facts.add("Restock order total", "about USD 230");
    expect(checkProse(`Allow {${total.id}}.`, facts)).toBe("Allow about USD 230.");
    expect(checkProse(`{${total.id}} is due.`, facts)).toBe("about USD 230 is due.");
  });

  it("inserts a display as plain text, even one that looks like a token", () => {
    const facts = new Facts();
    const odd = facts.add("A label written as a token", "{f2}");
    facts.add("Hidden figure", "999");
    expect(checkProse(`See {${odd.id}}.`, facts)).toBe("See {f2}.");
  });

  it("allows digits inside a display: the display is yours, not the model's", () => {
    const facts = new Facts();
    const working = facts.add("Unit cost working", "USD 6 × 2 kg = USD 12");
    expect(checkProse(`The working is {${working.id}}.`, facts)).toBe("The working is USD 6 × 2 kg = USD 12.");
  });

  it("passes text with no tokens and no figures unchanged", () => {
    expectUnchanged("Approve the restock before the weekend.");
    expectUnchanged("");
  });
});

describe("token problems", () => {
  it("rejects a token for a fact that does not exist", () => {
    expect(() => checkProse("{f99} are late.", storeFacts())).toThrow("Unknown fact {f99}.");
    expect(() => checkProse("{f1} are late.", new Facts())).toThrow("Unknown fact {f1}.");
  });

  it.each(["{ f1 } left.", "{f0} left.", "{F1} left.", "{f01} left.", "{fact1} left.", "{f1 left.", "f1} left.", "{{f1}} left.", "{} left."])(
    "rejects a malformed placeholder in %s",
    (text) => {
      expectRejected(text, "malformed-token");
    },
  );

  it("rejects two tokens with nothing between them, which would read as one figure", () => {
    expectRejected("Order {f1}{f2} today.", "touching-tokens");
  });

  it.each([
    ["a decimal point", "Order {f1}.{f4} today."],
    ["a thousands comma", "Order {f1},{f4} today."],
    ["a colon, as in a time", "Deliver at {f1}:{f4} today."],
    ["a hyphen, as in a range", "Order {f1}-{f4} today."],
    ["an en dash, as in a range", "Order {f1}–{f4} today."],
    ["an apostrophe, as a thousands mark", "Order {f1}'{f4} today."],
  ])("rejects two tokens joined by %s: %s", (_name, text) => {
    expectRejected(text, "touching-tokens");
  });

  it("accepts a list of tokens with a comma and a space", () => {
    const facts = storeFacts();
    expect(checkProse("{f1}, {f2} and {f3}", facts)).toBe("14 tins, USD 1,240.50 and May 4, 2027");
    expect(checkProse("{f1}; {f2}", facts)).toBe("14 tins; USD 1,240.50");
    expect(checkProse("{f1}: {f2}", facts)).toBe("14 tins: USD 1,240.50");
  });

  it("accepts two tokens with a space, a word or punctuation between them", () => {
    const facts = storeFacts();
    expect(checkProse("{f1}, {f2}", facts)).toBe("14 tins, USD 1,240.50");
    expect(checkProse("{f1} and {f2}", facts)).toBe("14 tins and USD 1,240.50");
    expect(checkProse("{f3} {f1}", facts)).toBe("May 4, 2027 14 tins");
  });

  it("accepts common Markdown around a token", () => {
    const facts = storeFacts();
    expect(checkProse("- {f1} are left.\n- {f2} is due.", facts)).toBe("- 14 tins are left.\n- USD 1,240.50 is due.");
    expect(checkProse("* {f1} are left.", facts)).toBe("* 14 tins are left.");
    expect(checkProse("Only **{f1}** are left.", facts)).toBe("Only **14 tins** are left.");
    expect(checkProse("Only _{f1}_ ({f4}) are left.", facts)).toBe("Only _14 tins_ (12%) are left.");
  });

  it("accepts a possessive after a token", () => {
    const facts = new Facts();
    const supplier = facts.add("Slowest supplier", "the north warehouse");
    expect(checkProse(`{${supplier.id}}'s reply is late.`, facts)).toBe("the north warehouse's reply is late.");
  });
});

describe("the maxFacts limit", () => {
  it("counts distinct facts, not citations", () => {
    expect(problemsIn("{f1} and {f1} and {f1}", storeFacts(), 1)).toEqual([]);
    expect(problemsIn("{f1} and {f2}", storeFacts(), 1)).toEqual(["too-many-facts"]);
  });

  it("counts facts, not the digits inside one display", () => {
    const facts = new Facts();
    const working = facts.add("Unit cost working", "USD 6 × 2 kg = USD 12");
    expect(problemsIn(`{${working.id}}`, facts, 1)).toEqual([]);
  });

  it("counts across every part of the answer", () => {
    expect(problemsIn(["{f1} left.", "Due {f3}."], storeFacts(), 2)).toEqual([]);
    expect(problemsIn(["{f1} left.", "Due {f3}.", "Total {f2}."], storeFacts(), 2)).toEqual(["too-many-facts"]);
  });

  it("does not count unknown facts", () => {
    expect(problemsIn("{f1} and {f99}", storeFacts(), 1)).toEqual(["unknown-fact"]);
  });

  it("says the limit in the message", () => {
    expect(() => checkProse("{f1} and {f2}", storeFacts(), { maxFacts: 1 })).toThrow("Use at most 1 distinct facts across the answer.");
  });

  it("with zero, allows prose with no facts at all", () => {
    expect(problemsIn("No figures here.", storeFacts(), 0)).toEqual([]);
    expect(problemsIn("{f1} left.", storeFacts(), 0)).toEqual(["too-many-facts"]);
  });
});

describe("FactTokenError", () => {
  it("is an Error with a name, a message and the list of problems", () => {
    let caught: unknown;
    try {
      checkProse("Order 40 tins, {f99}, for {f1} dollars.", storeFacts());
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(FactTokenError);
    expect(caught).toBeInstanceOf(Error);
    const error = caught as FactTokenError;
    expect(error.name).toBe("FactTokenError");
    expect(error.problems.map((problem) => problem.code)).toEqual(["unknown-fact", "attached-to-token", "digits"]);
    expect(error.message).toBe(error.problems.map((problem) => problem.message).join(" "));
    expect(error.message).toContain("Digits outside fact tokens: 40.");
  });

  it("reports a problem once even when several parts repeat it", () => {
    const codes = problemsIn(["Three are late.", "Four are early.", "{f99}", "{f99}"]);
    expect(codes).toEqual(["number-words", "unknown-fact"]);
  });

  it("names each run of digits it found", () => {
    expect(() => checkProse("Order 40 tins by May 4.", storeFacts())).toThrow("Digits outside fact tokens: 40, 4.");
  });
});
