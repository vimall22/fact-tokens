import { describe, it } from "vitest";
import type { ProblemCode } from "../src/index.js";
import { expectRejected } from "./helpers.js";

// Every rejection class, written in each language. The language files hold the finer cases;
// this table shows that no class is checked in English only.

const cases: [ProblemCode, string, string, string][] = [
  // code, English, Malay, Chinese
  ["unknown-fact", "{f99} are late.", "{f99} lewat.", "{f99}迟交了。"],
  ["malformed-token", "Order { f1 } today.", "Pesan { f1 } hari ini.", "今天订{ f1 }。"],
  ["touching-tokens", "Order {f1}{f2} today.", "Pesan {f1}{f2} hari ini.", "今天订{f1}{f2}。"],
  ["touching-tokens", "Order {f1}.{f2} today.", "Pesan {f1},{f2} hari ini.", "价格是{f1}.{f2}。"],
  ["attached-to-token", "Allow USD {f2}.", "Bayar RM {f2}.", "预算是{f2}万。"],
  ["digits", "Order 40 tins.", "Pesan 40 tin.", "订40罐。"],
  ["number-words", "Order forty tins.", "Pesan empat puluh tin.", "订四十罐。"],
  ["number-words", "It is the third week.", "Ini minggu ketiga.", "这是第三周。"],
  ["percent-or-currency", "Prices rose a few percent.", "Harga naik beberapa peratus.", "价格涨了百分之几。"],
  ["percent-or-currency", "Allow $ {f2}.", "Bayar $ {f2}.", "预算是${f2}。"],
];

describe.each(cases)("%s", (code, english, malay, chinese) => {
  it.each([
    ["English", english],
    ["Malay", malay],
    ["Chinese", chinese],
  ])("in %s: %s", (_language, text) => {
    expectRejected(text, code);
  });
});
