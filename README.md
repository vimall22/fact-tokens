# fact-tokens

[![test](https://github.com/vimall22/fact-tokens/actions/workflows/test.yml/badge.svg)](https://github.com/vimall22/fact-tokens/actions/workflows/test.yml)

Stop a language model from inventing numbers. The model cites figures as tokens like `{f3}`. Your code fills each token from a table of facts it computed, and rejects any answer where the model wrote a number itself.

Works with English, Malay and Chinese. TypeScript, ESM, one runtime dependency (zod).

## The problem

Models write numbers fluently and sometimes wrongly: a total off by a digit, a "15%" nobody computed, a date that slid a day, "three suppliers" when there were two. Telling the model "only use the numbers provided" lowers the error rate. It does not make it zero, and the reader cannot tell which numbers were copied and which were made up.

Checking numbers after the fact is hard too. "A third", "33%", "0.33" and "about one in three" are the same claim, and rounding, units and formatting make matching fragile.

## The idea

Never let the model write a figure. Give it a table of facts, each with an id, a label and display text. It cites a figure by writing its token, `{f2}`. Before anyone sees the answer, `checkProse`:

1. rejects the answer if the model wrote any number itself: digits in any script, number words, ordinals that rank or date, percentages, currency;
2. rejects a sign, unit or currency written against a token, because that changes the figure (`-{f2}`, `{f2}k`, `USD {f2}`);
3. rejects tokens for facts that are not in the table;
4. replaces each token with its fact's display text.

Every number a reader sees was then put there by your code, not the model. There is nothing to match afterward.

## In about 20 lines

```ts
import { Facts, FactTokenError, checkProse } from "fact-tokens";

// 1. Your code computes the figures and registers each one.
const facts = new Facts();
facts.add("Orders past their due date", "3 orders"); // f1
facts.add("Restock order total", "USD 1,240.50"); // f2

// 2. The model gets the table and one rule: cite figures, never write them.
const system = `Write every figure as a fact token such as {f1}. Never write a digit,
a number word, a percentage or an amount yourself. Facts: ${JSON.stringify(facts.all())}`;

// 3. Check the reply before anyone sees it.
const reply = "{f1} are late, and the restock comes to {f2}."; // from the model
try {
  const text = checkProse(reply, facts);
  // "3 orders are late, and the restock comes to USD 1,240.50."
} catch (error) {
  if (!(error instanceof FactTokenError)) throw error;
  // error.message is written for the model: send it back and ask again.
}
```

When the model slips, the error says what to fix:

```ts
checkProse("Three orders are late.", facts);
// FactTokenError: Use fact tokens for spelled-out figures and ordinals.

checkProse("{f2} plus 6% tax.", facts);
// FactTokenError: Digits outside fact tokens: 6. Use fact tokens for percentages and currency amounts.

checkProse("Budget USD {f2}.", facts);
// FactTokenError: Keep signs, units, currency and letters apart from fact tokens. Write the token alone: its display already carries the unit.

checkProse("{f9} are late.", facts);
// FactTokenError: Unknown fact {f9}.
```

## What is rejected, and why

| The model writes | Examples | Why it is rejected |
|---|---|---|
| Digits, in any script | `5`, `12.50`, `２`, `٣`, `३`, `²`, `½`, `Ⅻ`, `③` | A figure the facts did not supply |
| Number words | three, twenty-one, a hundred thousand, a dozen, half, twice | The same figure, spelled out |
| Ordinals that date, rank or count | on the fourth of May, the second-largest, the third week, arrived first | A date or a rank is a figure claim |
| Percentages and currency anywhere | `%`, `‰`, percent, per cent, `$`, `€`, `₹`, `¥` | An amount needs a fact behind it |
| A sign or operator against a token | `-{f2}`, `+ {f2}`, `× {f1}`, `{f2} + more` | Changes the sign or makes a new figure |
| A mark that builds a new figure | `{f1}/{f4}`, `{f2}/kg`, `#{f1}`, `{f1}-day` | A ratio, rank or new unit the facts did not state |
| Letters or digits touching a token | `{f2}k`, `x{f1}`, `{f1}th`, `{f1}0` | Multiplies, ranks or extends the figure |
| A unit or magnitude after a token | `{f1} kg`, `{f2} bn`, `{f2} k`, `{f1} bps` | Relabels or multiplies the figure |
| Currency next to a token | `USD {f2}`, `{f2} EUR`, `RM {f2}`, `Rp {f2}`, `{f2} dollars` | Relabels the currency (every ISO 4217 code, common letter signs and currency names) |
| Two tokens touching | `{f1}{f2}` | Reads as one run of digits |
| Unknown or malformed tokens | `{f99}`, `{ f1 }`, `{F1}`, `{f01}` | Cites a fact that does not exist |
| Too many facts (optional) | more than `maxFacts` different facts | Keeps short answers focused |

What still passes, because it claims no figure:

- Phrases built on number words: "one of the orders", "no one", "which one", "one by one", "a one-off delay", "double-check".
- Ordinals that order actions: "First, review the reply.", "Check the late order first.", "the first step", "a second supplier".
- Vague quantities: "several", "a few", "most", "none".
- The common reporting windows "the last three, six or twelve months", in all three languages, because they name the view a reader picked.
- Markdown around a token: bullets (`- {f1}`), bold (`**{f1}**`), brackets.
- A token's display may contain anything, digits included. It comes from your code.

## Languages

| Language | Number words | Ordinals | Percent and currency | Everyday phrases that pass |
|---|---|---|---|---|
| English | one to ninety, hundred to trillion, dozen, half, double, twice, triple, thrice | first to twentieth, thirtieth to ninetieth, hundredth, thousandth, millionth | percent, per cent, pct | one of, no one, one by one, first (as an adverb) |
| Malay | sifar to sembilan, belas, puluh, ratus, ribu, juta, bilion, trilion, separuh, setengah, berganda | pertama to kesepuluh after hari, minggu, bulan, tempat and similar, or before a superlative | peratus, ringgit and sen next to a token | salah satu, satu per satu, kedua-dua |
| Chinese (simplified and traditional) | runs of numerals, a numeral before a measure or time word (三天, 两家, 兩個), 一半, 翻倍 | 第 followed by a numeral (but 第一步, 第一件事 pass) | 百分之, measure words, 万 or 亿 and currency names against a token | 一定, 一起, 唯一, 千万 (must), 万一 (in case), 十分 |

Digits are caught in every script, not only these three languages.

## Honest limits

- **It proves where each number came from, not that the sentence is right.** The model can still cite the wrong fact, compare two facts the wrong way round, or draw an unwise conclusion. Give every fact a clear label, and keep a person approving anything that matters.
- **Words that qualify a figure pass.** "About {f2}", "under {f2}" and "more than {f1}" are allowed. If a hedge matters, put it in the display.
- **Number words are checked in English, Malay and Chinese only.** Digits are caught in any script, but "trois" or "drei" are not.
- **Names with digits are rejected** ("the Q3 report", "shelf B2") unless they come from a fact. Register them as facts.
- **Numbered lists are rejected** because of their digits. Ask the model for bullets.
- **Roman numerals in Latin letters** ("Phase XII") are not caught.
- **It checks prose, not structure.** Validate structured output with a schema and run each free-text field through `checkProse`.
- **The rules are regular expressions.** They will have gaps and the occasional false rejection. When unsure they reject, so the cost of a gap is usually a retry, not a wrong number. Please report gaps as issues with an example sentence.

## How it fits a human-approved agent desk

fact-tokens was extracted from the figure checker of a multi-agent procurement desk, where AI agents draft work (restock requests, supplier follow-ups, a daily summary) and people approve it. This is the pattern it is meant for:

1. **Tools register figures as they read them.** Each tool the agents call computes its numbers in code, adds them to one `Facts` table for the run, and returns ids, labels and displays. A figure no tool returned has no token, so no agent can cite it.
2. **Every prose field is checked before it is saved.** Structured fields (a record id, a chosen action) go through a schema; each free-text field goes through `checkProse`, with `maxFacts` keeping short answers focused.
3. **A rejection goes back to the agent.** `FactTokenError.message` is written for the model, so it can be sent back as-is for another try. If an agent keeps failing, show a plain template or nothing, never the unchecked text.
4. **An agent picks a figure without writing it.** When an agent chooses a quantity, it returns a fact id. Your code reads the number with `facts.value(id)` and recomputes anything that depends on it.
5. **People approve.** The check proves where each number came from. It does not make a draft right, so nothing leaves the desk without a person's approval.
6. **Saved answers expire with their facts.** Store each answer with the facts it cites. Before showing it again, rebuild today's facts and reuse the text only if `factsStillMatch` says every cited figure is unchanged. Render it with `Facts.from(saved)`.

```ts
// Later: is yesterday's saved answer still true?
const cited = citedFactIds(saved.text);
const used = saved.facts.filter((fact) => cited.has(fact.id));
if (factsStillMatch(used, todaysFacts.all())) {
  show(checkProse(saved.text, Facts.from(saved.facts)));
}
```

## Install

fact-tokens is not on npm yet. Install it from GitHub:

```sh
npm install github:vimall22/fact-tokens
```

npm builds the package on install, with its `prepare` script. If your npm holds back install scripts, allow this one with `npm approve-scripts fact-tokens`. It needs Node 20 or later and is ESM only.

## API

### `new Facts()`

The table of figures a model may cite.

- `facts.add(label, display, value?)` registers a figure and returns its `Fact` (`{ id, label, display }`, frozen). Ids run `f1`, `f2`, `f3` in the order added. Adding the same label, display and value again returns the existing fact. Put the unit, sign and currency in `display`. `value` is an optional number your code can read back.
- `facts.get(id)` returns the fact with that id, or `undefined`.
- `facts.value(id)` returns the number registered with a fact, or `undefined`.
- `facts.all()` returns every fact in order. Send this to the model.
- `Facts.from(saved)` rebuilds a table from saved facts, keeping their ids. It throws a `ZodError` if the list is malformed or repeats an id.

### `checkProse(text, facts, options?)`

Checks model text and fills its tokens. Pass a string to get a string back, or an array of strings (several fields of one answer) to get an array back.

- `options.maxFacts`: the most different facts the answer may cite, counted across every part. Citing one fact twice counts once. No limit by default.
- If the word just before a token repeats the first word of its display ("About {f1}" with display "about USD 230"), the repeat is dropped.
- Throws `FactTokenError` listing every problem found.
- Runs in time linear in the length of the text, however many tokens it has, so it is safe to run on untrusted model output.

### `FactTokenError`

An `Error` with `problems: { code, message }[]`, one entry per distinct problem. `message` joins the problem messages. Codes:

| Code | Meaning |
|---|---|
| `unknown-fact` | A token cites a fact that is not in the table |
| `malformed-token` | A brace that is not part of a valid token |
| `touching-tokens` | Two tokens with nothing between them |
| `attached-to-token` | A sign, unit, currency, mark or letter against a token |
| `digits` | Digits outside tokens |
| `number-words` | Number words or ordinals that claim a figure |
| `percent-or-currency` | A percent sign, currency symbol or the words for them |
| `too-many-facts` | More different facts than `maxFacts` |

### `citedFactIds(text)`

The set of fact ids cited in a piece of text.

### `factsStillMatch(saved, current)`

True when every saved fact still exists among the current facts with the same label and display. Ids are ignored, since they are local to one table.

### `factSchema`

The zod schema for one fact, for validating facts you load from storage or receive from another service.

## Development

```sh
npm ci
npm test
npm run typecheck
npm run build
```

The rules live in `src/patterns.ts`, the table in `src/facts.ts` and the checker in `src/check.ts`. Every new rule needs two tests: a sentence it must reject and an ordinary sentence it must still pass.

## License

MIT. See [LICENSE](LICENSE).
