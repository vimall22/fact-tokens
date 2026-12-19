import { expect } from "vitest";
import { FactTokenError, Facts, checkProse, type ProblemCode } from "../src/index.js";

/**
 * A small facts table for an invented hardware store. f1 to f4 always exist, so tests can
 * write tokens directly.
 */
export function storeFacts(): Facts {
  const facts = new Facts();
  facts.add("Paint tins left in stock", "14 tins"); // f1
  facts.add("Restock order total", "USD 1,240.50"); // f2
  facts.add("Restock due date", "May 4, 2027"); // f3
  facts.add("Share of orders delivered late", "12%"); // f4
  return facts;
}

/** The problem codes `checkProse` reports for this text, or [] if it passes. */
export function problemsIn(text: string | string[], facts: Facts = storeFacts(), maxFacts?: number): ProblemCode[] {
  try {
    checkProse(typeof text === "string" ? [text] : text, facts, maxFacts === undefined ? {} : { maxFacts });
    return [];
  } catch (error) {
    expect(error).toBeInstanceOf(FactTokenError);
    return (error as FactTokenError).problems.map((problem) => problem.code);
  }
}

/** Assert that the text is rejected for this reason (possibly among others). */
export function expectRejected(text: string, code: ProblemCode, facts: Facts = storeFacts()): void {
  expect(problemsIn(text, facts)).toContain(code);
}

/** Assert that the text passes and comes back unchanged (it has no tokens to fill). */
export function expectUnchanged(text: string, facts: Facts = storeFacts()): void {
  expect(checkProse(text, facts)).toBe(text);
}
