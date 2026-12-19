import { z } from "zod";

/**
 * The shape of one fact as the model sees it: an ID to cite, a label that says what the figure
 * is, and the display text that replaces the token. Use it to validate facts you load back from
 * storage or receive from another service.
 */
export const factSchema = z.strictObject({
  id: z.string().regex(/^f[1-9]\d*$/, "A fact id is f1, f2, f3 and so on."),
  label: z.string(),
  display: z.string(),
});

/** One figure the model may cite as `{id}`. Facts are frozen once registered. */
export type Fact = Readonly<z.infer<typeof factSchema>>;

const factListSchema = z.array(factSchema).superRefine((list, ctx) => {
  const seen = new Set<string>();
  for (const [index, fact] of list.entries()) {
    if (seen.has(fact.id)) ctx.addIssue({ code: "custom", message: `Duplicate fact id ${fact.id}.`, path: [index, "id"] });
    seen.add(fact.id);
  }
});

/** Why a piece of model text was rejected. */
export type ProblemCode =
  | "unknown-fact"
  | "malformed-token"
  | "touching-tokens"
  | "attached-to-token"
  | "digits"
  | "number-words"
  | "percent-or-currency"
  | "too-many-facts";

/** One reason a piece of model text was rejected. The message is written to be sent back to the model. */
export interface Problem {
  readonly code: ProblemCode;
  readonly message: string;
}

/**
 * Thrown when model text writes a figure outside a fact token, cites a fact that does not exist,
 * or attaches a sign, unit or currency to a token. `problems` lists every reason, once each, so a
 * caller can log them or send the messages back to the model and ask again.
 */
export class FactTokenError extends Error {
  override name = "FactTokenError";
  readonly problems: readonly Problem[];

  constructor(problems: readonly Problem[]) {
    super(problems.map((problem) => problem.message).join(" "));
    this.problems = problems;
  }
}

/**
 * The table of figures a model may cite. Register each figure with `add` before you prompt the
 * model, send `all()` with the prompt, then pass the same table to `checkProse`.
 *
 * IDs are local to one table: `f1` in one generation means nothing in the next. Adding the same
 * label, display and value twice returns the fact that is already there.
 *
 * @example
 * const facts = new Facts();
 * const late = facts.add("Orders past their due date", "3 orders");
 * // late.id === "f1"; the model writes "{f1} are late."
 */
export class Facts {
  readonly #byId = new Map<string, Fact>();
  readonly #byKey = new Map<string, Fact>();
  readonly #values = new Map<string, number>();
  #next = 1;

  /**
   * Rebuild a table from facts saved earlier (for example, next to a saved answer), keeping
   * their IDs so the saved tokens still resolve. Throws a `ZodError` if the list is not an array
   * of facts or repeats an ID. Facts added afterwards get IDs after the highest saved one.
   * Values are not restored, since a saved `Fact` does not carry one.
   */
  static from(saved: unknown): Facts {
    const facts = new Facts();
    for (const { id, label, display } of factListSchema.parse(saved)) {
      const fact: Fact = Object.freeze({ id, label, display });
      facts.#byId.set(id, fact);
      facts.#byKey.set(keyOf(label, display, undefined), fact);
      facts.#next = Math.max(facts.#next, Number(id.slice(1)) + 1);
    }
    return facts;
  }

  /**
   * Register a figure and get the fact the model will cite.
   *
   * @param label What the figure is, in words the model can reason with ("Orders past their due date").
   * @param display The exact text that replaces the token in the answer ("3 orders", "USD 1,240.50").
   *   Put the unit, sign and currency here: the checker refuses them next to a token.
   * @param value Optional machine value behind the display. Read it back with `value(id)` when the
   *   model picks a figure by ID (for example, which quantity to order) and your code needs the number.
   *   It is kept in the table, not in the returned `Fact`, so `all()` never sends it to the model.
   *   Only finite numbers are stored; `NaN` and infinities are ignored.
   */
  add(label: string, display: string, value?: number): Fact {
    const key = keyOf(label, display, value);
    const existing = this.#byKey.get(key);
    if (existing) return existing;
    const fact: Fact = Object.freeze({ id: `f${this.#next++}`, label, display });
    this.#byId.set(fact.id, fact);
    this.#byKey.set(key, fact);
    if (value !== undefined && Number.isFinite(value)) this.#values.set(fact.id, value);
    return fact;
  }

  /** The fact with this ID, if there is one. */
  get(id: string): Fact | undefined {
    return this.#byId.get(id);
  }

  /** The finite number stored with a fact, if any. */
  value(id: string): number | undefined {
    return this.#values.get(id);
  }

  /** Every fact, in the order they were added, without values. This is the table to send to the model. */
  all(): Fact[] {
    return [...this.#byId.values()];
  }
}

function keyOf(label: string, display: string, value: number | undefined): string {
  return JSON.stringify([label, display, value ?? null]);
}

/**
 * True when every saved fact still exists, with the same label and display text, among the
 * current facts. IDs and values are ignored: IDs are local to a generation, and values are not
 * part of a `Fact`. Use it to decide whether a saved answer
 * is still true before you show it again. Pass only the saved facts the answer cites (see
 * `citedFactIds`), so a change to a figure it never used does not throw the answer away.
 */
export function factsStillMatch(saved: readonly Pick<Fact, "label" | "display">[], current: readonly Pick<Fact, "label" | "display">[]): boolean {
  const now = new Set(current.map(({ label, display }) => JSON.stringify([label, display])));
  return saved.every(({ label, display }) => now.has(JSON.stringify([label, display])));
}
