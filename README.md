# fact-tokens

[![test](https://github.com/vimall22/fact-tokens/actions/workflows/test.yml/badge.svg)](https://github.com/vimall22/fact-tokens/actions/workflows/test.yml)

Keep a language model from writing its own numbers. The model cites figures as tokens like `{f3}`. Your code fills each token from a table of facts you computed, and a rule-based check rejects the answer when the model writes a figure itself in a form the rules detect: digits, number words, ordinals, fractions, percentages and currency.

Works with English, Malay and Chinese. TypeScript, ESM, one runtime dependency (zod).

## The problem

Models write numbers fluently and sometimes get them wrong: a total off by a digit, a "15%" nobody computed, a date that slid a day, "three suppliers" when there were two. Telling the model "only use the numbers provided" lowers the error rate. It does not make it zero, and the reader cannot tell which numbers were copied and which were made up.

Checking numbers after the fact is hard too. "A third", "33%", "0.33" and "about one in three" are the same claim, and rounding, units and formatting make matching fragile.

## The idea

Never ask the model to write a figure. Give it a table of facts, each with an ID, a label and display text. It cites a figure by writing its token, `{f2}`. Before anyone sees the answer, `checkProse`:

1. rejects the answer if the model wrote a figure in a form the rules detect: digits in any script, and number words, ordinals for dates, ranks or counts, fractions, percentages and currency in English, Malay and Chinese;
2. rejects a sign, unit or currency written next to a token, because that changes the figure (`-{f2}`, `{f2}k`, `USD {f2}`);
3. rejects tokens for facts that are not in the table;
4. replaces each token with its fact's display text.

For every form the rules detect, the numbers a reader sees were put there by your code, not the model, so there is nothing to match afterward. The rules have known exceptions; they are listed under [Known limits](#known-limits).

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
| Unicode number characters, in any script | `5`, `12.50`, `２`, `٣`, `३`, `²`, `½`, `Ⅻ`, `③` | A figure the facts did not supply. Every character in Unicode's number category counts: digits in any script, superscripts, fractions, Roman numeral characters, circled numbers |
| Number words and fractions | three, twenty-one, a hundred thousand, a dozen, half, twice, a third of | The same figure, spelled out |
| Ordinals for dates, ranks or counts | on the fourth of May, the second-largest, the third week, arrived first | A date or a rank is a figure claim |
| Percentages and currency anywhere | `%`, `‰`, percent, per cent, `$`, `€`, `₹`, `¥` | An amount needs a fact behind it |
| A sign or operator next to a token | `-{f2}`, `+ {f2}`, `× {f1}`, `{f2} + more` | Changes the sign or makes a new figure |
| Punctuation or a symbol that builds a new figure | `{f1}/{f4}`, `{f2}/kg`, `#{f1}`, `{f1}-day` | A ratio, rank or new unit the facts did not state |
| Letters or digits touching a token | `{f2}k`, `x{f1}`, `{f1}th`, `{f1}0` | Multiplies, ranks or extends the figure. Chinese characters may touch a token, since Chinese puts no spaces between words; only the Chinese measure words, magnitudes and currency names listed in `src/patterns.ts` are rejected there |
| A unit or magnitude after a token | `{f1} kg`, `{f2} bn`, `{f2} k`, `{f1} bps` | Relabels or multiplies the figure. Covers the units and magnitudes listed in `src/patterns.ts` |
| Currency next to a token | `USD {f2}`, `{f2} EUR`, `RM {f2}`, `Rp {f2}`, `{f2} dollars` | Relabels the currency. Covers every code in ISO 4217 List One as published on 17 September 2026, plus the letter signs (RM, Rp, kr and others) and currency names (dollars, euros, ringgit and others) listed in `src/patterns.ts`. ISO codes match in capitals only, because some are English words (ALL, TOP, TRY); 19 common codes also match in lower case (usd, eur, gbp, jpy, cny, myr, sgd, aud, cad, nzd, hkd, chf, inr, idr, thb, php, krw, twd, vnd) |
| Two tokens touching, or joined by a mark that builds numbers | `{f1}{f2}`, `{f1}.{f2}`, `{f1},{f2}`, `{f1}:{f2}`, `{f1}-{f2}` | Reads as one figure: a run of digits, a decimal, a thousands group, a time or a range. A comma and a space (`{f1}, {f2}`) passes, and so do Chinese clause marks with no space (`{f1}，{f2}`, `{f1}：{f2}`, `{f1}、{f2}`) |
| Unknown or malformed tokens | `{f99}`, `{ f1 }`, `{F1}`, `{f01}`, any other `{` or `}` | Cites a fact that does not exist. Literal braces outside valid tokens are rejected too |
| Too many facts (optional) | more than `maxFacts` distinct facts | Keeps short answers focused |

What still passes, because it claims no figure:

- Phrases built on number words: "one of the orders", "no one", "which one", "one by one", "a one-off delay", "double-check".
- Ordinals that order actions or items: "First, review the reply.", "Check the late order first.", "the first step", "a second supplier", "a third supplier".
- Vague quantities: "several", "a few", "most", "none".
- Markdown around a token: bullets (`- {f1}`), bold (`**{f1}**`), brackets.
- A token's display may contain anything, digits included. It comes from your code.

One exception passes on purpose even though it names a figure: the reporting windows "the last three, six or twelve months" (and the same phrases in Malay and Chinese). In a report they usually name the period the reader chose to look at, not a figure the model worked out. If your answers may state their own periods, register the period as a fact.

## Languages

| Language | Number words and fractions | Ordinals | Percent and currency | Everyday phrases that pass |
|---|---|---|---|---|
| English | one to ninety, hundred to trillion, dozen, half, double, twice, triple, thrice, a third of (and other fractions) | first to twentieth, thirtieth to ninetieth, hundredth, thousandth, millionth, in the contexts above | percent, per cent, pct; currency names such as dollars, euros and yen next to a token | one of, no one, one by one, first (as an adverb) |
| Malay | sifar to sembilan, belas, puluh, ratus, ribu, juta, bilion, trilion, separuh, setengah, berganda, sepertiga (and other fractions) | pertama to kesepuluh after hari, minggu, bulan, tempat and similar, or before a superlative | peratus; ringgit, sen and RM next to a token | salah satu, satu per satu, kedua-dua |
| Chinese (simplified and traditional) | runs of numerals, a numeral before a measure or time word (三天, 两家, 兩個), 一半, 翻倍, 三分之一 | 第 followed by a numeral (but 第一步, 第一件事 pass) | 百分之; currency names (美元, 令吉 and others), measure words, and 万 or 亿 next to a token | 一定, 一起, 唯一, 千万 (must), 万一 (in case), 十分 |

Digits are caught in every script, not only these three languages.

## Known limits

- **A pass does not mean the sentence is right.** It means the model wrote no figure in a form the rules detect. The model can still cite the wrong fact, compare two facts the wrong way around, or draw an unwise conclusion. Give every fact a clear label, and have a person approve anything that matters.
- **Known exceptions that pass:**
  - the reporting windows above ("the last three months");
  - Roman numerals in Latin letters ("Phase XII");
  - number words in other languages ("trois", "drei"), although digits are caught in any script;
  - words that qualify a figure ("about {f2}", "under {f2}", "more than {f1}"); if a hedge matters, put it in the display;
  - ordinal and fraction words outside the patterns in `src/patterns.ts` ("a quarter past the hour");
  - units, currency signs and currency names next to a token that are not in the lists in `src/patterns.ts`;
  - a sign, unit or currency further from a token than the rules look: the rules about what sits next to a token read at most 128 UTF-16 code units on each side of it.
- **Names with digits are rejected** ("the Q3 report", "shelf B2") unless they come from a fact. Register them as facts.
- **Numbered lists are rejected** because of their digits. Ask the model for bullets.
- **Literal braces outside valid tokens are rejected.** Any other `{` or `}` counts as a malformed token.
- **It checks prose, not structure.** Validate structured output with a schema and run each free-text field through `checkProse`.
- **The rules are regular expressions.** They will miss some forms and will sometimes reject an ordinary sentence. Where a phrase is ambiguous they lean toward rejecting, which costs a retry; a missed form costs a wrong number. Please report gaps as issues with an example sentence.

## Using fact tokens in an approval workflow

fact-tokens was extracted from the figure checker of a multi-agent procurement desk. The steps below use procurement as the example: AI agents draft restock requests, supplier follow-ups and a daily summary, and people approve them.

1. **Tools register figures as they read them.** Each tool the agents call computes its numbers in code, adds them to one `Facts` table for the run, and returns their IDs, labels and display text. A figure no tool returned has no token, so no agent can cite it.
2. **Every prose field is checked before it is saved.** Structured fields (a record ID, a chosen action) go through a schema; each free-text field goes through `checkProse`, with `maxFacts` keeping short answers focused. Save the checked reply with its tokens still in it (not the filled text), together with the facts it cites, so it can be checked again later (step 6).
3. **A rejection goes back to the agent.** `FactTokenError.message` is written for the model, so it can be sent back as-is for another try. If an agent keeps failing, show a plain template or nothing, never the unchecked text.
4. **An agent picks a figure without writing it.** Register each option with its machine value, for example `facts.add("Suggested order quantity", "40 boxes", 40)`. The value stays in your code: it is not part of the `Fact`, so `facts.all()` never sends it to the model. The agent answers with a fact ID, and your code reads the number with `facts.value(id)` and recomputes anything that depends on it.
5. **People approve.** The check limits where numbers can come from. It does not make a draft right, so a person approves each draft before it is sent or acted on.
6. **Saved answers expire with their facts.** Before showing a saved answer again, rebuild today's facts. `factsStillMatch` compares the label and display text of each fact the answer cites with today's facts. Reuse the answer only if all of them still match, and fill it with `Facts.from(saved.facts)`. A table rebuilt that way has the saved IDs, labels and display text, but no values.

```ts
// Saved earlier: { text: "{f1} are late.", facts: facts.all() }, the checked reply with its tokens.
// Later: is the saved answer still true?
const cited = citedFactIds(saved.text);
const used = saved.facts.filter((fact) => cited.has(fact.id));
if (factsStillMatch(used, todaysFacts.all())) {
  show(checkProse(saved.text, Facts.from(saved.facts)));
}
```

## Install

fact-tokens is not on npm yet. Install it from GitHub, inside a project that has a `package.json`:

```sh
npm install github:vimall22/fact-tokens
```

npm builds the package during the install with its `prepare` script, installing the development tools first.

Starting with npm 11.16, npm lists install scripts you have not approved. By default it still runs them and only warns. If you install with `--strict-allow-scripts` (or a later npm blocks unapproved scripts by default), approve this repository first in your project's `package.json`, then install:

```json
{
  "allowScripts": {
    "github:vimall22/fact-tokens": true
  }
}
```

Add the entry by hand: npm matches a GitHub dependency by its repository, and `npm approve-scripts` only lists packages that are already installed, which a blocked install never is.

Node versions:

- **Using the package:** Node 20 or later. It is ESM only.
- **Building it from source** (what the GitHub install does): Node 20 or later for the TypeScript compiler.
- **Running its tests:** the locked test tools (vitest, with vite and rolldown) declare Node 20.19 or later, or 22.12 or later.

## API

### `new Facts()`

The table of figures a model may cite.

- `facts.add(label, display, value?)` registers a figure and returns its `Fact`: `{ id, label, display }`, frozen. IDs run `f1`, `f2`, `f3` in the order added. Adding the same label, display and value again returns the existing fact. Put the unit, sign and currency in `display`. The optional `value` is a number your code can read back; it is kept in the table, not in the `Fact`.
- `facts.get(id)` returns the fact with that ID, or `undefined`.
- `facts.value(id)` returns the number stored with a fact, or `undefined`. Only finite numbers are stored: a `NaN` or infinite `value` passed to `add` is ignored.
- `facts.all()` returns every fact in order, without values. Send this to the model.
- `Facts.from(savedFacts)` rebuilds a table from a saved list of facts (such as `saved.facts`), keeping their IDs. Values are not restored, since a `Fact` does not carry one. It throws a `ZodError` if the list is malformed or repeats an ID.

### `checkProse(text, facts, options?)`

Checks model text and fills its tokens. Pass a string to get a string back, or an array of strings (several fields of one answer) to get an array back.

- `options.maxFacts`: the maximum number of distinct facts the answer may cite, counted across every part. Citing one fact twice counts once. No limit by default.
- If the filled text so far ends with a word and whitespace, and the display starts with the same word followed by whitespace, the display's first word is dropped ("About {f1}" with display "about USD 230" reads "About USD 230"). The words are compared case-insensitively, and only the last 128 UTF-16 code units of the filled text are read, so a word that starts further back is left alone.
- Throws `FactTokenError` listing every problem found.
- Checking takes time linear in the length of the input (long runs of combining marks are split before Unicode normalization, which would otherwise be quadratic in them). Filling takes time linear in the input plus the filled output, which grows with the display text each token inserts. `maxFacts` limits distinct facts, not how often they are cited, so cap the input length if output size matters to you.

### `FactTokenError`

An `Error` with `problems: { code, message }[]`, one entry per distinct problem. `message` joins the problem messages. Codes:

| Code | Meaning |
|---|---|
| `unknown-fact` | A token cites a fact that is not in the table |
| `malformed-token` | A `{` or `}` outside a valid token |
| `touching-tokens` | Two tokens with nothing between them, or joined by a mark that builds numbers (`.`, `,`, `:`, `'`, a dash) |
| `attached-to-token` | A sign, unit, currency, symbol or letter next to a token |
| `digits` | Digits outside tokens |
| `number-words` | Number words, fractions or ordinals that claim a figure |
| `percent-or-currency` | A percent sign, currency symbol or the words for them |
| `too-many-facts` | More distinct facts than `maxFacts` |

### `citedFactIds(text)`

The set of fact IDs cited in a piece of text.

### `factsStillMatch(saved, current)`

True when every saved fact appears among the current facts with the same label and display text. IDs and values are ignored: IDs are local to one table, and values are not part of a `Fact`.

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
