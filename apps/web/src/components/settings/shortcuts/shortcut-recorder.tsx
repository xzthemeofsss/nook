import { Ban, Check, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { BindingKeys } from "@/components/shortcuts/binding-keys";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/cn";
import { formatCombo } from "@/lib/shortcuts/format-binding";
import { parseCombo } from "@/lib/shortcuts/key-combo";
import {
  isPlainSequenceCandidate,
  keyboardEventToCombo,
} from "@/lib/shortcuts/key-recorder";
import { isMacPlatform } from "@/lib/shortcuts/platform";
import { shortcutRegistry } from "@/lib/shortcuts/registry";

const SEQUENCE_WAIT_MS = 650;

type ShortcutRecorderProps = {
  actionLabel: string;
  bindings: readonly string[];
  recording: boolean;
  isHighlighted?: (cap: string) => boolean;
  onStartRecording: () => void;
  onCancelRecording: () => void;
  onCommit: (binding: string) => void;
  onUnbind: () => void;
};

export function ShortcutRecorder({
  actionLabel,
  bindings,
  recording,
  isHighlighted,
  onStartRecording,
  onCancelRecording,
  onCommit,
  onUnbind,
}: ShortcutRecorderProps) {
  const { t } = useTranslation();
  const [pendingFirstKey, setPendingFirstKey] = useState<string | null>(null);
  const pendingFirstKeyRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const callbacksRef = useRef({ onCommit, onCancelRecording });
  callbacksRef.current = { onCommit, onCancelRecording };

  const clearPending = () => {
    clearTimeout(timerRef.current);
    timerRef.current = undefined;
    pendingFirstKeyRef.current = null;
    setPendingFirstKey(null);
  };

  useEffect(() => {
    if (!recording) {
      clearPending();
      return;
    }

    const release = shortcutRegistry.suspend();
    const isMac = isMacPlatform();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        clearPending();
        callbacksRef.current.onCancelRecording();
        return;
      }

      if (
        pendingFirstKeyRef.current &&
        event.key === "Enter" &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.shiftKey
      ) {
        event.preventDefault();
        event.stopPropagation();
        const first = pendingFirstKeyRef.current;
        clearPending();
        callbacksRef.current.onCommit(first);
        return;
      }

      const combo = keyboardEventToCombo(event, isMac);
      if (!combo) return;

      event.preventDefault();
      event.stopPropagation();

      if (pendingFirstKeyRef.current) {
        const first = pendingFirstKeyRef.current;
        clearPending();
        if (isPlainSequenceCandidate(combo)) {
          callbacksRef.current.onCommit(`${first} ${combo}`);
        } else {
          callbacksRef.current.onCommit(combo);
        }
        return;
      }

      if (isPlainSequenceCandidate(combo)) {
        pendingFirstKeyRef.current = combo;
        setPendingFirstKey(combo);
        timerRef.current = setTimeout(() => {
          const first = pendingFirstKeyRef.current;
          clearPending();
          if (first) callbacksRef.current.onCommit(first);
        }, SEQUENCE_WAIT_MS);
        return;
      }

      callbacksRef.current.onCommit(combo);
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      clearPending();
      release();
    };
  }, [recording]);

  if (recording) {
    const isMac = isMacPlatform();
    const previewCaps = pendingFirstKey
      ? formatCombo(parseCombo(pendingFirstKey), isMac)
      : null;

    return (
      <div className="flex items-center gap-1">
        <div
          role="status"
          aria-live="polite"
          className="inline-flex h-7 items-center gap-1.5 rounded-md border border-ring bg-accent/60 px-2 text-xs text-foreground shadow-xs"
        >
          {previewCaps ? (
            <>
              <span className="inline-flex items-center gap-0.5">
                {previewCaps.map((cap) => (
                  <Kbd key={cap} size="sm">
                    {cap}
                  </Kbd>
                ))}
              </span>
              <span className="text-muted-foreground">
                {t("settings:shortcutsPage.pressNextKey")}
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">
              {t("settings:shortcutsPage.recordingHint")}
            </span>
          )}
        </div>
        {pendingFirstKey && (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={t("common:actions.save")}
            onClick={() => {
              const first = pendingFirstKeyRef.current;
              clearPending();
              if (first) onCommit(first);
            }}
          >
            <Check className="size-3.5" aria-hidden="true" />
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={t("settings:shortcutsPage.unbind")}
          title={t("settings:shortcutsPage.unbind")}
          onClick={() => {
            clearPending();
            onUnbind();
          }}
        >
          <Ban className="size-3.5" aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={t("settings:shortcutsPage.cancel")}
          title={t("settings:shortcutsPage.cancel")}
          onClick={() => {
            clearPending();
            onCancelRecording();
          }}
        >
          <X className="size-3.5" aria-hidden="true" />
        </Button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onStartRecording}
      aria-label={actionLabel}
      className={cn(
        "inline-flex min-h-7 items-center rounded-md border border-transparent px-2 py-1 transition-colors",
        "hover:border-border hover:bg-muted/70 focus-visible:border-ring focus-visible:outline-none",
      )}
    >
      {bindings.length === 0 ? (
        <span className="text-muted-foreground text-xs">
          {t("navigation:shortcuts.unbound")}
        </span>
      ) : (
        <BindingKeys
          bindings={bindings}
          size="md"
          isHighlighted={isHighlighted}
        />
      )}
    </button>
  );
}
