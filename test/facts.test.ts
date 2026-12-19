import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { Facts, citedFactIds, factSchema, factsStillMatch } from "../src/index.js";

describe("Facts", () => {
  it("numbers facts f1, f2, f3 in the order they are added", () => {
    const facts = new Facts();
    expect(facts.add("Open orders", "5 orders").id).toBe("f1");
    expect(facts.add("Late orders", "2 orders").id).toBe("f2");
    expect(facts.add("Next delivery", "Tuesday").id).toBe("f3");
    expect(facts.all().map((fact) => fact.id)).toEqual(["f1", "f2", "f3"]);
  });

  it("returns the existing fact when the same label and display are added again", () => {
    const facts = new Facts();
    const first = facts.add("Open orders", "5 orders");
    const again = facts.add("Open orders", "5 orders");
    expect(again).toBe(first);
    expect(facts.all()).toHaveLength(1);
  });

  it("treats a different display, label or value as a new fact", () => {
    const facts = new Facts();
    facts.add("Open orders", "5 orders", 5);
    expect(facts.add("Open orders", "6 orders", 6).id).toBe("f2");
    expect(facts.add("Closed orders", "5 orders", 5).id).toBe("f3");
    expect(facts.add("Open orders", "5 orders", 50).id).toBe("f4");
  });

  it("looks facts up by id", () => {
    const facts = new Facts();
    const fact = facts.add("Open orders", "5 orders");
    expect(facts.get("f1")).toEqual({ id: "f1", label: "Open orders", display: "5 orders" });
    expect(facts.get(fact.id)).toBe(fact);
    expect(facts.get("f2")).toBeUndefined();
    expect(facts.get("1")).toBeUndefined();
  });

  it("keeps the machine value behind a display, and only finite numbers", () => {
    const facts = new Facts();
    const quantity = facts.add("Suggested order quantity", "40 boxes", 40);
    const label = facts.add("Supplier", "the north warehouse");
    const broken = facts.add("Ratio", "not available", Number.NaN);
    const endless = facts.add("Ceiling", "no limit", Number.POSITIVE_INFINITY);
    expect(facts.value(quantity.id)).toBe(40);
    expect(facts.value(label.id)).toBeUndefined();
    expect(facts.value(broken.id)).toBeUndefined();
    expect(facts.value(endless.id)).toBeUndefined();
    expect(facts.value("f99")).toBeUndefined();
  });

  it("freezes facts so a caller cannot change a display after the check", () => {
    const facts = new Facts();
    const fact = facts.add("Open orders", "5 orders");
    expect(Object.isFrozen(fact)).toBe(true);
    expect(() => {
      (fact as { display: string }).display = "500 orders";
    }).toThrow(TypeError);
    expect(facts.get("f1")?.display).toBe("5 orders");
  });

  it("returns a fresh array from all()", () => {
    const facts = new Facts();
    facts.add("Open orders", "5 orders");
    facts.all().pop();
    expect(facts.all()).toHaveLength(1);
  });
});

describe("Facts.from", () => {
  const saved = [
    { id: "f1", label: "Open orders", display: "5 orders" },
    { id: "f4", label: "Late orders", display: "2 orders" },
  ];

  it("keeps saved ids so saved tokens still resolve", () => {
    const facts = Facts.from(saved);
    expect(facts.get("f4")?.display).toBe("2 orders");
    expect(facts.all()).toEqual(saved);
  });

  it("numbers new facts after the highest saved id", () => {
    const facts = Facts.from(saved);
    expect(facts.add("Next delivery", "Tuesday").id).toBe("f5");
  });

  it("returns a saved fact when the same label and display are added", () => {
    const facts = Facts.from(saved);
    expect(facts.add("Late orders", "2 orders").id).toBe("f4");
  });

  it("accepts an empty list", () => {
    expect(Facts.from([]).all()).toEqual([]);
    expect(Facts.from([]).add("Open orders", "5 orders").id).toBe("f1");
  });

  it.each([
    ["not an array", { id: "f1", label: "Open orders", display: "5 orders" }],
    ["a zero id", [{ id: "f0", label: "Open orders", display: "5 orders" }]],
    ["a capital F", [{ id: "F1", label: "Open orders", display: "5 orders" }]],
    ["a leading zero", [{ id: "f01", label: "Open orders", display: "5 orders" }]],
    ["a missing display", [{ id: "f1", label: "Open orders" }]],
    ["an extra key", [{ id: "f1", label: "Open orders", display: "5 orders", value: 5 }]],
    ["a repeated id", [{ id: "f1", label: "Open orders", display: "5 orders" }, { id: "f1", label: "Late", display: "2" }]],
  ])("rejects %s", (_name, list) => {
    expect(() => Facts.from(list)).toThrow(ZodError);
  });
});

describe("factSchema", () => {
  it("accepts a well-formed fact", () => {
    expect(factSchema.parse({ id: "f12", label: "Open orders", display: "5 orders" })).toEqual({
      id: "f12",
      label: "Open orders",
      display: "5 orders",
    });
  });

  it("explains a bad id", () => {
    const result = factSchema.safeParse({ id: "fact-1", label: "Open orders", display: "5 orders" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("A fact id is f1, f2, f3 and so on.");
  });
});

describe("factsStillMatch", () => {
  const saved = [
    { id: "f1", label: "Open orders", display: "5 orders" },
    { id: "f2", label: "Next delivery", display: "Tuesday" },
  ];

  it("is true when every saved fact has the same label and display today, whatever its id", () => {
    const today = [
      { id: "f1", label: "Next delivery", display: "Tuesday" },
      { id: "f2", label: "Open orders", display: "5 orders" },
      { id: "f3", label: "Something new", display: "unused" },
    ];
    expect(factsStillMatch(saved, today)).toBe(true);
  });

  it("is false when a saved figure changed", () => {
    expect(factsStillMatch(saved, [saved[0]!, { ...saved[1]!, display: "Wednesday" }])).toBe(false);
  });

  it("is false when a saved label changed", () => {
    expect(factsStillMatch(saved, [saved[0]!, { ...saved[1]!, label: "Next pickup" }])).toBe(false);
  });

  it("is false when a saved fact is gone", () => {
    expect(factsStillMatch(saved, [saved[0]!])).toBe(false);
  });

  it("is true for an answer that cites no facts", () => {
    expect(factsStillMatch([], [])).toBe(true);
  });

  it("works on facts from a live table", () => {
    const facts = new Facts();
    facts.add("Open orders", "5 orders");
    facts.add("Next delivery", "Tuesday");
    expect(factsStillMatch(saved, facts.all())).toBe(true);
  });
});

describe("citedFactIds", () => {
  it("lists each cited id once", () => {
    expect(citedFactIds("{f1} and {f3}, then {f1} again.")).toEqual(new Set(["f1", "f3"]));
  });

  it("ignores text that only looks like a token", () => {
    expect(citedFactIds("{ f1 } {f0} {F2} {f01} {fact4}")).toEqual(new Set());
  });

  it("finds tokens written against Chinese characters", () => {
    expect(citedFactIds("请确认{f2}的报价。")).toEqual(new Set(["f2"]));
  });
});
