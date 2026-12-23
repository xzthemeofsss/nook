import { Search, X } from "lucide-react";
import { useRef, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import { isComposing } from "@/lib/is-composing";
import {
  SHORTCUT_CATEGORIES,
  SHORTCUTS,
  type ShortcutId,
} from "@/lib/shortcuts/catalog";
import { useCustomShortcutsStore } from "@/lib/shortcuts/custom-shortcuts";
import {
  type ListedShortcut,
  shortcutRegistry,
} from "@/lib/shortcuts/registry";
import { useShortcut } from "@/lib/shortcuts/use-shortcut";
import { bindingCaps } from "./binding-keys";
import { capMatcher, matchesShortcut } from "./match-shortcut";
import { shortcutBindings } from "./shortcut-keys";
import { ShortcutRow } from "./shortcut-row";
import { useShortcutsPanelStore } from "./shortcuts-panel-store";

const SHORTCUT_IDS = Object.keys(SHORTCUTS) as ShortcutId[];
const NO_LISTED: ListedShortcut[] = [];

type ShortcutsPanelProps = {
  onCustomize?: () => void;
};

export function ShortcutsPanel({ onCustomize }: ShortcutsPanelProps = {}) {
  const { t } = useTranslation();
  const open = useShortcutsPanelStore((state) => state.open);
  const setOpen = useShortcutsPanelStore((state) => state.setOpen);
  const overrides = useCustomShortcutsStore((state) => state.overrides);
  const [query, setQuery] = useState("");
  const [scrolled, setScrolled] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const listed = useSyncExternalStore(
    shortcutRegistry.subscribe,
    shortcutRegistry.getListed,
    () => NO_LISTED,
  );

  useShortcut(
    "openShortcuts",
    () => setOpen(!useShortcutsPanelStore.getState().open),
    { scope: open ? "overlay" : "global" },
  );

  const isHighlighted = capMatcher(query);
  const sections = SHORTCUT_CATEGORIES.map((category) => ({
    category,
    items: [
      ...SHORTCUT_IDS.filter((id) => SHORTCUTS[id].category === category).map(
        (id) => ({
          id,
          label: t(`navigation:shortcuts.items.${id}`),
          bindings:
            overrides[id] !== undefined ? overrides[id] : shortcutBindings(id),
        }),
      ),
      ...listed
        .filter((item) => item.category === category)
        .map(({ id, label, keys }) => ({ id, label, bindings: keys })),
    ].filter((item) =>
      matchesShortcut(item.label, bindingCaps(item.bindings), query),
    ),
  })).filter((section) => section.items.length > 0);
  const resultCount = sections.reduce(
    (total, section) => total + section.items.length,
    0,
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next, details) => {
        if (!next && details.reason === "escape-key" && query) {
          setQuery("");
          return;
        }
        setOpen(next);
        if (!next) {
          setQuery("");
          setScrolled(false);
        }
      }}
    >
      <DialogPopup
        initialFocus={searchRef}
        showCloseButton={false}
        className="max-h-[min(38rem,82vh)] max-w-lg overflow-hidden p-0"
      >
        <div className="flex h-11 shrink-0 items-center justify-between ps-4 pe-2">
          <DialogTitle className="font-medium text-sm leading-5">
            {t("navigation:shortcuts.title")}
          </DialogTitle>
          <div className="flex items-center gap-1">
            {onCustomize && (
              <Button
                variant="ghost"
                size="xs"
                className="text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setOpen(false);
                  onCustomize();
                }}
              >
                {t("navigation:shortcuts.customize")}
              </Button>
            )}
            <DialogClose
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("common:actions.close")}
                />
              }
            >
              <X />
            </DialogClose>
          </div>
        </div>
        <div
          className={cn(
            "shrink-0 border-b border-transparent px-4 pb-2.5 transition-colors",
            scrolled && "border-border",
          )}
        >
          <div className="flex h-7 items-center gap-2 rounded-md border border-border/80 bg-muted/50 px-2.5 text-[13px] focus-within:border-ring">
            <Search
              aria-hidden="true"
              className="size-3.5 shrink-0 text-muted-foreground"
            />
            <input
              ref={searchRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape" && isComposing(event.nativeEvent)) {
                  event.stopPropagation();
                }
              }}
              placeholder={t("navigation:shortcuts.searchPlaceholder")}
              aria-label={t("navigation:shortcuts.searchPlaceholder")}
              className="h-full min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
            />
            {query.trim() && (
              <span
                aria-live="polite"
                className="shrink-0 text-muted-foreground text-xs tabular-nums"
              >
                {t("navigation:shortcuts.results", { count: resultCount })}
              </span>
            )}
          </div>
        </div>
        <div
          className="min-h-0 flex-1 overflow-y-auto px-4 pb-4"
          onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 0)}
        >
          {sections.length === 0 ? (
            <p className="py-10 text-center text-muted-foreground text-[13px]">
              {t("navigation:shortcuts.noResults")}
            </p>
          ) : (
            sections.map((section) => (
              <section key={section.category} className="pt-3">
                <h3 className="pb-1 font-medium text-muted-foreground text-xs">
                  {t(`navigation:shortcuts.categories.${section.category}`)}
                </h3>
                <ul>
                  {section.items.map((item) => (
                    <ShortcutRow
                      key={item.id}
                      bindings={item.bindings}
                      label={item.label}
                      query={query}
                      isHighlighted={isHighlighted}
                    />
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
      </DialogPopup>
    </Dialog>
  );
}
