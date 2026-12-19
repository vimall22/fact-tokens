/**
 * The rules that decide what counts as a figure. Internal: the public API lives in check.ts.
 *
 * Every number-word pattern runs on model text with the fact tokens already cut out, so
 * anything that still reads as a figure was written by the model, not taken from the facts.
 */

/** A fact token: `{f1}`, `{f2}`, ... IDs start at 1 and have no leading zeros. */
export const TOKEN = /\{(f[1-9]\d*)\}/g;

// ---------------------------------------------------------------------------------------------
// English
// ---------------------------------------------------------------------------------------------

export const EN_CARDINAL =
  /\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundreds?|thousands?|millions?|billions?|trillions?|dozens?|half|double|twice|triple|thrice)\b/iu;

const EN_ORDINAL_WORD =
  "(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|thirteenth|fourteenth|fifteenth|sixteenth|seventeenth|eighteenth|nineteenth|twentieth|thirtieth|fortieth|fiftieth|sixtieth|seventieth|eightieth|ninetieth|hundredth|thousandth|millionth)";
const MONTH_WORD =
  "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

// An ordinal claims a figure only as a date ("the fourth of May"), a rank or period ("the
// second-largest", "the third week"), a position ("the twelfth order") or a finishing order
// ("arrived second"). "Approve it first" or "a second supplier" claims no figure, so those pass.
export const EN_ORDINAL = new RegExp(
  [
    // A date: "on the first", "the fourth of May", "May fourth".
    `\\bon\\s+the\\s+${EN_ORDINAL_WORD}\\b`,
    `\\b${EN_ORDINAL_WORD}\\s+of\\s+${MONTH_WORD}\\b`,
    `\\b${MONTH_WORD}\\s+${EN_ORDINAL_WORD}\\b`,
    // A rank or period: "the second-largest", "the third week".
    `\\b${EN_ORDINAL_WORD}[\\s\\p{Pd}]+(?:largest|biggest|worst|best|highest|lowest|most|least|cheapest|dearest|fastest|slowest|place|week|day|month|quarter|half|time|year)\\b`,
    // A position: "the twelfth order" (but "the first step" and "the first thing" make no claim).
    `\\bthe\\s+${EN_ORDINAL_WORD}\\s+(?!step\\b|thing\\b)\\p{L}+`,
    // A finishing order: "finished first", "arrived second".
    `\\b(?:finished|arrived|came|ranked|placed|delivered|landed|quoted)\\s+(?:the\\s+)?${EN_ORDINAL_WORD}\\b`,
    // A fraction: "a third of the orders", "a quarter of the stock" (but "a third supplier" passes).
    `\\ba\\s+(?:third|quarter|fourth|fifth|sixth|seventh|eighth|ninth|tenth|hundredth|thousandth)\\s+of\\b`,
  ].join("|"),
  "iu",
);

// Everyday phrases built on number words that refer to an item, a person or a sequence of
// actions without supplying a figure. Common reporting windows ("the last three months") name
// the view a reader picked rather than claim a figure, so they pass too.
export const EN_ORDINARY = new RegExp(
  [
    "\\b(?:the\\s+)?(?:last|past|previous|prior|same|those|these)\\s+(?:three|six|twelve)\\s+months\\b",
    "\\bone\\s+of\\s+(?:the|these|those|our|their|your|its|them|us)\\b",
    "\\bone\\s+by\\s+one\\b",
    "\\bone\\s+way\\s+to\\b",
    "\\bone\\s+another\\b",
    "\\bone[\\s\\p{Pd}]+(?:off|time)\\b",
    "\\b(?:which|this|that|no|each|every|any|another|the\\s+other)\\s+one\\b",
    "\\bthe\\s+one\\s+(?=(?:that|which|who)\\b)",
    "\\b(?:double|triple)[\\s\\p{Pd}]+check",
    "\\bfirst(?=\\s+(?:step|thing)\\b)",
    // "First, ..." and "Second, ..." at the start of a sentence order the advice.
    "(?:^|[.!?]\\s+)(?:first|second)(?=,)",
  ].join("|"),
  "giu",
);

