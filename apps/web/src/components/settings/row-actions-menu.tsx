import { EllipsisIcon } from "lucide-react";
import { type ComponentProps, Fragment, type ReactElement } from "react";
import { Button } from "@/components/ui/button";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/menu";
import type { RowAction } from "./row-action";

export type { RowAction } from "./row-action";

type RowActionsMenuProps = {
  label: string;
  actions: RowAction[];
  side?: ComponentProps<typeof MenuPopup>["side"];
  align?: ComponentProps<typeof MenuPopup>["align"];
  contentClassName?: string;
  trigger?: ReactElement;
};

export function RowActionsMenu({
  label,
  actions,
  side,
  align = "end",
  contentClassName,
  trigger,
}: RowActionsMenuProps) {
  return (
    <Menu>
      {trigger ? (
        <MenuTrigger render={trigger}>
          <EllipsisIcon aria-hidden="true" />
          <span className="sr-only">{label}</span>
        </MenuTrigger>
      ) : (
        <MenuTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={label}
              className="text-muted-foreground"
            />
          }
        >
          <EllipsisIcon aria-hidden="true" />
        </MenuTrigger>
      )}
      <MenuPopup side={side} align={align} className={contentClassName}>
        {actions.map((action, index) => {
          const Icon = action.icon;
          const startsDestructive =
            action.destructive && index > 0 && !actions[index - 1]?.destructive;

          return (
            <Fragment key={action.id}>
              {startsDestructive ? <MenuSeparator /> : null}
              <MenuItem
                closeOnClick
                disabled={action.disabled}
                variant={action.destructive ? "destructive" : undefined}
                onClick={action.onSelect}
              >
                <Icon aria-hidden="true" />
                {action.label}
              </MenuItem>
            </Fragment>
          );
        })}
      </MenuPopup>
    </Menu>
  );
}
