import { discordPlugin } from "./discord";
import { genericWebhookPlugin } from "./generic-webhook";
import { giteaPlugin } from "./gitea";
import { githubPlugin, initializeGitHubPlugin } from "./github";
import { gitlabPlugin } from "./gitlab";
import { mattermostPlugin } from "./mattermost";
import { initializeEventSubscriptions, registerPlugin } from "./registry";
import { slackPlugin } from "./slack";
import { t3CodePlugin } from "./t3-code";
import { telegramPlugin } from "./telegram";
import { tangledPlugin } from "./tangled";

export const integrationPlugins = [
  githubPlugin,
  giteaPlugin,
  gitlabPlugin,
  slackPlugin,
  mattermostPlugin,
  discordPlugin,
  genericWebhookPlugin,
  telegramPlugin,
  tangledPlugin,
  t3CodePlugin,
];

export function initializePlugins() {
  console.log("Initializing plugins...");

  for (const plugin of integrationPlugins) {
    registerPlugin(plugin);
  }
  initializeGitHubPlugin();
  initializeEventSubscriptions();

  console.log("✅ Plugins initialized");
}

export * from "./registry";
export * from "./types";