// "Check the late order first." orders actions. "Check who arrived first." claims a rank, so
// the trailing "first" is dropped only when the sentence is a plain instruction.
// The middle run is greedy and ends in a single \s, so a long run of spaces cannot be split
// many ways (a lazy run followed by \s+ made this quadratic on hostile input).
export const EN_ACTION_FIRST =
  /((?:^|[.!?]\s+)(?:check|review|compare|open|read|confirm|verify)\b[^.!?]*\s)first(?=\s*(?:[.!?]|$))/giu;
export const EN_ACTION_KEEPS_CLAIM = /\b(?:if|whether|who|when)\b|\b(?:the|a|an)\s*$/iu;

// ---------------------------------------------------------------------------------------------
// Malay (Bahasa Malaysia). "Satu" doubles as "a", so its everyday phrases ("salah satu", one
// of) pass, as English "one of" does.
// ---------------------------------------------------------------------------------------------

export const MS_CARDINAL =
  /\b(?:sifar|satu|dua|tiga|empat|lima|enam|tujuh|lapan|sembilan|sepuluh|sebelas|belas|puluh|puluhan|seratus|ratus|ratusan|seribu|ribu|ribuan|sejuta|juta|jutaan|bilion|trilion|separuh|setengah|seper(?:dua|tiga|empat|lima|enam|tujuh|lapan|sembilan|sepuluh)|sekali\s+ganda|dua\s+kali\s+ganda|berganda)\b/iu;

const MS_ORDINAL_WORD = "(?:pertama|kedua|ketiga|keempat|kelima|keenam|ketujuh|kelapan|kesembilan|kesepuluh)";

// An ordinal claims a figure as a rank or a period ("minggu ketiga", "kedua terbesar"), not as
// "kedua-dua" (both) or "langkah pertama" (the first step).
export const MS_ORDINAL = new RegExp(
  [
    `\\b(?:hari|minggu|bulan|suku|tahun|tempat|kedudukan)\\s+(?:yang\\s+)?${MS_ORDINAL_WORD}\\b`,
    `\\b${MS_ORDINAL_WORD}\\s+(?:ter\\p{L}+|paling)\\b`,
  ].join("|"),
  "iu",
);

export const MS_ORDINARY =
  /\b(?:salah\s+satu|satu[\s\p{Pd}]+per[\s\p{Pd}]*satu|satu[\s\p{Pd}]+satunya|(?:ke)?dua[\s\p{Pd}]+dua|(?:tiga|enam|dua\s+belas)\s+bulan\s+(?:lepas|terakhir|yang\s+lalu|sebelumnya))\b/giu;

// ---------------------------------------------------------------------------------------------
// Chinese, simplified and traditional. Numerals have no word boundaries, so a figure is a run
// of numerals ("三百", "十二"), a numeral before a measure or time word ("三天", "两家", "兩個"),
// a percentage or a multiple, or a rank ("第三"). "一" before an ordinary measure word is the
// article "a" ("一家供应商") and passes, as do everyday words built on numerals (一起, 一定,
// 唯一, 千万, 万一, 十分).
// ---------------------------------------------------------------------------------------------

const ZH_NUMERAL = "[零〇一二两兩三四五六七八九十百千万萬亿億]";
const ZH_UNIT =
  "(?:个月|個月|个|個|件|家|张|張|笔|筆|份|次|天|日|号|號|周|週|星期|月|年|季度|季|克|公斤|千克|倍|成|位|条|條|批|款|项|項|名|种|種|小时|小時|分钟|分鐘|岁|歲|元|块|塊|令吉)";
const ZH_TIME = "(?:天|日|周|週|星期|个月|個月|月|年|季度|季|倍|成|克|公斤|小时|小時)";

