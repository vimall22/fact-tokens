import { describe, expect, it } from "vitest";
import { Facts, checkProse } from "../src/index.js";
import { expectRejected, problemsIn, storeFacts } from "./helpers.js";
import { ISO_4217_LIST_ONE } from "./iso-4217.js";

// A token's display already carries its unit, sign and currency ("USD 1,240.50", "14 tins").
// Anything the model writes against a token can change the figure, so it is refused.

describe("signs and operators against a token", () => {
  it.each([
    "Subtract -{f2} from the budget.",
    "The change is - {f2}.",
    "The change is −{f2}.",
    "The change is + {f2}.",
    "The change is ±{f2}.",
    "Multiply by × {f1}.",
    "Split it ÷ {f1}.",
    "The change is –{f2}.",
    "The change is {f2} + more.",
    "The change is {f2}−.",
  ])("rejects %s", (text) => {
    expectRejected(text, "attached-to-token");
  });

  it("allows a spaced hyphen after a token, which prose uses as a dash", () => {
    expect(problemsIn("Paint is low - {f1} - so reorder.")).toEqual(["attached-to-token"]);
    expect(problemsIn("Paint is low: {f1} - so reorder.")).toEqual([]);
  });
});

describe("letters, digits and marks touching a token", () => {
  it.each([
    ["a magnitude", "Budget {f2}k."],
    ["an ordinal suffix", "It is the {f1}th tin."],
    ["a multiplier", "Order x{f1}."],
    ["a digit after", "Order {f1}0."],
    ["a digit before", "Order 2{f1}."],
    ["a dash joining a word", "Plan a {f1}-day wait."],
    ["a ratio", "That is {f2}/kg."],
    ["a ratio of two tokens", "Delivered {f1}/{f4}."],
    ["a rank mark", "It is #{f1} on the list."],
  ])("rejects %s: %s", (_name, text) => {
    expectRejected(text, "attached-to-token");
  });
});

describe("currency next to a token", () => {
  it.each(["USD", "EUR", "GBP", "JPY", "CNY", "MYR", "SGD", "IDR", "INR", "AUD", "CAD", "CHF", "BRL", "ZAR", "AED", "XAU"])(
    "rejects the ISO 4217 code %s before or after a token",
    (code) => {
      expectRejected(`Allow ${code} {f2} for paint.`, "attached-to-token");
      expectRejected(`Allow {f2} ${code} for paint.`, "attached-to-token");
      expectRejected(`Allow ${code}{f2} for paint.`, "attached-to-token");
    },
  );

  it("rejects every code in ISO 4217 List One, and the withdrawn codes still in use", () => {
    expect(ISO_4217_LIST_ONE).toHaveLength(178);
    for (const code of [...ISO_4217_LIST_ONE, "ANG", "BGN", "CUC", "HRK", "SLL", "ZWL"]) {
      expect(problemsIn(`Allow ${code} {f2} for paint.`), `${code} before a token`).toContain("attached-to-token");
      expect(problemsIn(`Allow {f2} ${code} for paint.`), `${code} after a token`).toContain("attached-to-token");
    }
  });

  it.each(["usd {f2}", "{f2} eur", "myr {f2}", "{f2} sgd"])("rejects a common code typed in lower case: %s", (text) => {
    expectRejected(`Allow ${text}.`, "attached-to-token");
  });

  it.each(["RM {f2}", "rm {f2}", "Rp {f2}", "Rs. {f2}", "{f2} kr", "{f2} zł", "{f2} Kč", "{f2} Ft", "RMB {f2}"])(
    "rejects a currency sign written in letters: %s",
    (text) => {
      expectRejected(`Allow ${text}.`, "attached-to-token");
    },
  );

  it.each(["{f2} dollars", "{f2} cents", "{f2} euros", "{f2} pounds", "{f2} yen", "{f2} ringgit", "{f2} rupees", "{f2} pesos"])(
    "rejects a currency name after a token: %s",
    (text) => {
      expectRejected(`Allow ${text}.`, "attached-to-token");
    },
  );

  it.each(["$ {f2}", "${f2}", "€{f2}", "{f2} €", "£{f2}", "¥{f2}", "₹{f2}", "₩{f2}", "S$ {f2}", "฿{f2}", "₱{f2}"])(
    "rejects a currency symbol near a token: %s",
    (text) => {
      expectRejected(`Allow ${text}.`, "percent-or-currency");
    },
  );

  it("matches ISO codes in capitals only, since some are English words", () => {
    // ALL, TRY and TOP are currency codes; "all", "try" and "top" are not.
    expect(problemsIn("Check all {f1} on the top shelf.")).toEqual([]);
    expect(problemsIn("Try {f3} for the delivery.")).toEqual([]);
  });

  it("leaves an ordinary word after a token alone", () => {
    const facts = storeFacts();
    expect(checkProse("{f1} won the shelf space.", facts)).toBe("14 tins won the shelf space.");
    expect(checkProse("Order {f1} today.", facts)).toBe("Order 14 tins today.");
  });
});

describe("units and magnitudes next to a token", () => {
  it.each(["{f1} kg", "{f1}kg", "{f1} g", "{f1} lbs", "{f1} ml", "{f1} km", "{f1} k", "{f1} bn", "{f1} mn", "{f1} m", "{f1} bps", "{f1} pct"])(
    "rejects %s",
    (text) => {
      expectRejected(`Order ${text} now.`, "attached-to-token");
    },
  );

  it("does not mistake the start of a word for a unit", () => {
    const counts = new Facts();
    const shirts = counts.add("T-shirts to reorder", "40");
    expect(checkProse(`Order {${shirts.id}} t-shirts.`, counts)).toBe("Order 40 t-shirts.");
    const facts = storeFacts();
    expect(checkProse("{f1} might last the week.", facts)).toBe("14 tins might last the week.");
    expect(checkProse("{f1} go out today.", facts)).toBe("14 tins go out today.");
  });
});

describe("Chinese next to a token", () => {
  it("lets Chinese characters touch a token, since Chinese has no spaces", () => {
    expect(checkProse("油漆还剩{f1}。", storeFacts())).toBe("油漆还剩14 tins。");
    expect(checkProse("请先确认{f2}的报价。", storeFacts())).toBe("请先确认USD 1,240.50的报价。");
  });

  it.each([
    ["a magnitude (ten thousand)", "预算是{f2}万。"],
    ["a magnitude (hundred million)", "预算是{f2}亿。"],
    ["a measure word", "共{f1}件。"],
    ["a month count", "要多付{f1}个月。"],
    ["a year", "要等{f1}年。"],
    ["a currency name", "预算是{f2}美元。"],
    ["a currency name (ringgit)", "预算是{f2}令吉。"],
    ["a rank", "它排第{f1}。"],
    ["a negative", "变化是负{f2}。"],
  ])("rejects %s: %s", (_name, text) => {
    expectRejected(text, "attached-to-token");
  });
});
