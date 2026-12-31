import { ArrowLeft, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  getNotificationContent,
  getNotificationTitle,
} from "@/components/notification/notification-text";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import type { Notification } from "@/types/notification";
import { InboxTask } from "./inbox-task";
import { NotificationIcon } from "./notification-icon";

type InboxDetailProps = {
  notification: Notification;
  onBack: () => void;
  workspaceId: string;
};

export function InboxDetail({
  notification,
  onBack,
  workspaceId,
}: InboxDetailProps) {
  const { t } = useTranslation();
  const taskId =
    notification.resourceType === "task" ? notification.resourceId : null;
  const content = getNotificationContent(notification, t);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header
        data-slot="page-header"
        className="flex h-(--header-height) shrink-0 items-center justify-between gap-2 border-b border-border/80 ps-(--data-gutter) pe-4"
      >
        <Button
          variant="ghost"
          size="xs"
          onClick={onBack}
          className="text-muted-foreground lg:hidden"
        >
          <ArrowLeft />
          {t("notifications:inbox.back")}
        </Button>
        <span className="hidden text-muted-foreground text-xs lg:block">
          <time
            dateTime={notification.createdAt}
            title={formatDateTime(notification.createdAt)}
          >
            {formatRelativeTime(notification.createdAt)}
          </time>
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          onClick={onBack}
          title={t("common:actions.close")}
          className="hidden text-muted-foreground hover:text-foreground lg:inline-flex"
        >
          <X aria-hidden="true" />
          <span className="sr-only">{t("common:actions.close")}</span>
        </Button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-6">
          <div className="flex items-start gap-2.5 rounded-[8px] border border-border/70 bg-muted/40 px-3 py-2.5">
            <NotificationIcon type={notification.type} />
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="font-medium text-[13px] text-foreground">
                {getNotificationTitle(notification, t)}
              </p>
              {content && (
                <p className="text-[13px] text-muted-foreground">{content}</p>
              )}
            </div>
          </div>

          {taskId && (
            <InboxTask key={taskId} taskId={taskId} workspaceId={workspaceId} />
          )}
        </div>
      </div>
    </div>
  );
}