export const ZH_CARDINAL = new RegExp(
  [
    `${ZH_NUMERAL}{2,}`,
    `[二两兩三四五六七八九十百千万萬亿億]${ZH_UNIT}`,
    `一${ZH_TIME}`,
    "一半",
    `半${ZH_TIME}`,
    "半个月",
    "半個月",
    "双倍",
    "翻倍",
    "加倍",
    "百分之",
    // A fraction: "三分之一" (one third).
    `${ZH_NUMERAL}分之`,
  ].join("|"),
  "u",
);

// "第三" is a rank, but "第一步" (the first step) and "第一件事" (the first thing) order actions.
export const ZH_ORDINAL = new RegExp(`第${ZH_NUMERAL}+(?!步|件事)`, "u");

// "千万" (must), "万一" (in case) and "一一" (one by one) pass only when no numeral touches them
// ("三千万" is a figure). Reporting windows ("过去三个月") pass, as in English.
export const ZH_ORDINARY = new RegExp(
  `(?:过去|過去|最近|近|前)(?:三|六|十二)[个個]月|(?<!${ZH_NUMERAL})(?:千万|千萬|万一|萬一|一一)(?!${ZH_NUMERAL})`,
  "gu",
);

// ---------------------------------------------------------------------------------------------
// Percentages and money written anywhere outside a token.
// ---------------------------------------------------------------------------------------------

/** Any currency symbol, a percent or per-mille sign, or the words for them. */
export const FIGURE_UNIT = /\p{Sc}|[%٪‰‱]|\b(?:percent|per[\s\p{Pd}]+cent|pct|peratus)\b|百分/iu;

// ---------------------------------------------------------------------------------------------
// What may not touch a token. A token's display already carries its unit, sign and currency,
// so a model that writes "USD {f1}", "-{f1}", "{f1}k" or "{f1}万" is changing the figure.
// ---------------------------------------------------------------------------------------------

/**
 * Every code in ISO 4217 List One as published on 2026-09-17 (test/iso-4217.ts holds the same
 * list and checks each one), plus six withdrawn codes that still turn up in text. Matched in
 * capitals only, because several are English words in lower case (ALL, TOP, TRY).
 */
const ISO_4217 = [
  "AED", "AFN", "ALL", "AMD", "AOA", "ARS", "AUD", "AWG", "AZN", "BAM", "BBD", "BDT", "BHD", "BIF",
  "BMD", "BND", "BOB", "BOV", "BRL", "BSD", "BTN", "BWP", "BYN", "BZD", "CAD", "CDF", "CHE", "CHF",
  "CHW", "CLF", "CLP", "CNY", "COP", "COU", "CRC", "CUP", "CVE", "CZK", "DJF", "DKK", "DOP", "DZD",
  "EGP", "ERN", "ETB", "EUR", "FJD", "FKP", "GBP", "GEL", "GHS", "GIP", "GMD", "GNF", "GTQ", "GYD",
  "HKD", "HNL", "HTG", "HUF", "IDR", "ILS", "INR", "IQD", "IRR", "ISK", "JMD", "JOD", "JPY", "KES",
  "KGS", "KHR", "KMF", "KPW", "KRW", "KWD", "KYD", "KZT", "LAK", "LBP", "LKR", "LRD", "LSL", "LYD",
  "MAD", "MDL", "MGA", "MKD", "MMK", "MNT", "MOP", "MRU", "MUR", "MVR", "MWK", "MXN", "MXV", "MYR",
  "MZN", "NAD", "NGN", "NIO", "NOK", "NPR", "NZD", "OMR", "PAB", "PEN", "PGK", "PHP", "PKR", "PLN",
  "PYG", "QAR", "RON", "RSD", "RUB", "RWF", "SAR", "SBD", "SCR", "SDG", "SEK", "SGD", "SHP", "SLE",
  "SOS", "SRD", "SSP", "STN", "SVC", "SYP", "SZL", "THB", "TJS", "TMT", "TND", "TOP", "TRY", "TTD",
  "TWD", "TZS", "UAH", "UGX", "USD", "USN", "UYI", "UYU", "UYW", "UZS", "VED", "VES", "VND", "VUV",
  "WST", "XAD", "XAF", "XAG", "XAU", "XBA", "XBB", "XBC", "XBD", "XCD", "XCG", "XDR", "XOF", "XPD",
  "XPF", "XPT", "XSU", "XTS", "XUA", "XXX", "YER", "ZAR", "ZMW", "ZWG",
  // Withdrawn, but still written: Netherlands Antillean guilder, Bulgarian lev, Cuban
  // convertible peso, Croatian kuna, old Sierra Leonean leone, old Zimbabwe dollar.
  "ANG", "BGN", "CUC", "HRK", "SLL", "ZWL",
].join("|");

