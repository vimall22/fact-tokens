import { describe, expect, it } from "vitest";
import { checkProse } from "../src/index.js";
import { expectRejected, problemsIn, storeFacts } from "./helpers.js";

describe("Malay number words", () => {
  it.each([
    ["three hundred days", "Pembekal itu lewat tiga ratus hari."],
    ["twenty units", "Pesan dua puluh unit lagi."],
    ["three suppliers", "Tiga pembekal menaikkan harga."],
    ["half the stock", "Separuh stok belum terjual."],
    ["a thousand tins", "Seribu tin sudah dihantar."],
    ["two million", "Nilainya dua juta."],
    ["eleven orders", "Sebelas pesanan lewat."],
    ["zero returns", "Pulangan sifar minggu ini."],
    ["double the price", "Harganya berganda."],
    ["a third", "Sepertiga pesanan lewat."],
  ])("rejects %s: %s", (_name, text) => {
    expectRejected(text, "number-words");
  });
});

describe("Malay ordinals that claim a figure", () => {
  it.each([
    ["the third week", "Ini minggu ketiga pesanan lewat."],
    ["second place", "Kedai utara di tempat kedua."],
    ["the second largest", "Ini pesanan kedua terbesar."],
    ["the first day", "Pada hari yang pertama, stok habis."],
  ])("rejects %s: %s", (_name, text) => {
    expectRejected(text, "number-words");
  });
});

describe("ordinary Malay that only looks numeric", () => {
  it.each([
    ["one of the suppliers", "Salah satu pembekal lewat {f3}."],
    ["one by one", "Semak pesanan satu per satu."],
    ["a reporting window", "Dalam tiga bulan lepas, harga naik {f4}."],
    ["both", "Kedua-dua pembekal sudah menjawab."],
    ["the first step", "Langkah pertama ialah menyemak sebut harga."],
    ["once", "Luluskan sekali sahaja."],
  ])("accepts %s: %s", (_name, text) => {
    expect(problemsIn(text)).toEqual([]);
  });
});

describe("Malay percentages and money", () => {
  it("rejects the word for percent", () => {
    expectRejected("Upah naik lima peratus.", "percent-or-currency");
    expectRejected("Upah naik {f4} peratus.", "percent-or-currency");
  });

  it("rejects ringgit and sen written against a token", () => {
    expectRejected("Bayar RM {f2} hari ini.", "attached-to-token");
    expectRejected("Bayar {f2} ringgit hari ini.", "attached-to-token");
    expectRejected("Bayar {f2} sen hari ini.", "attached-to-token");
  });

  it("rejects two tokens joined into one figure", () => {
    expectRejected("Harga {f1},{f4} sahaja.", "touching-tokens");
    expectRejected("Hantar pada {f1}:{f4} pagi.", "touching-tokens");
  });

  it("accepts a list of tokens with a comma and a space", () => {
    expect(problemsIn("{f1}, {f2} dan {f3} sudah lewat.")).toEqual([]);
  });

  it("fills tokens in a Malay sentence", () => {
    expect(checkProse("Tinggal {f1} sahaja. Pesan sebelum {f3}.", storeFacts())).toBe(
      "Tinggal 14 tins sahaja. Pesan sebelum May 4, 2027.",
    );
  });
});
