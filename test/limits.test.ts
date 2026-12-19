import { describe, expect, it } from "vitest";
import { Facts, checkProse } from "../src/index.js";
import { expectRejected, storeFacts } from "./helpers.js";

// Model text is untrusted input. The check must stay linear in its length, however many
// tokens it has and however it is spaced. The budgets are generous: a quadratic regression
// takes seconds on these inputs, the linear code a few milliseconds.

function timed(run: () => unknown): number {
  const start = Date.now();
  try {
    run();
  } catch {
    // Rejection is fine here; only the time matters.
  }
  return Date.now() - start;
}

describe("hostile input", () => {
  it("handles a long run of spaces after an instruction verb", () => {
    expect(timed(() => checkProse("Check" + " ".repeat(200_000) + "x", storeFacts()))).toBeLessThan(1000);
  });

  it("handles tens of thousands of tokens", () => {
    expect(timed(() => checkProse("{f1} and ".repeat(50_000) + "done.", storeFacts()))).toBeLessThan(2000);
  });

  it("handles tens of thousands of tokens that each repeat a lead word", () => {
    const facts = new Facts();
    facts.add("Restock order total", "about USD 230");
    expect(timed(() => checkProse("about {f1}, ".repeat(50_000), facts))).toBeLessThan(2000);
  });
});

describe("long runs of combining marks", () => {
  // Unicode normalization reorders each run of combining marks, which is quadratic in the run's
  // length. These inputs took over a second at this size before runs were broken up.
  it("handles a long run of marks of mixed classes", () => {
    expect(timed(() => checkProse("a" + "\u0301\u0316".repeat(100_000), storeFacts()))).toBeLessThan(1000);
  });

  it("handles characters that only become marks when normalized", () => {
    expect(timed(() => checkProse("a" + "\uFF9E\u0301".repeat(100_000), storeFacts()))).toBeLessThan(1000);
  });

  it("still sees figures after a long run of marks", () => {
    const marks = "\u0301\u0316".repeat(40);
    expectRejected(`a${marks} three orders are late.`, "number-words");
    expectRejected(`a${marks} prices rose a few percent.`, "percent-or-currency");
    expect(checkProse(`a${marks} {f1} left.`, storeFacts())).toBe(`a${marks} 14 tins left.`);
  });
});

describe("tokens deep inside long text", () => {
  const long = "The quote arrived late and needs a second look before anyone approves it. ".repeat(10);

  it("still rejects a sign far from the start of the text", () => {
    expectRejected(`${long}The change is -{f2}.`, "attached-to-token");
    expectRejected(`Total${" ".repeat(300)}- {f2}`, "attached-to-token");
  });

  it("still accepts a bullet on a later line", () => {
    expect(checkProse(`${long}\n- {f1} are left.`, storeFacts())).toBe(`${long}\n- 14 tins are left.`);
  });

  it("still drops a repeated lead word far into the text", () => {
    const facts = new Facts();
    const total = facts.add("Restock order total", "about USD 230");
    expect(checkProse(`${long}It comes to about {${total.id}}.`, facts)).toBe(`${long}It comes to about USD 230.`);
  });

  it("does not drop a lead word that is only the end of a longer word", () => {
    const facts = new Facts();
    const total = facts.add("Restock order total", "about USD 230");
    const word = "x".repeat(200) + "about";
    expect(checkProse(`${word} {${total.id}}`, facts)).toBe(`${word} about USD 230`);
  });
});
