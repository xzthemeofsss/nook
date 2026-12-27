import { describe, expect, it } from "vite-plus/test";
import {
  extractApiKeyMachineName,
  parseApiKeyMetadata,
  serializeApiKeyMachineMetadata,
} from "./api-key-metadata";

describe("api-key-metadata", () => {
  it("parses valid object JSON and ignores malformed or non-object values", () => {
    expect(parseApiKeyMetadata('{"machineName":"zepplin"}')).toEqual({
      machineName: "zepplin",
    });
    expect(parseApiKeyMetadata("[]")).toBeNull();
    expect(parseApiKeyMetadata("not-json")).toBeNull();
    expect(parseApiKeyMetadata("")).toBeNull();
    expect(parseApiKeyMetadata(null)).toBeNull();
  });

  it("extracts and serializes normalized machineName values", () => {
    expect(extractApiKeyMachineName({ machineName: "  pve  " })).toBe("pve");
    expect(extractApiKeyMachineName({ machineName: "   " })).toBeNull();
    expect(extractApiKeyMachineName({ machineName: 123 })).toBeNull();
    expect(serializeApiKeyMachineMetadata(" lucario ")).toBe(
      '{"machineName":"lucario"}',
    );
    expect(serializeApiKeyMachineMetadata("   ")).toBeNull();
  });
});
