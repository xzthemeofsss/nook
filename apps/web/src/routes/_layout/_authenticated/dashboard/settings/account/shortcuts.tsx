import { createFileRoute } from "@tanstack/react-router";
import { ShortcutsSettingsPage } from "@/components/settings/shortcuts/shortcuts-settings-page";

export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/settings/account/shortcuts",
)({
  component: ShortcutsSettingsPage,
});
