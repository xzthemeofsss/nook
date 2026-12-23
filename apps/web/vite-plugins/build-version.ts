import { randomBytes } from "node:crypto";
import type { Plugin } from "vite";

export function buildVersion(): Plugin {
  const buildId = `${Date.now().toString(36)}-${randomBytes(4).toString("hex")}`;

  return {
    name: "nook-build-version",
    config() {
      return {
        define: {
          __BUILD_ID__: JSON.stringify(buildId),
        },
      };
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "version.json",
        source: JSON.stringify({ buildId }),
      });
    },
  };
}
