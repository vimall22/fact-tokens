import { describe, expect, it } from "vitest";
import { FactTokenError, Facts, checkProse, citedFactIds, factsStillMatch } from "../src/index.js";

// Keeps the README's examples honest: each block there is checked here.

function readmeFacts(): Facts {
  const facts = new Facts();
  facts.add("Orders past their due date", "3 orders"); // f1
  facts.add("Restock order total", "USD 1,240.50"); // f2
  return facts;
}

describe("README examples", () => {
  it("fills the reply in the 20-line example", () => {
    expect(checkProse("{f1} are late, and the restock comes to {f2}.", readmeFacts())).toBe(
      "3 orders are late, and the restock comes to USD 1,240.50.",
    );
  });

  it.each([
    ["Three orders are late.", "Use fact tokens for spelled-out figures and ordinals."],
    ["{f2} plus 6% tax.", "Digits outside fact tokens: 6. Use fact tokens for percentages and currency amounts."],
    [
      "Budget USD {f2}.",
      "Keep signs, units, currency and letters apart from fact tokens. Write the token alone: its display already carries the unit.",
    ],
    ["{f9} are late.", "Unknown fact {f9}."],
  ])("gives the documented error for %s", (text, message) => {
    let caught: unknown;
    try {
      checkProse(text, readmeFacts());
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(FactTokenError);
    expect((caught as FactTokenError).message).toBe(message);
  });

  it("reuses a saved answer only while its facts still match", () => {
    const yesterday = readmeFacts();
    const saved = { text: "{f1} are late.", facts: yesterday.all() };
    const render = (todaysFacts: Facts) => {
      const cited = citedFactIds(saved.text);
      const used = saved.facts.filter((fact) => cited.has(fact.id));
      return factsStillMatch(used, todaysFacts.all()) ? checkProse(saved.text, Facts.from(saved.facts)) : null;
    };

    // The total changed, but the answer never cited it, so it still stands.
    const totalChanged = new Facts();
    totalChanged.add("Orders past their due date", "3 orders");
    totalChanged.add("Restock order total", "USD 980.00");
    expect(render(totalChanged)).toBe("3 orders are late.");

    // The late count changed, so the saved answer is no longer true.
    const countChanged = new Facts();
    countChanged.add("Orders past their due date", "4 orders");
    expect(render(countChanged)).toBeNull();
  });
});
