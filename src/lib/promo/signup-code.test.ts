import { describe, expect, it } from "vitest";
import { findSignupCode } from "@/lib/promo/signup-code";

describe("findSignupCode", () => {
  it("matches the code however it's typed", () => {
    expect(findSignupCode("SORZA300")?.points).toBe(300);
    expect(findSignupCode("sorza300")?.code).toBe("SORZA300");
    expect(findSignupCode(" Sorza 300 ")?.id).toBe("promo_code_sorza300");
    expect(findSignupCode("#sorza300")).not.toBeNull();
  });

  it("is null for usernames and anything else", () => {
    expect(findSignupCode("turbo_dan")).toBeNull();
    expect(findSignupCode("sorza30")).toBeNull();
    expect(findSignupCode("")).toBeNull();
  });
});
