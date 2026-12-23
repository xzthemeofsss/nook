import { Columns3 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { DisplaySection } from "@/components/project/display/display-section";
import { Button } from "@/components/ui/button";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";

type ManageColumnsDisplaySectionProps = {
  onManageColumns: () => void;
};

export function ManageColumnsDisplaySection({
  onManageColumns,
}: ManageColumnsDisplaySectionProps) {
  const { t } = useTranslation();
  const { canUpdateProjects } = useWorkspacePermission();

  if (!canUpdateProjects()) return null;

  return (
    <DisplaySection>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onManageColumns}
        className="w-full justify-start gap-2 px-1.5 font-normal"
      >
        <Columns3
          aria-hidden="true"
          className="size-3.5 text-muted-foreground"
        />
        {t("settings:columnEditor.manageColumns")}
      </Button>
    </DisplaySection>
  );
}
