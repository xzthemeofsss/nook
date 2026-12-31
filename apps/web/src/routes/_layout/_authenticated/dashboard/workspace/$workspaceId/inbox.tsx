import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { WorkspaceHub } from "@/components/inbox/workspace-hub";
import PageTitle from "@/components/page-title";

export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/workspace/$workspaceId/inbox",
)({
  component: RouteComponent,
});

function RouteComponent() {
  const { t } = useTranslation();
  const { workspaceId } = Route.useParams();

  return (
    <>
      <PageTitle title={t("notifications:inbox.pageTitle")} />
      <WorkspaceHub workspaceId={workspaceId} initialTab="notifications" />
    </>
  );
}
