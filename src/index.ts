/**
 * fact-tokens: a model never writes a figure. It cites facts as tokens like `{f3}`, and
 * `checkProse` fills each token from your facts table and rejects any number written outside one.
 *
 * @packageDocumentation
 */
export { Facts, FactTokenError, factSchema, factsStillMatch } from "./facts.js";
export type { Fact, Problem, ProblemCode } from "./facts.js";
export { checkProse, citedFactIds } from "./check.js";
export type { CheckOptions } from "./check.js";
