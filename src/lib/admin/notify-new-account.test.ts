import { describe, expect, it } from "vitest";
import { newAccountPush, signupMethod } from "@/lib/admin/notify-new-account";

describe("newAccountPush", () => {
  it("names the person and how they signed up, with the day's count", () => {
    expect(newAccountPush({ username: "greenbean", method: "Google", inLastDay: 4 })).toEqual({
      title: "New account on SORZA",
      body: "@greenbean signed up with Google · 4 in the last 24 hours",
      url: "/admin/users",
    });
  });

  it("doesn't show the placeholder name an account gets before it picks one", () => {
    expect(newAccountPush({ username: "user_1a2b3c4d", method: "Apple", inLastDay: 1 }).body).toBe(
      "Someone signed up with Apple · 1 in the last 24 hours",
    );
    expect(newAccountPush({ username: null, method: null, inLastDay: 2 }).body).toBe(
      "Someone signed up · 2 in the last 24 hours",
    );
  });

  it("leaves the count off when it couldn't be read", () => {
    expect(newAccountPush({ username: "xlv", method: "email", inLastDay: null }).body).toBe("@xlv signed up with email");
  });
});

describe("signupMethod", () => {
  it("reads the provider the account was created with", () => {
    expect(signupMethod("google")).toBe("Google");
    expect(signupMethod("apple")).toBe("Apple");
    expect(signupMethod("email")).toBe("email");
    expect(signupMethod(undefined)).toBeNull();
    expect(signupMethod("something-new")).toBeNull();
  });
});
