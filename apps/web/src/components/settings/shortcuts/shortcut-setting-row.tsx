import { AlertTriangle, RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { BindingKeys } from "@/components/shortcuts/binding-keys";
import { Button } from "@/components/ui/button";
import type { ShortcutId } from "@/lib/shortcuts/catalog";
import { ShortcutRecorder } from "./shortcut-recorder";

type ShortcutSettingRowProps = {
  label: string;
  bindings: readonly string[];
  customizable: boolean;
  customized: boolean;
  recording: boolean;
  query: string;
  isHighlighted: ((cap: string) => boolean) | null;
  conflict: { binding: string; conflictIds: ShortcutId[] } | null;
  onStartRecording: () => void;
  onCancelRecording: () => void;
  onCommit: (binding: string) => void;
  onUnbind: () => void;
  onReset: () => void;
  onResolveReplace: () => void;
  onResolveCancel: () => void;
};

function HighlightedLabel({ label, query }: { label: string; query: string }) {
  const value = query.trim();
  const index = value ? label.toLowerCase().indexOf(value.toLowerCase()) : -1;
  if (index < 0) return <>{label}</>;
  return (
    <>
      {label.slice(0, index)}
      <mark className="bg-transparent font-semibold text-foreground">
        {label.slice(index, index + value.length)}
      </mark>
      {label.slice(index + value.length)}
    </>
  );
}

export function ShortcutSettingRow({
  label,
  bindings,
  customizable,
  customized,
  recording,
  query,
  isHighlighted,
  conflict,
  onStartRecording,
  onCancelRecording,
  onCommit,
  onUnbind,
  onReset,
  onResolveReplace,
  onResolveCancel,
}: ShortcutSettingRowProps) {
  const { t } = useTranslation();

  const conflictActions = conflict
    ? conflict.conflictIds
        .map((conflictId) => t(`navigation:shortcuts.items.${conflictId}`))
        .join(", ")
    : "";

  return (
    <div className="px-4 py-2.5 sm:px-5">
      <div className="flex min-h-7 items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm text-foreground">
            <HighlightedLabel label={label} query={query} />
          </span>
          {customized && (
            <span
              className="size-1.5 shrink-0 rounded-full bg-primary"
              aria-hidden="true"
            />
          )}
          {!customizable && (
            <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
              {t("settings:shortcutsPage.builtIn")}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {customizable ? (
            <>
              <ShortcutRecorder
                actionLabel={label}
                bindings={bindings}
                recording={recording}
                isHighlighted={isHighlighted ?? undefined}
                onStartRecording={onStartRecording}
                onCancelRecording={onCancelRecording}
                onCommit={onCommit}
                onUnbind={onUnbind}
              />
              {customized && !recording && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={t("settings:shortcutsPage.resetOne")}
                  title={t("settings:shortcutsPage.resetOne")}
                  onClick={onReset}
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                </Button>
              )}
            </>
          ) : (
            <div className="px-2 py-1">
              <BindingKeys
                bindings={bindings}
                size="md"
                isHighlighted={isHighlighted ?? undefined}
              />
            </div>
          )}
        </div>
      </div>

      {conflict && (
        <div
          role="alert"
          className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs"
        >
          <div className="flex min-w-0 items-center gap-2 text-foreground">
            <AlertTriangle
              className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400"
              aria-hidden="true"
            />
            <span>
              {t("settings:shortcutsPage.conflictWarning", {
                actions: conflictActions,
              })}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={onResolveCancel}
            >
              {t("settings:shortcutsPage.cancel")}
            </Button>
            <Button
              type="button"
              variant="default"
              size="xs"
              onClick={onResolveReplace}
            >
              {t("settings:shortcutsPage.replace")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
