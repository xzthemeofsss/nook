import { buildAgentEmail } from "@kaneo/permissions";
import { describe, expect, it } from "vite-plus/test";
import { ApiError } from "../../errors/api-error";
import { assertEmailDeliverable } from "./assert-email-deliverable";

describe("assertEmailDeliverable", () => {
  it("rejects synthetic workspace agent emails before touching SMTP", () => {
    try {
      assertEmailDeliverable({
        id: "agent-1",
        email: buildAgentEmail("agent-1"),
        name: "odo t3 code",
        image: null,
        isAnonymous: false,
        emailVerified: true,
        locale: null,
      });
      expect.unreachable("Expected assertEmailDeliverable to throw");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(409);
      expect((error as ApiError).code).toBe("AGENT_ACCOUNT");
    }
  });
});
