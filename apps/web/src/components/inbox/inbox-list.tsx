import { CheckCheck, Inbox, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import useClearNotifications from "@/hooks/mutations/notification/use-clear-notifications";
import useMarkAllNotificationsAsRead from "@/hooks/mutations/notification/use-mark-all-notifications-as-read";
import { useLocalDay } from "@/hooks/use-local-day";
import { ViewPillTabs } from "@/components/common/page-chrome/view-pill-tabs";
import type { Notification } from "@/types/notification";
import {
  filterNotifications,
  groupNotifications,
  type InboxFilter,
} from "./group-notifications";
import { InboxListItem } from "./inbox-list-item";
import { useInboxShortcuts } from "./use-inbox-shortcuts";

type InboxListProps = {
  workspaceId: string;
  notifications: Notification[];
  selectedId: string | undefined;
  onSelect: (notification: Notification) => void;
};

export function InboxList({
  workspaceId,
  notifications,
  selectedId,
  onSelect,
}: InboxListProps) {
  const { t } = useTranslation();
  const day = useLocalDay();
  const [filter, setFilter] = useState<InboxFilter>("all");
  const [showClearDialog, setShowClearDialog] = useState(false);
  const { mutate: markAllAsRead } = useMarkAllNotificationsAsRead(workspaceId);
  const { mutate: clearAll } = useClearNotifications(workspaceId);

  const unreadCount = notifications.filter(
    (notification) => !notification.isRead,
  ).length;
  const { today, earlier } = useMemo(
    () =>
      groupNotifications(
        filterNotifications(notifications, filter),
        new Date(day),
      ),
    [notifications, filter, day],
  );

  const filters: Array<{ value: InboxFilter; label: string; count?: number }> =
    [
      { value: "all", label: t("notifications:inbox.filters.all") },
      {
        value: "unread",
        label: t("notifications:inbox.filters.unread"),
        count: unreadCount,
      },
      { value: "mentions", label: t("notifications:inbox.filters.mentions") },
    ];

  const groups = [
    { id: "today", title: t("notifications:inbox.today"), items: today },
    { id: "earlier", title: t("notifications:inbox.earlier"), items: earlier },
  ].filter((group) => group.items.length > 0);

  useInboxShortcuts({
    workspaceId,
    notifications,
    order: [...today, ...earlier],
    selectedId,
    onSelect,
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-(--toolbar-height) shrink-0 items-center justify-between gap-2 border-b border-border/75 ps-(--row-inset) pe-3 py-1.5">
        <ViewPillTabs
          ariaLabel={t("notifications:inbox.filters.label")}
          options={filters}
          value={filter}
          onChange={setFilter}
        />
        <div className="ms-auto flex shrink-0 items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon-xs"
            disabled={unreadCount === 0}
            onClick={() => markAllAsRead()}
            className="rounded-md text-muted-foreground any-pointer-coarse:size-11"
            title={t("common:actions.markAllRead")}
          >
            <CheckCheck />
            <span className="sr-only">{t("common:actions.markAllRead")}</span>
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            disabled={notifications.length === 0}
            onClick={() => setShowClearDialog(true)}
            className="rounded-md text-muted-foreground any-pointer-coarse:size-11"
            title={t("notifications:clearAll")}
          >
            <Trash2 />
            <span className="sr-only">{t("notifications:clearAll")}</span>
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pb-3">
        {groups.length === 0 ? (
          <div className="flex flex-col items-center gap-1 px-6 py-16 text-center">
            <Inbox className="mb-1 size-5 text-muted-foreground/50" />
            <p className="text-muted-foreground text-sm">
              {notifications.length === 0
                ? t("notifications:emptyTitle")
                : t("notifications:inbox.emptyFilter")}
            </p>
            {notifications.length === 0 && (
              <p className="text-muted-foreground/70 text-xs">
                {t("notifications:emptySubtitle")}
              </p>
            )}
          </div>
        ) : (
          groups.map((group) => (
            <section key={group.id}>
              <h2 className="px-(--data-gutter) pt-3 pb-1 font-medium text-muted-foreground text-[11.5px]">
                {group.title}
              </h2>
              <ul className="flex flex-col gap-0.5 px-(--page-gutter)">
                {group.items.map((notification) => (
                  <InboxListItem
                    key={notification.id}
                    notification={notification}
                    isSelected={notification.id === selectedId}
                    onSelect={onSelect}
                  />
                ))}
              </ul>
            </section>
          ))
        )}
      </div>

      <AlertDialog open={showClearDialog} onOpenChange={setShowClearDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("notifications:clearDialogTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("notifications:clearDialogDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogClose render={<Button variant="outline" size="sm" />}>
              {t("common:actions.cancel")}
            </AlertDialogClose>
            <AlertDialogClose
              render={
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => clearAll()}
                />
              }
            >
              {t("common:actions.clearAll")}
            </AlertDialogClose>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