/**
 * Currency signs written in letters (they are not in Unicode's currency-symbol class), plus the
 * most common codes as people type them in lower case. Matched in any case.
 */
const CURRENCY_LETTERS = [
  "RM", "RMB", "Rp", "Rs", "kr", "kn", "zł", "Kč", "Ft", "lei", "Fr", "Br", "Bs", "KSh", "TSh", "USh",
  "usd", "eur", "gbp", "jpy", "cny", "myr", "sgd", "aud", "cad", "nzd", "hkd", "chf", "inr", "idr",
  "thb", "php", "krw", "twd", "vnd",
].join("|");

/** Currency names written after an amount ("{f1} dollars"). Matched in any case. */
const CURRENCY_WORDS = [
  "dollars?", "cents?", "euros?", "pounds?", "pence", "yen", "yuan", "renminbi", "ringgit", "sen",
  "rupees?", "rupiah", "baht", "pesos?", "francs?", "dinars?", "dirhams?", "riyals?", "rials?",
  "lira", "naira", "rand", "shillings?", "kronor", "kroner", "krona", "krone", "zloty", "forint",
  "dong", "bucks", "quid",
].join("|");

/** Units and magnitudes written after an amount ("{f1} kg", "{f1} k"). Matched in any case. */
const UNITS = [
  "kg", "mg", "g", "t", "lbs?", "oz", "ml", "l", "mm", "cm", "m", "km", "ft",
  "k", "mn", "bn", "pct", "bps",
].join("|");

const NOT_A_WORD_AFTER = "(?![\\p{L}\\p{N}\\p{Pd}'])";

