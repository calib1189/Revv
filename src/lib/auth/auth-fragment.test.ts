import { describe, expect, it } from "vitest";
import { parseAuthFragment } from "@/lib/auth/auth-fragment";

describe("auth fragment", () => {
  it("reads a reset link's session", () => {
    expect(parseAuthFragment("#access_token=a.b.c&expires_in=3600&refresh_token=r1&token_type=bearer&type=recovery")).toEqual({
      kind: "session",
      accessToken: "a.b.c",
      refreshToken: "r1",
      type: "recovery",
    });
  });

  it("reads an expired link", () => {
    expect(parseAuthFragment("#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid")).toEqual({ kind: "error", code: "otp_expired" });
  });

  it("is nothing without tokens", () => {
    expect(parseAuthFragment("")).toEqual({ kind: "none" });
    expect(parseAuthFragment("#access_token=only")).toEqual({ kind: "none" });
  });
});
