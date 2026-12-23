import type { IntegrationPlugin } from "../types";
import { validateT3CodeConfig } from "./config";

export const t3CodePlugin: IntegrationPlugin = {
  type: "t3-code",
  name: "T3 Code",
  validateConfig: validateT3CodeConfig,
};
