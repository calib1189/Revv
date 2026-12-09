import { describe, expect, it } from "vitest";
import { parseDollarsToCents, parsePercentToBps, parseRefCode } from "@/lib/creators/parse";

describe("parsePercentToBps", () => {
  it("reads whole and decimal percentages", () => {
    expect(parsePercentToBps("15")).toBe(1500);
    expect(parsePercentToBps("15%")).toBe(1500);
    expect(parsePercentToBps("12.5")).toBe(1250);
    expect(parsePercentToBps("0")).toBe(0);
    expect(parsePercentToBps("100")).toBe(10000);
  });

  it("rejects anything else", () => {
    expect(parsePercentToBps("101")).toBeNull();
    expect(parsePercentToBps("-5")).toBeNull();
    expect(parsePercentToBps("ten")).toBeNull();
    expect(parsePercentToBps("")).toBeNull();
  });
});

describe("parseDollarsToCents", () => {
  it("reads dollar amounts as whole cents", () => {
    expect(parseDollarsToCents("$12.50")).toBe(1250);
    expect(parseDollarsToCents("12.5")).toBe(1250);
    expect(parseDollarsToCents("1,200")).toBe(120000);
    expect(parseDollarsToCents("0.01")).toBe(1);
  });

  it("rejects zero, negatives, junk and fractions of a cent", () => {
    expect(parseDollarsToCents("0")).toBeNull();
    expect(parseDollarsToCents("-3")).toBeNull();
    expect(parseDollarsToCents("1.005")).toBeNull();
    expect(parseDollarsToCents("abc")).toBeNull();
  });
});

describe("parseRefCode", () => {
  it("normalises a code", () => {
    expect(parseRefCode(" SixGarage ")).toBe("sixgarage");
    expect(parseRefCode("@six_garage")).toBe("six_garage");
  });

  it("rejects bad codes", () => {
    expect(parseRefCode("ab")).toBeNull();
    expect(parseRefCode("six garage")).toBeNull();
  });
});
