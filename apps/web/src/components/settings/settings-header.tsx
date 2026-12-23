import { useTranslation } from "react-i18next";
import { useSidebar } from "@/components/ui/sidebar";
import { PageHeader } from "@/components/common/page-chrome/page-header";
import type { SettingsBreadcrumb } from "@/components/settings/nav/get-settings-breadcrumb";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

type SettingsHeaderProps = {
  breadcrumb: SettingsBreadcrumb | null;
};

export function SettingsHeader({ breadcrumb }: SettingsHeaderProps) {
  const { t } = useTranslation();
  const { open, isMobile } = useSidebar();

  if (open && !isMobile) return null;

  return (
    <PageHeader className="border-transparent">
      <Breadcrumb className="min-w-0 text-[13px]">
        <BreadcrumbList className="flex-nowrap gap-1.5 text-[13px]">
          <BreadcrumbItem className="min-w-0">
            <span className="truncate font-normal text-muted-foreground">
              {breadcrumb?.section ?? t("navigation:page.settingsTitle")}
            </span>
          </BreadcrumbItem>
          {breadcrumb ? (
            <>
              <BreadcrumbSeparator className="text-muted-foreground/50" />
              <BreadcrumbItem className="min-w-0">
                <BreadcrumbPage className="truncate text-[13px] font-medium text-foreground">
                  {breadcrumb.page}
                </BreadcrumbPage>
              </BreadcrumbItem>
            </>
          ) : null}
        </BreadcrumbList>
      </Breadcrumb>
    </PageHeader>
  );
}
