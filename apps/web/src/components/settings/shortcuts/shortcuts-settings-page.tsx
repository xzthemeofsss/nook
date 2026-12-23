import { RotateCcw, Search } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import PageTitle from "@/components/page-title";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsPage } from "@/components/settings/settings-page";
import { SettingsSection } from "@/components/settings/settings-section";
import { bindingCaps } from "@/components/shortcuts/binding-keys";
import {
  capMatcher,
  matchesShortcut,
} from "@/components/shortcuts/match-shortcut";
import { shortcutBindings } from "@/components/shortcuts/shortcut-keys";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import {
  SHORTCUT_CATEGORIES,
  SHORTCUTS,
  type ShortcutId,
} from "@/lib/shortcuts/catalog";
import {
  findShortcutConflicts,
  isCustomizableShortcut,
  isShortcutCustomized,
  useCustomShortcutsStore,
} from "@/lib/shortcuts/custom-shortcuts";
import { ShortcutSettingRow } from "./shortcut-setting-row";

const SHORTCUT_IDS = Object.keys(SHORTCUTS) as ShortcutId[];

type FilterMode = "all" | "customized";

type PendingConflict = {
  targetId: ShortcutId;
  binding: string;
  conflictIds: ShortcutId[];
};

export function ShortcutsSettingsPage() {
  const { t } = useTranslation();
  const overrides = useCustomShortcutsStore((state) => state.overrides);
  const setShortcutKeys = useCustomShortcutsStore(
    (state) => state.setShortcutKeys,
  );
  const replaceShortcut = useCustomShortcutsStore(
    (state) => state.replaceShortcut,
  );
  const unbindShortcut = useCustomShortcutsStore(
    (state) => state.unbindShortcut,
  );
  const resetShortcut = useCustomShortcutsStore((state) => state.resetShortcut);
  const resetAllShortcuts = useCustomShortcutsStore(
    (state) => state.resetAllShortcuts,
  );

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [recordingId, setRecordingId] = useState<ShortcutId | null>(null);
  const [pendingConflict, setPendingConflict] =
    useState<PendingConflict | null>(null);

  const customizedCount = Object.keys(overrides).length;
  const isHighlighted = capMatcher(query);

  const sections = SHORTCUT_CATEGORIES.map((category) => ({
    category,
    items: SHORTCUT_IDS.filter((id) => SHORTCUTS[id].category === category)
      .map((id) => {
        const customized = isShortcutCustomized(id, overrides);
        const bindings =
          overrides[id] !== undefined ? overrides[id] : shortcutBindings(id);
        return {
          id,
          label: t(`navigation:shortcuts.items.${id}`),
          bindings,
          customizable: isCustomizableShortcut(id),
          customized,
        };
      })
      .filter((item) => {
        if (filter === "customized" && !item.customized) return false;
        return matchesShortcut(item.label, bindingCaps(item.bindings), query);
      }),
  })).filter((section) => section.items.length > 0);

  const handleCommit = (targetId: ShortcutId, binding: string) => {
    setRecordingId(null);
    const conflicts = findShortcutConflicts(targetId, binding, overrides);
    if (conflicts.length > 0) {
      setPendingConflict({ targetId, binding, conflictIds: conflicts });
      return;
    }
    setPendingConflict(null);
    setShortcutKeys(targetId, [binding]);
  };

  const handleResolveReplace = () => {
    if (!pendingConflict) return;
    replaceShortcut(
      pendingConflict.targetId,
      [pendingConflict.binding],
      pendingConflict.conflictIds,
    );
    setPendingConflict(null);
  };

  return (
    <SettingsPage
      title={t("settings:shortcutsPage.title")}
      description={t("settings:shortcutsPage.subtitle")}
      actions={
        customizedCount > 0 ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setRecordingId(null);
              setPendingConflict(null);
              resetAllShortcuts();
            }}
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            {t("settings:shortcutsPage.resetAll")}
          </Button>
        ) : undefined
      }
    >
      <PageTitle title={t("settings:shortcutsPage.title")} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex h-9 flex-1 items-center gap-2 rounded-lg border bg-card px-3 focus-within:border-ring">
          <Search
            aria-hidden="true"
            className="size-3.5 shrink-0 text-muted-foreground"
          />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("settings:shortcutsPage.searchPlaceholder")}
            aria-label={t("settings:shortcutsPage.searchPlaceholder")}
            className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>

        <div
          role="tablist"
          aria-label={t("settings:shortcutsPage.title")}
          className="inline-flex shrink-0 items-center rounded-lg border bg-muted/40 p-0.5"
        >
          {(["all", "customized"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={filter === mode}
              onClick={() => setFilter(mode)}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors",
                filter === mode
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span>
                {t(
                  mode === "all"
                    ? "settings:shortcutsPage.filterAll"
                    : "settings:shortcutsPage.filterCustomized",
                )}
              </span>
              {mode === "customized" && customizedCount > 0 && (
                <span className="tabular-nums text-muted-foreground">
                  {customizedCount}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {sections.length === 0 ? (
        <SettingsCard>
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">
            {filter === "customized" && !query.trim()
              ? t("settings:shortcutsPage.noCustomized")
              : t("settings:shortcutsPage.noResults")}
          </p>
        </SettingsCard>
      ) : (
        <div className="space-y-8">
          {sections.map((section) => (
            <SettingsSection
              key={section.category}
              title={t(`navigation:shortcuts.categories.${section.category}`)}
            >
              <SettingsCard>
                {section.items.map((item) => (
                  <ShortcutSettingRow
                    key={item.id}
                    label={item.label}
                    bindings={item.bindings}
                    customizable={item.customizable}
                    customized={item.customized}
                    recording={recordingId === item.id}
                    query={query}
                    isHighlighted={isHighlighted}
                    conflict={
                      pendingConflict?.targetId === item.id
                        ? {
                            binding: pendingConflict.binding,
                            conflictIds: pendingConflict.conflictIds,
                          }
                        : null
                    }
                    onStartRecording={() => {
                      setPendingConflict(null);
                      setRecordingId(item.id);
                    }}
                    onCancelRecording={() => setRecordingId(null)}
                    onCommit={(binding) => handleCommit(item.id, binding)}
                    onUnbind={() => {
                      setRecordingId(null);
                      setPendingConflict(null);
                      unbindShortcut(item.id);
                    }}
                    onReset={() => {
                      if (pendingConflict?.targetId === item.id) {
                        setPendingConflict(null);
                      }
                      resetShortcut(item.id);
                    }}
                    onResolveReplace={handleResolveReplace}
                    onResolveCancel={() => setPendingConflict(null)}
                  />
                ))}
              </SettingsCard>
            </SettingsSection>
          ))}
        </div>
      )}
    </SettingsPage>
  );
}
