import { describe, expect, it } from "vitest";
import { checkProse } from "../src/index.js";
import { expectRejected, problemsIn, storeFacts } from "./helpers.js";

describe("Chinese numerals", () => {
  it.each([
    ["three hundred units", "三百件还没交货。"],
    ["three days late", "这批货迟了三天。"],
    ["two suppliers", "两家供应商还没报价。"],
    ["one month", "已经一个月没有交货。"],
    ["thirty million", "这批货值三千万。"],
    ["twelve", "还剩十二。"],
    ["half", "一半的库存卖不动。"],
    ["half a month", "等了半个月。"],
    ["double", "价格翻倍了。"],
    ["a numeral with zero", "仓库里有一〇二。"],
    ["one third", "三分之一的订单迟交。"],
    ["one tenth", "十分之一的货有问题。"],
  ])("rejects %s: %s", (_name, text) => {
    expectRejected(text, "number-words");
  });

  it("rejects a rank", () => {
    expectRejected("这是第三张迟交的采购单。", "number-words");
  });

  it("rejects a percentage written in words", () => {
    expectRejected("工钱涨了百分之五。", "percent-or-currency");
  });
});

describe("ordinary Chinese that only looks numeric", () => {
  it.each([
    ["a supplier (the article 一)", "请先和一家供应商确认{f2}。"],
    ["a reporting window", "过去三个月的价格{f4}。"],
    ["must", "一定要先确认{f2}的报价。"],
    ["the only choice; must not wait", "这是唯一的选择，千万别等。"],
    ["very important", "十分重要：先批准{f2}。"],
    ["in case", "万一供应商迟交，先通知仓库。"],
    ["one by one", "请一一核对。"],
    ["together", "一起确认{f3}的交货。"],
    ["the first step", "第一步是核对报价。"],
    ["the first thing", "第一件事是核对报价。"],
  ])("accepts %s: %s", (_name, text) => {
    expect(problemsIn(text)).toEqual([]);
  });
});

describe("Chinese with tokens", () => {
  it("fills a token written against Chinese characters", () => {
    expect(checkProse("油漆还剩{f1}，请在{f3}前补货。", storeFacts())).toBe("油漆还剩14 tins，请在May 4, 2027前补货。");
  });

  it("rejects two tokens joined into one figure", () => {
    expectRejected("价格是{f1}.{f4}。", "touching-tokens");
    expectRejected("时间是{f1}:{f4}。", "touching-tokens");
  });

  it("accepts Chinese clause punctuation between tokens, with no space", () => {
    expect(problemsIn("{f1}、{f2}和{f3}都要确认。")).toEqual([]);
    expect(problemsIn("{f1}，{f2}。")).toEqual([]);
    expect(problemsIn("{f1}：{f2}。")).toEqual([]);
  });

  it("rejects a numeral glued to everyday words", () => {
    // "千万" alone means "must"; with a numeral before it, it is thirty million.
    expectRejected("预算是三千万。", "number-words");
  });
});

describe("Traditional Chinese", () => {
  it.each([
    ["two suppliers", "兩家供應商還沒報價。"],
    ["thirty million", "這批貨值三千萬。"],
    ["three months late", "遲了三個月。"],
    ["half a month", "等了半個月。"],
    ["three hours", "延誤三小時。"],
  ])("rejects %s: %s", (_name, text) => {
    expectRejected(text, "number-words");
  });

  it.each([
    ["must not wait", "這是唯一的選擇，千萬別等。"],
    ["a reporting window", "過去三個月的價格{f4}。"],
    ["in case", "萬一供應商遲交，先通知倉庫。"],
  ])("accepts %s: %s", (_name, text) => {
    expect(problemsIn(text)).toEqual([]);
  });

  it.each([
    ["a magnitude", "預算是{f2}萬。"],
    ["a measure word", "共{f1}個。"],
    ["a currency name", "預算是{f2}歐元。"],
    ["a negative", "變化是負{f2}。"],
  ])("rejects %s against a token: %s", (_name, text) => {
    expectRejected(text, "attached-to-token");
  });
});
