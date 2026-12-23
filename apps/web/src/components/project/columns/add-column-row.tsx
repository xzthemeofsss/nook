import { isComposing } from "@/lib/is-composing";
import { Plus } from "lucide-react";
import { type FocusEvent, type KeyboardEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ColumnColorPicker } from "@/components/project/columns/column-color-picker";
import { ColumnIconPicker } from "@/components/project/columns/column-icon-picker";
import { Switch } from "@/components/ui/switch";
import { getColumnIcon } from "@/lib/column";

type AddColumnRowProps = {
  onCreate: (column: {
    name: string;
    icon: string;
    color?: string;
    isFinal?: boolean;
  }) => Promise<boolean>;
};

const DEFAULT_ICON = "Circle";

export function AddColumnRow({ onCreate }: AddColumnRowProps) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState(DEFAULT_ICON);
  const [color, setColor] = useState<string | null>(null);
  const [isFinal, setIsFinal] = useState(false);
  const [saving, setSaving] = useState(false);
  const iconPickerOpen = useRef(false);
  const colorPickerOpen = useRef(false);
  const closed = useRef(false);
  // Bumped on every open and close, so a create that finishes after the
  // row was closed or reopened does not touch the new draft or its state.
  const session = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const resetDraft = () => {
    setName("");
    setIcon(DEFAULT_ICON);
    setColor(null);
    setIsFinal(false);
  };

  const close = () => {
    closed.current = true;
    session.current += 1;
    setSaving(false);
    setEditing(false);
    resetDraft();
  };

  const submit = async (keepEditing: boolean) => {
    const trimmed = name.trim();
    if (!trimmed || saving) return;

    setSaving(true);
    const started = session.current;
    const created = await onCreate({
      name: trimmed,
      icon,
      ...(color ? { color } : {}),
      ...(isFinal ? { isFinal } : {}),
    });
    if (session.current !== started) return;
    setSaving(false);
    if (created) {
      resetDraft();
    }
    if (keepEditing) inputRef.current?.focus();
    else if (created) close();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isComposing(event.nativeEvent)) return;
    if (event.key === "Enter") {
      event.preventDefault();
      void submit(true);
    }
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (closed.current || iconPickerOpen.current || colorPickerOpen.current)
      return;
    if (event.currentTarget.contains(event.relatedTarget)) return;
    if (name.trim()) void submit(false);
    else close();
  };

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => {
          closed.current = false;
          session.current += 1;
          setEditing(true);
        }}
        className="flex h-11 w-full items-center gap-2.5 px-4 text-left text-sm text-muted-foreground outline-none transition-colors hover:bg-accent/40 hover:text-foreground focus-visible:bg-accent/40 focus-visible:text-foreground"
      >
        <span aria-hidden="true" className="w-3.5 shrink-0" />
        <span className="flex size-7 shrink-0 items-center justify-center">
          <Plus aria-hidden="true" className="size-3.5" />
        </span>
        {t("settings:columnEditor.addColumn")}
      </button>
    );
  }

  return (
    <div
      role="group"
      onBlur={handleBlur}
      onMouseDown={(event) => {
        // Safari and Firefox on macOS do not focus a clicked button, so the
        // input would blur with no relatedTarget and save before the icon
        // picker opens. Keep focus on the input for clicks inside the row.
        const target = event.target as Node;
        if (target !== inputRef.current && event.currentTarget.contains(target))
          event.preventDefault();
      }}
      className="flex h-12 items-center gap-2.5 px-4"
    >
      <span aria-hidden="true" className="w-3.5 shrink-0" />
      <ColumnIconPicker
        selected={icon}
        label={t("settings:columnEditor.pickIconTitle")}
        onSelect={setIcon}
        onOpenChange={(open) => {
          iconPickerOpen.current = open;
          if (!open) inputRef.current?.focus();
        }}
      >
        {getColumnIcon("", isFinal, icon, color)}
      </ColumnIconPicker>
      <input
        ref={inputRef}
        autoFocus
        value={name}
        readOnly={saving}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={t("settings:columnEditor.newColumnPlaceholder")}
        aria-label={t("settings:columnEditor.newColumnPlaceholder")}
        className="-ml-2 h-7.5 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm outline-none placeholder:text-muted-foreground/72 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/24 dark:bg-input/32"
      />
      <div className="flex w-8 shrink-0 justify-center">
        <ColumnColorPicker
          selected={color}
          label={t("settings:columnEditor.pickColorTitle")}
          disabled={saving}
          onSelect={setColor}
          onOpenChange={(open) => {
            colorPickerOpen.current = open;
            if (!open) inputRef.current?.focus();
          }}
        />
      </div>
      <div className="flex w-13 shrink-0 justify-center">
        <Switch
          checked={isFinal}
          disabled={saving}
          onCheckedChange={setIsFinal}
          aria-label={t("settings:columnEditor.newColumnDoneAria")}
        />
      </div>
      <span aria-hidden="true" className="w-7 shrink-0" />
    </div>
  );
}
