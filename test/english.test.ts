import { describe, expect, it } from "vitest";
import { checkProse } from "../src/index.js";
import { expectRejected, expectUnchanged, storeFacts } from "./helpers.js";

describe("English number words", () => {
  it.each([
    "One box is missing.",
    "Twelve orders are late.",
    "They ordered twenty-one units.",
    "This would save thirty dollars.",
    "The order is worth a hundred thousand dollars.",
    "It would cost a million.",
    "Sales reached two billion.",
    "Half the stock is gone.",
    "It costs double the quote.",
    "Triple the order for the holiday.",
    "The stock turned over twice.",
    "It sold out thrice.",
    "Order a dozen tins.",
    "Zero returns this week.",
    "Twice as late as usual.",
    "A third of the orders are late.",
    "A quarter of the stock is damaged.",
    "Two thirds of the stock sold.",
  ])("rejects the spelled-out figure in %s", (text) => {
    expectRejected(text, "number-words");
  });
});

describe("English ordinals that claim a figure", () => {
  it.each([
    "Delivery is on the fourth of December.",
    "It is due on the first.",
    "It arrives May fourth.",
    "The twelfth order is missing.",
    "It is the second-largest order.",
    "This is the third week it slipped.",
    "It is the hundredth order this year.",
    "The delivery finished first.",
    "The north store ranked second.",
    "Check who arrived first.",
    "Check whether it arrived first.",
  ])("rejects %s", (text) => {
    expectRejected(text, "number-words");
  });
});

describe("ordinary English that only looks numeric", () => {
  it.each([
    "One of the orders needs attention.",
    "Review the orders one by one.",
    "Which one is held?",
    "No one has approved it yet.",
    "Each one needs a signature.",
    "It was a one-off delay.",
    "Pick the one that ships soonest.",
    "The suppliers copy one another.",
    "One way to fix it is to call the supplier.",
    "The first step is to check the quote.",
    "Do this first thing this morning.",
    "First, review the supplier's reply.",
    "Second, call the warehouse.",
    "Check the late order first.",
    "Approve the restock request first.",
    "Double-check the quote before calling.",
    "A second supplier also quoted.",
    "Approve it once the quote lands.",
    "It is the single biggest risk.",
    "Wait a second before you approve.",
    "At first the supplier agreed.",
    "Someone has to sign it.",
    "Prices are listed in dollars.",
    "Several orders are late.",
    "A few suppliers raised prices.",
    "Most orders arrived on time.",
    "None of the orders are late.",
    "A third supplier also quoted.",
  ])("accepts %s", (text) => {
    expectUnchanged(text);
  });
});

describe("reporting windows", () => {
  it.each([
    "Over the last three months the rate rose.",
    "In the past twelve months, sales were flat.",
    "Compared with the same three months a year earlier, it is higher.",
    "The previous six months were calmer.",
  ])("accepts the window named in %s", (text) => {
    expectUnchanged(text);
  });

  it.each(["Stock sits for three months.", "Three suppliers raised their prices.", "It took twelve days.", "Over the last two weeks it slipped."])(
    "still rejects a figure that is not a window: %s",
    (text) => {
      expectRejected(text, "number-words");
    },
  );
});

describe("percentages in English", () => {
  it.each([
    "The share is {f1} per cent.",
    "The share is {f1} percent.",
    "The share is {f1}%.",
    "Most of the figure is percent of the budget.",
    "It rose a few pct.",
    "Defects fell a few ‰.",
  ])("rejects %s", (text) => {
    expectRejected(text, "percent-or-currency");
  });

  it("accepts a percentage that comes from a fact", () => {
    expect(checkProse("{f4} of orders arrived late.", storeFacts())).toBe("12% of orders arrived late.");
  });
});
