import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ProjectIcon } from "@/components/project-icon/project-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { SelectButton } from "@/components/ui/select";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import { PROJECT_EMOJIS } from "@/constants/project-emojis";
import icons, {
  PROJECT_ICON_KEYWORDS,
  type ProjectIconName,
} from "@/constants/project-icons";
import { cn } from "@/lib/cn";
import {
  DEFAULT_PROJECT_ICON,
  extractSingleEmoji,
  formatProjectIcon,
  getProjectIconColorCss,
  getProjectIconLabel,
  isDefaultProjectIcon,
  PROJECT_ICON_COLORS,
  type ProjectIconColor,
  parseProjectIcon,
} from "@/lib/project-icon";

type PickerTab = "icons" | "emoji";

type ProjectIconPickerProps = {
  value: string;
  onChange: (icon: string) => void;
  disabled?: boolean;
  variant?: "select" | "icon";
  align?: "start" | "center" | "end";
  triggerTitle?: string;
};

const ICON_ENTRIES = Object.entries(icons) as [
  ProjectIconName,
  (typeof icons)[ProjectIconName],
][];

export function ProjectIconPicker({
  value,
  onChange,
  disabled,
  variant = "select",
  align = variant === "icon" ? "start" : "end",
  triggerTitle,
}: ProjectIconPickerProps) {
  const { t } = useTranslation();
  const parsed = parseProjectIcon(value);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<PickerTab>(
    parsed.kind === "emoji" ? "emoji" : "icons",
  );
  const [iconSearch, setIconSearch] = useState("");
  const [emojiSearch, setEmojiSearch] = useState("");
  const [draftColor, setDraftColor] = useState<ProjectIconColor | null>(
    parsed.kind === "lucide" ? parsed.color : null,
  );

  const activeColor = parsed.kind === "lucide" ? parsed.color : draftColor;
  const activeColorCss = getProjectIconColorCss(activeColor);
  const isDefault = isDefaultProjectIcon(value);
  const label = getProjectIconLabel(value);
  const title = triggerTitle ?? t("settings:projectGeneral.pickIconTitle");

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      setTab(parsed.kind === "emoji" ? "emoji" : "icons");
      setDraftColor(parsed.kind === "lucide" ? parsed.color : null);
    } else {
      setIconSearch("");
      setEmojiSearch("");
    }
  };

  const iconQuery = iconSearch.trim().toLowerCase();
  const matchingIcons = iconQuery
    ? ICON_ENTRIES.filter(([name]) => {
        const keywords = PROJECT_ICON_KEYWORDS[name] ?? "";
        return (
          name.toLowerCase().includes(iconQuery) ||
          keywords.toLowerCase().includes(iconQuery)
        );
      })
    : ICON_ENTRIES;

  const emojiQuery = emojiSearch.trim().toLowerCase();
  const customEmoji = extractSingleEmoji(emojiSearch);
  const matchingEmojis = emojiQuery
    ? PROJECT_EMOJIS.filter(
        (entry) =>
          entry.emoji.includes(emojiQuery) ||
          entry.keywords.toLowerCase().includes(emojiQuery),
      )
    : PROJECT_EMOJIS;

  const selectLucideIcon = (name: ProjectIconName) => {
    onChange(formatProjectIcon({ kind: "lucide", name, color: activeColor }));
    handleOpenChange(false);
  };

  const selectColor = (nextColor: ProjectIconColor | null) => {
    setDraftColor(nextColor);
    if (parsed.kind === "lucide") {
      onChange(
        formatProjectIcon({
          kind: "lucide",
          name: parsed.name,
          color: nextColor,
        }),
      );
    }
  };

  const selectEmoji = (emoji: string) => {
    onChange(formatProjectIcon({ kind: "emoji", emoji }));
    handleOpenChange(false);
  };

  const handleReset = () => {
    setDraftColor(null);
    onChange(DEFAULT_PROJECT_ICON);
    handleOpenChange(false);
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange} modal>
      <PopoverTrigger
        render={
          variant === "icon" ? (
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="h-8 w-8 p-0"
              disabled={disabled}
              aria-label={title}
              title={title}
            />
          ) : (
            <SelectButton
              size="sm"
              className="sm:w-64"
              disabled={disabled}
              title={title}
            />
          )
        }
      >
        {variant === "icon" ? (
          <ProjectIcon icon={value} className="size-4" />
        ) : (
          <span className="flex min-w-0 items-center gap-2">
            <ProjectIcon icon={value} className="size-4 shrink-0" />
            <span className="truncate">{label}</span>
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent className="w-80 p-2" align={align}>
        <div className="space-y-2.5">
          <Tabs
            value={tab}
            onValueChange={(next) => {
              if (next === "icons" || next === "emoji") {
                setTab(next);
              }
            }}
            className="gap-2.5"
          >
            <TabsList className="w-full">
              <TabsTab value="icons" className="h-7 text-xs">
                {t("common:projectIcon.tabs.icons")}
              </TabsTab>
              <TabsTab value="emoji" className="h-7 text-xs">
                {t("common:projectIcon.tabs.emoji")}
              </TabsTab>
            </TabsList>

            <TabsPanel value="icons" className="space-y-2.5">
              <Input
                size="sm"
                value={iconSearch}
                onChange={(event) => setIconSearch(event.target.value)}
                placeholder={t(
                  "settings:projectGeneral.searchIconsPlaceholder",
                )}
                aria-label={t("settings:projectGeneral.searchIconsPlaceholder")}
              />

              <div
                role="group"
                aria-label={t("common:projectIcon.colorLabel")}
                className="flex flex-wrap items-center gap-1.5 px-0.5"
              >
                <button
                  type="button"
                  aria-label={t("common:projectIcon.colors.default")}
                  aria-pressed={activeColor === null}
                  title={t("common:projectIcon.colors.default")}
                  onClick={() => selectColor(null)}
                  className={cn(
                    "relative flex size-5 items-center justify-center rounded-full border border-border bg-muted/60 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    activeColor === null &&
                      "ring-2 ring-foreground ring-offset-1 ring-offset-popover",
                  )}
                >
                  <span className="size-2.5 rounded-full bg-muted-foreground/70" />
                </button>
                {PROJECT_ICON_COLORS.map((swatch) => {
                  const isSelected = activeColor === swatch.id;
                  const colorName = t(swatch.labelKey);
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      aria-label={colorName}
                      aria-pressed={isSelected}
                      title={colorName}
                      onClick={() => selectColor(swatch.id)}
                      className={cn(
                        "size-5 rounded-full transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        isSelected &&
                          "ring-2 ring-foreground ring-offset-1 ring-offset-popover",
                      )}
                      style={{ backgroundColor: swatch.color }}
                    />
                  );
                })}
              </div>

              <div className="max-h-56 overflow-y-auto pr-1">
                {matchingIcons.length > 0 ? (
                  <div className="grid grid-cols-6 gap-1">
                    {matchingIcons.map(([name, Icon]) => {
                      const isSelected =
                        parsed.kind === "lucide" && parsed.name === name;
                      return (
                        <Button
                          key={name}
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label={name}
                          aria-pressed={isSelected}
                          title={name}
                          onClick={() => selectLucideIcon(name)}
                          className={cn(
                            "h-9 items-center justify-center rounded-md p-0",
                            isSelected &&
                              "bg-sidebar-accent text-sidebar-accent-foreground",
                          )}
                        >
                          <Icon
                            aria-hidden="true"
                            className="size-4"
                            style={
                              activeColorCss
                                ? { color: activeColorCss }
                                : undefined
                            }
                          />
                        </Button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="py-6 text-center text-muted-foreground text-xs">
                    {t("common:projectIcon.noMatches")}
                  </p>
                )}
              </div>
            </TabsPanel>

            <TabsPanel value="emoji" className="space-y-2.5">
              <Input
                size="sm"
                value={emojiSearch}
                onChange={(event) => setEmojiSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && customEmoji) {
                    event.preventDefault();
                    selectEmoji(customEmoji);
                  }
                }}
                placeholder={t("common:projectIcon.searchEmojiPlaceholder")}
                aria-label={t("common:projectIcon.searchEmojiPlaceholder")}
              />

              {customEmoji ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full justify-start gap-2"
                  onClick={() => selectEmoji(customEmoji)}
                >
                  <span className="text-base leading-none">{customEmoji}</span>
                  <span className="truncate">
                    {t("common:projectIcon.useCustomEmoji", {
                      emoji: customEmoji,
                    })}
                  </span>
                </Button>
              ) : null}

              <div className="max-h-56 overflow-y-auto pr-1">
                {matchingEmojis.length > 0 ? (
                  <div className="grid grid-cols-6 gap-1">
                    {matchingEmojis.map((entry) => {
                      const isSelected =
                        parsed.kind === "emoji" && parsed.emoji === entry.emoji;
                      return (
                        <Button
                          key={entry.emoji}
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label={entry.emoji}
                          aria-pressed={isSelected}
                          title={entry.emoji}
                          onClick={() => selectEmoji(entry.emoji)}
                          className={cn(
                            "h-9 items-center justify-center rounded-md p-0 text-base leading-none",
                            isSelected &&
                              "bg-sidebar-accent text-sidebar-accent-foreground",
                          )}
                        >
                          {entry.emoji}
                        </Button>
                      );
                    })}
                  </div>
                ) : !customEmoji ? (
                  <p className="py-6 text-center text-muted-foreground text-xs">
                    {t("common:projectIcon.noMatches")}
                  </p>
                ) : null}
              </div>
            </TabsPanel>
          </Tabs>

          <div className="flex items-center justify-between border-border border-t pt-2">
            <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground text-xs">
              <ProjectIcon icon={value} className="size-3.5 shrink-0" />
              <span className="truncate">{label}</span>
            </span>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={isDefault}
              onClick={handleReset}
              className="gap-1 text-muted-foreground"
            >
              <RotateCcw aria-hidden="true" className="size-3" />
              {t("common:projectIcon.reset")}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
