import { Archive, MoreHorizontal, Search, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/menu";

const actionButtonClass =
  "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg px-0 font-medium text-subtle text-xs outline-none transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-popup-open:bg-muted/70 data-popup-open:text-foreground max-sm:size-9 [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-muted-foreground hover:[&_svg]:text-foreground data-popup-open:[&_svg]:text-foreground max-sm:[&_svg]:size-4";

type BulkMoreMenuProps = {
  onSearch: () => void;
  onArchive?: () => void;
  onDelete?: () => void;
};

export function BulkMoreMenu({
  onSearch,
  onArchive,
  onDelete,
}: BulkMoreMenuProps) {
  const { t } = useTranslation();

  return (
    <Menu>
      <MenuTrigger
        render={
          <button
            type="button"
            aria-label={t("tasks:bulk.moreActions")}
            className={actionButtonClass}
          />
        }
      >
        <MoreHorizontal />
      </MenuTrigger>
      <MenuPopup side="top" align="end" sideOffset={8} className="min-w-52">
        <MenuItem onClick={onSearch}>
          <Search />
          {t("tasks:bulk.searchActions")}
        </MenuItem>
        {onArchive && (
          <>
            <MenuSeparator />
            <MenuItem onClick={onArchive}>
              <Archive />
              {t("tasks:bulk.archive")}
            </MenuItem>
          </>
        )}
        {onDelete && (
          <>
            <MenuSeparator />
            <MenuItem variant="destructive" onClick={onDelete}>
              <Trash2 />
              {t("tasks:bulk.delete")}
            </MenuItem>
          </>
        )}
      </MenuPopup>
    </Menu>
  );
}