/** Text before a token that changes its figure. Each is tested on its own; any hit is a problem. */
const TOKEN_PREFIX: readonly RegExp[] = [
  // A sign or operator: "-{f1}", "+ {f1}", "× {f1}".
  /[+\-−±∓×÷]\s*$/u,
  // A letter, digit or dash touching the token: "x{f1}", "2{f1}", "–{f1}". Chinese characters
  // may touch a token ("确认{f1}的交货"), because Chinese puts no spaces between words.
  /(?!\p{Script=Han})[\p{L}\p{N}\p{Pd}]$/u,
  // A rank or ratio mark touching the token: "#{f1}", "/{f1}".
  /[#№/]$/u,
  // Chinese rank or negative: "第{f1}", "负{f1}", "負{f1}".
  /(?:第|负|負)\s*$/u,
  // A currency code or letter sign: "USD {f1}", "RM {f1}", "Rp {f1}".
  new RegExp(`(?<![\\p{L}\\p{N}])(?:${ISO_4217})\\s*$`, "u"),
  new RegExp(`(?<![\\p{L}\\p{N}])(?:${CURRENCY_LETTERS})\\.?\\s*$`, "iu"),
];

/** Text after a token that changes its figure. */
const TOKEN_SUFFIX: readonly RegExp[] = [
  // A sign or operator. A spaced hyphen is left alone, since prose uses it as a dash.
  /^\s*[+−±∓×÷]/u,
  // A letter or digit touching the token: "{f1}k", "{f1}0", "{f1}th". Chinese may touch.
  /^(?!\p{Script=Han})[\p{L}\p{N}]/u,
  // A dash joining a word: "{f1}-day".
  /^\p{Pd}[\p{L}\p{N}]/u,
  // A ratio: "{f1}/kg", "{f1}/{f2}".
  /^\//u,
  // A Chinese measure word, magnitude or currency touching the token: "{f1}件", "{f1}万".
  /^(?:[件个個克天日号號张張家份笔筆次倍元块塊万萬亿億千百吨噸斤周週月年岁歲]|令吉|美元|欧元|歐元|英镑|英鎊|日元|港元|新元|人民币|人民幣|小时|小時|分钟|分鐘)/u,
  // A currency code, letter sign, currency name or unit after the token: "{f1} USD", "{f1} kg".
  new RegExp(`^\\s*(?:${ISO_4217})(?![\\p{L}\\p{N}])`, "u"),
  new RegExp(`^\\s*(?:${CURRENCY_LETTERS})(?![\\p{L}\\p{N}])`, "iu"),
  new RegExp(`^\\s*(?:${CURRENCY_WORDS})(?![\\p{L}\\p{N}])`, "iu"),
  new RegExp(`^\\s*(?:${UNITS})${NOT_A_WORD_AFTER}`, "iu"),
];

/**
 * How much text on each side of a token the attachment rules read. Every rule looks only at
 * the few characters next to the token, so a window keeps the check linear in the length of
 * the text however many tokens it has. The start of a cut window is marked so a Markdown
 * bullet is only ever recognized at a real line start.
 */
const NEIGHBOR_WINDOW = 128;

// Characters that normalize into a combining mark: every mark, plus the only four other code
// points whose decomposition starts with one (Thai and Lao AM, halfwidth katakana sound marks).
const BECOMES_MARK = /[\p{M}\u0E33\u0EB3\uFF9E\uFF9F]{30}/gu;

/**
 * NFKC-normalize text for the rules. Normalizing reorders each run of combining marks, which
 * takes time quadratic in the run's length, so first break every run after 30 marks with a
 * combining grapheme joiner (U+034F), as Unicode's Stream-Safe Text Format does (UAX #15).
 * The result is only matched against, never shown, so the joiners change nothing a reader sees.
 */
export function normalizeForRules(text: string): string {
  return text.replace(BECOMES_MARK, "$&\u034F").normalize("NFKC");
}

/** The text just before a token, normalized for the attachment rules. */
export function textBefore(part: string, index: number): string {
  const start = Math.max(0, index - NEIGHBOR_WINDOW);
  return normalizeForRules((start > 0 ? "\u0000" : "") + part.slice(start, index));
}

/** The text just after a token, normalized for the attachment rules. */
export function textAfter(part: string, end: number): string {
  return normalizeForRules(part.slice(end, end + NEIGHBOR_WINDOW));
}

/** Another token directly after this one: "{f1}{f2}" would read as one run of digits. */
export const TOKEN_TOUCHES_TOKEN = /^\{f[1-9]\d*\}/u;

/**
 * Another token joined to this one, with no space, by a mark that builds numbers: "{f1}.{f2}"
 * reads "14.14", "{f1},{f2}" like a thousands group, "{f1}:{f2}" like a time, "{f1}-{f2}" like a
 * range. Read from the raw text, so Chinese clause punctuation ("{f1}，{f2}", "{f1}：{f2}",
 * "{f1}、{f2}") still passes; normalizing would turn "，" and "：" into "," and ":".
 */
const TOKEN_JOINED_TO_TOKEN = /^(?:[.,:'’·٫٬．]|\p{Pd})\{f[1-9]\d*\}/u;

/** True when the token ending at `end` is joined to the next token by a number-building mark. */
export function joinedToNextToken(part: string, end: number): boolean {
  return TOKEN_JOINED_TO_TOKEN.test(part.slice(end, end + 16));
}

// A Markdown list bullet ("- {f1} is due today") is not a minus sign.
const BULLET_BEFORE = /(?:^|\n)[ \t]*[-+*•][ \t]+$/u;

/** True when the text before a token changes the token's figure. */
export function attachedBefore(before: string): boolean {
  if (BULLET_BEFORE.test(before)) return false;
  return TOKEN_PREFIX.some((rule) => rule.test(before));
}

/** True when the text after a token changes the token's figure. */
export function attachedAfter(after: string): boolean {
  return TOKEN_SUFFIX.some((rule) => rule.test(after));
}
