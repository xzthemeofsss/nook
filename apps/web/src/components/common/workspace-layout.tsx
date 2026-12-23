import type { ReactNode } from "react";
import Layout from "@/components/common/layout";
import { PageHeader } from "@/components/common/page-chrome/page-header";
import { PageToolbar } from "@/components/common/page-chrome/page-toolbar";

type WorkspaceLayoutProps = {
  title: string;
  headerActions?: ReactNode;
  toolbar?: ReactNode;
  toolbarRight?: ReactNode;
  filterBar?: ReactNode;
  children: ReactNode;
  onCreateProject?: () => void;
  className?: string;
  contentClassName?: string;
};

export default function WorkspaceLayout({
  title,
  headerActions,
  toolbar,
  toolbarRight,
  filterBar,
  children,
  className,
  contentClassName,
}: WorkspaceLayoutProps) {
  const hasToolbar = Boolean(toolbar || toolbarRight);

  return (
    <>
      <PageHeader actions={headerActions} actionsClassName={className}>
        <h1 className="truncate text-[13px] font-medium text-foreground">
          {title}
        </h1>
      </PageHeader>
      {hasToolbar ? (
        <PageToolbar right={toolbarRight}>{toolbar}</PageToolbar>
      ) : null}
      {filterBar}
      <Layout.Content className={contentClassName}>{children}</Layout.Content>
    </>
  );
}
