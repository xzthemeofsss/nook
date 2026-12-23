import { createFileRoute } from "@tanstack/react-router";
import { Inbox } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/common/page-chrome/page-header";
import { InboxDetail } from "@/components/inbox/inbox-detail";
import { InboxList } from "@/components/inbox/inbox-list";
import { Button } from "@/components/ui/button";
import PageTitle from "@/components/page-title";
import useMarkNotificationAsRead from "@/hooks/mutations/notification/use-mark-notification-as-read";
import useGetNotifications from "@/hooks/queries/notification/use-get-notifications";
import { cn } from "@/lib/cn";
import type { Notification } from "@/types/notification";

export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/workspace/$workspaceId/inbox",
)({
  component: RouteComponent,
});

function RouteComponent() {
  const { t } = useTranslation();
  const { workspaceId } = Route.useParams();
  const { data, isPending, isError, refetch } =
    useGetNotifications(workspaceId);
  const { mutate: markAsRead } = useMarkNotificationAsRead();
  const [selectedId, setSelectedId] = useState<string>();
  const [wentBack, setWentBack] = useState(false);

  const notifications = data ?? [];
  const selected = notifications.find(
    (notification) => notification.id === selectedId,
  );

  const handleSelect = (notification: Notification) => {
    setSelectedId(notification.id);
    if (!notification.isRead) markAsRead(notification.id);
  };

  return (
    <>
      <PageTitle title={t("notifications:inbox.pageTitle")} />
      <div className="relative flex min-h-0 flex-1 bg-canvas">
        {/* One pane at a time below lg: the list, or the opened notification. */}
        <div
          className={cn(
            "flex w-full shrink-0 flex-col border-border/80 lg:flex lg:w-[min(25rem,45%)] lg:border-e",
            selected && "hidden",
            wentBack &&
              "max-lg:transition-[translate,opacity] max-lg:duration-200 max-lg:ease-out max-lg:starting:-translate-x-6 max-lg:starting:opacity-0 motion-reduce:max-lg:starting:translate-x-0",
          )}
        >
          <PageHeader>
            <h1 className="truncate text-[13px] font-medium">
              {t("notifications:inbox.pageTitle")}
            </h1>
          </PageHeader>
          {isPending ? (
            <p role="status" className="p-5 text-muted-foreground text-sm">
              {t("common:empty.loading")}
            </p>
          ) : isError && !data ? (
            <div className="flex flex-col items-start gap-3 p-5">
              <p role="alert" className="text-muted-foreground text-sm">
                {t("notifications:inbox.loadError")}
              </p>
              <Button variant="outline" onClick={() => void refetch()}>
                {t("common:error.tryAgain")}
              </Button>
            </div>
          ) : (
            <InboxList
              workspaceId={workspaceId}
              notifications={notifications}
              selectedId={selected?.id}
              onSelect={handleSelect}
            />
          )}
        </div>
        <div
          className={cn(
            "min-w-0 flex-1 max-lg:transition-[translate,opacity] max-lg:duration-200 max-lg:ease-out max-lg:starting:translate-x-6 max-lg:starting:opacity-0 motion-reduce:max-lg:starting:translate-x-0",
            !selected && "hidden lg:block",
          )}
        >
          {selected ? (
            <InboxDetail
              notification={selected}
              workspaceId={workspaceId}
              onBack={() => {
                setWentBack(true);
                setSelectedId(undefined);
              }}
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
              <Inbox
                aria-hidden="true"
                strokeWidth={1.1}
                className="size-14 text-muted-foreground/45"
              />
              <p className="text-muted-foreground text-[13px]">
                {t("notifications:inbox.selectPrompt")}
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
