/**
 * fact-tokens: a model cites figures as tokens like `{f3}` instead of writing them. `checkProse`
 * fills each token from your facts table and rejects the figures its rules detect outside one.
 *
 * @packageDocumentation
 */
export { Facts, FactTokenError, factSchema, factsStillMatch } from "./facts.js";
export type { Fact, Problem, ProblemCode } from "./facts.js";
export { checkProse, citedFactIds } from "./check.js";
export type { CheckOptions } from "./check.js";
