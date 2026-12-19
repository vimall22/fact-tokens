import { FactTokenError, type Facts, type Problem, type ProblemCode } from "./facts.js";
import {
  EN_ACTION_FIRST,
  EN_ACTION_KEEPS_CLAIM,
  EN_CARDINAL,
  EN_ORDINAL,
  EN_ORDINARY,
  FIGURE_UNIT,
  MS_CARDINAL,
  MS_ORDINAL,
  MS_ORDINARY,
  TOKEN,
  TOKEN_TOUCHES_TOKEN,
  ZH_CARDINAL,
  ZH_ORDINAL,
  ZH_ORDINARY,
  attachedAfter,
  attachedBefore,
  joinedToNextToken,
  normalizeForRules,
  textAfter,
  textBefore,
} from "./patterns.js";

/** Options for `checkProse`. */
export interface CheckOptions {
  /**
   * The maximum number of distinct facts the answer may cite, counted across every part.
   * Citing the same fact twice counts once. Use it to keep short answers focused. No limit by
   * default.
   */
  readonly maxFacts?: number;
}

/** The IDs of every fact token in a piece of text, such as `new Set(["f1", "f3"])`. */
export function citedFactIds(text: string): Set<string> {
  return new Set([...text.matchAll(TOKEN)].map((match) => match[1] ?? ""));
}

/**
 * Check model text and fill its fact tokens.
 *
 * The text passes only if no figure the rules detect appears outside a token, and every token
 * names a fact in `facts`. It fails on digits in any script; number words, fractions and
 * ordinals in English, Malay and Chinese; percentages and currency; and signs, units or
 * currency written next to a token. The README lists the known exceptions.
 *
 * On success each `{fN}` is replaced by that fact's display text. If the word just before a
 * token repeats the display's first word ("About {f1}" with display "about USD 230"), the repeat
 * is dropped. Both words must be followed by whitespace, they are compared case-insensitively,
 * and only the last 128 UTF-16 code units of the filled text are read.
 *
 * Pass an array to check several fields of one answer together (a summary, a list of causes):
 * `maxFacts` then counts across all of them, and the result is an array in the same order.
 *
 * @throws {FactTokenError} listing every problem found, in every part.
 *
 * @example
 * const facts = new Facts();
 * const late = facts.add("Orders past their due date", "3 orders");
 * checkProse(`{${late.id}} are late.`, facts); // "3 orders are late."
 * checkProse("Three orders are late.", facts); // throws FactTokenError
 */
export function checkProse(text: string, facts: Facts, options?: CheckOptions): string;
export function checkProse(parts: readonly string[], facts: Facts, options?: CheckOptions): string[];
export function checkProse(input: string | readonly string[], facts: Facts, options: CheckOptions = {}): string | string[] {
  const parts = typeof input === "string" ? [input] : input;
  const problems = new Map<string, Problem>();
  const report = (code: ProblemCode, message: string) => {
    if (!problems.has(message)) problems.set(message, { code, message });
  };
  const used = new Set<string>();

  for (const part of parts) {
    // Cut every token out, checking what touches it, so only the model's own words remain.
    const words = part.replace(TOKEN, (token: string, id: string, index: number) => {
      if (facts.get(id)) used.add(id);
      else report("unknown-fact", `Unknown fact ${token}.`);
      const before = textBefore(part, index);
      const after = textAfter(part, index + token.length);
      if (TOKEN_TOUCHES_TOKEN.test(after) || joinedToNextToken(part, index + token.length)) {
        report("touching-tokens", "Separate fact tokens with a space or a word, not a mark that joins numbers.");
      } else if (attachedBefore(before) || attachedAfter(after)) {
        report(
          "attached-to-token",
          "Keep signs, units, currency and letters apart from fact tokens. Write the token alone: its display already carries the unit.",
        );
      }
      return " ";
    });

    if (/[{}]/u.test(words)) report("malformed-token", "Malformed placeholder. Use the exact fact token, such as {f1}.");
    const digits = words.match(/\p{N}+/gu);
    if (digits) report("digits", `Digits outside fact tokens: ${digits.join(", ")}.`);

    const normalized = normalizeForRules(words);
    const claims = normalized
      .replace(EN_ACTION_FIRST, (phrase: string, action: string) => (EN_ACTION_KEEPS_CLAIM.test(action) ? phrase : action))
      .replace(EN_ORDINARY, " ")
      .replace(MS_ORDINARY, " ")
      .replace(ZH_ORDINARY, " ");
    if ([EN_CARDINAL, EN_ORDINAL, MS_CARDINAL, MS_ORDINAL, ZH_CARDINAL, ZH_ORDINAL].some((rule) => rule.test(claims))) {
      report("number-words", "Use fact tokens for spelled-out figures and ordinals.");
    }
    if (FIGURE_UNIT.test(normalized)) report("percent-or-currency", "Use fact tokens for percentages and currency amounts.");
  }

  const { maxFacts } = options;
  if (maxFacts !== undefined && used.size > maxFacts) {
    report("too-many-facts", `Use at most ${maxFacts} distinct facts across the answer.`);
  }
  if (problems.size) throw new FactTokenError([...problems.values()]);

  const rendered = parts.map((part) => fill(part, facts));
  return typeof input === "string" ? (rendered[0] as string) : rendered;
}

/** How much of the filled text the repeated-word check reads. */
const TAIL = 128;

/** Replace each token with its display. Only called once every token is known to resolve. */
function fill(part: string, facts: Facts): string {
  const pieces: string[] = [];
  // The last few characters written so far. Reading only this keeps filling linear however
  // many tokens there are; a word longer than the tail is not found, so its repeat is kept.
  let tail = "";
  let cut = false;
  const write = (text: string) => {
    pieces.push(text);
    const joined = tail + text;
    cut ||= joined.length > TAIL;
    tail = joined.length > TAIL ? joined.slice(-TAIL) : joined;
  };

  let from = 0;
  for (const match of part.matchAll(TOKEN)) {
    write(part.slice(from, match.index));
    let display = facts.get(match[1] ?? "")?.display ?? match[0];
    // "About {f1}" with display "about USD 230" reads "About USD 230", not "About about USD 230".
    const lead = display.match(/^(\p{L}+)\s+/u);
    const lastWord = tail.match(cut ? /[^\p{L}](\p{L}+)\s+$/u : /(?:^|[^\p{L}])(\p{L}+)\s+$/u);
    if (lead?.[1] && lastWord?.[1] && lead[1].toLowerCase() === lastWord[1].toLowerCase()) {
      display = display.slice(lead[0].length);
    }
    write(display);
    from = match.index + match[0].length;
  }
  pieces.push(part.slice(from));
  return pieces.join("");
}
