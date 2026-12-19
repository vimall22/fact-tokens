# fact-tokens

A small TypeScript library: a language model cites figures only as tokens like `{f3}`, and `checkProse` fills each token from a `Facts` table and rejects the figures its rules detect in the model's own words. Read `README.md` for the public story and API.

## Commands

- `npm ci` installs (npm only; keep `package-lock.json` committed).
- `npm test` runs vitest. `npm run typecheck` checks `src` and `test`. `npm run build` compiles `src` to `dist/`.
- CI (`.github/workflows/test.yml`) runs all of these on Node 20 and 22.

## Layout

- `src/patterns.ts`: every rule (number words, ordinals, currency, units, what may touch a token), by language.
- `src/facts.ts`: `Facts`, `factSchema`, `FactTokenError`, `factsStillMatch`.
- `src/check.ts`: `checkProse` and `citedFactIds`.
- `src/index.ts`: the public API. Anything not exported here is internal.
- `test/`: one file per concern. `test/readme.test.ts` keeps the README examples true; `test/languages.test.ts` shows every rejection class in all three languages.

## The design rule

- The goal: the model never writes a figure, so every number a reader sees comes from a fact's display, which your code wrote. The rules approximate that goal; keep the README's "Known limits" list exact whenever a rule changes.
- When unsure, reject. A false rejection costs a retry; a missed figure costs a wrong number in front of a person.
- Every new rule gets two tests: a sentence it must reject, and an ordinary sentence it must still pass.
- Error messages are written for the model, so they can be sent back as-is. Keep them short and plain.
- Model text is untrusted input: keep the check linear in its length. No lazy run followed by `\s+`, and rules about a token's neighbors read only the window around it. `test/limits.test.ts` guards this.
- zod is the only runtime dependency. Keep the public API small and documented with TSDoc.

## Writing

- README and docs: US spelling, plain words, no em dashes.
- Examples use invented businesses and figures only.
