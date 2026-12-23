import { Fragment, type ReactElement } from "react";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { guardContextMenu } from "@/lib/guard-context-menu";
import type { RowAction } from "./row-action";

type RowActionsContextMenuProps = {
  actions: RowAction[];
  children: ReactElement;
  contentClassName?: string;
};

export function RowActionsContextMenu({
  actions,
  children,
  contentClassName,
}: RowActionsContextMenuProps) {
  const hasActions = actions.length > 0;

  return (
    <ContextMenu disabled={!hasActions}>
      <ContextMenuTrigger
        asChild
        onContextMenu={guardContextMenu}
        onTouchStart={guardContextMenu}
      >
        {children}
      </ContextMenuTrigger>
      {hasActions ? (
        <ContextMenuContent className={contentClassName}>
          {actions.map((action, index) => {
            const Icon = action.icon;
            const startsDestructive =
              action.destructive &&
              index > 0 &&
              !actions[index - 1]?.destructive;

            return (
              <Fragment key={action.id}>
                {startsDestructive ? <ContextMenuSeparator /> : null}
                <ContextMenuItem
                  closeOnClick
                  disabled={action.disabled}
                  variant={action.destructive ? "destructive" : undefined}
                  onClick={action.onSelect}
                >
                  <Icon aria-hidden="true" />
                  {action.label}
                </ContextMenuItem>
              </Fragment>
            );
          })}
        </ContextMenuContent>
      ) : null}
    </ContextMenu>
  );
}
