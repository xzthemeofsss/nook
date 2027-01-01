import { describe, expect, it } from "vite-plus/test";
import { extractSingleUserToken } from "./single-user-session";

describe("extractSingleUserToken", () => {
  it("extracts a token when both session.token and user.id are present", () => {
    expect(
      extractSingleUserToken({
        session: { token: "tok_123" },
        user: { id: "user_1" },
      }),
    ).toBe("tok_123");
  });

  it("returns null when session or user is missing or invalid", () => {
    expect(extractSingleUserToken(null)).toBeNull();
    expect(extractSingleUserToken({})).toBeNull();
    expect(
      extractSingleUserToken({ session: { token: "" }, user: { id: "u" } }),
    ).toBeNull();
    expect(
      extractSingleUserToken({ session: { token: "tok" }, user: null }),
    ).toBeNull();
  });
});
