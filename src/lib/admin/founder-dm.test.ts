import { describe, expect, it } from "vitest";
import { founderDmRecipients, personalizeFounderDm } from "./founder-dm";

describe("founderDmRecipients", () => {
  const profiles = [
    { id: "me", is_banned: false },
    { id: "new", is_banned: false },
    { id: "talked", is_banned: false },
    { id: "blocked", is_banned: false },
    { id: "banned", is_banned: true },
  ];

  it("skips the sender, banned accounts, people already talked to, and blocks", () => {
    expect(
      founderDmRecipients({
        senderId: "me",
        profiles,
        talkedTo: new Set(["talked"]),
        blocked: new Set(["blocked"]),
      }),
    ).toEqual(["new"]);
  });

  it("reaches everyone else when nobody's been talked to", () => {
    expect(
      founderDmRecipients({ senderId: "me", profiles, talkedTo: new Set(), blocked: new Set() }),
    ).toEqual(["new", "talked", "blocked"]);
  });
});

describe("personalizeFounderDm", () => {
  it("uses the display name, falling back to the username", () => {
    expect(personalizeFounderDm("Hey {name}!", { username: "e30life", display_name: "Mike" })).toBe("Hey Mike!");
    expect(personalizeFounderDm("Hey {name}!", { username: "e30life", display_name: "  " })).toBe("Hey e30life!");
  });

  it("leaves a message without the token as written", () => {
    expect(personalizeFounderDm("Thanks for being here.", { username: "a", display_name: null })).toBe(
      "Thanks for being here.",
    );
  });
});
