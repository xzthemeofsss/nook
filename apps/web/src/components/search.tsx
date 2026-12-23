"use client";

import { SearchIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSearchMenuStore } from "@/components/search-command-menu/search-menu-store";
import { ShortcutKeys } from "@/components/shortcuts/shortcut-keys";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export default function Search() {
  const { t } = useTranslation();
  const setSearchOpen = useSearchMenuStore((state) => state.setOpen);

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-7 shrink-0 rounded-[6px] sm:size-7 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            onClick={() => setSearchOpen(true)}
          >
            <SearchIcon aria-hidden="true" className="size-3.5" />
            <span className="sr-only">
              {t("navigation:commandPalette.search")}
            </span>
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p className="flex items-center gap-2 text-[10px]">
            {t("navigation:commandPalette.search")}
            <ShortcutKeys id="openSearch" />
          </p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
