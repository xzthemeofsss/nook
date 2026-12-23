import { useTranslation } from "react-i18next";
import { ColumnList } from "@/components/project/columns/column-list";
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";

type ManageColumnsDialogProps = {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function ManageColumnsDialog({
  projectId,
  open,
  onOpenChange,
}: ManageColumnsDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("settings:columnEditor.manageColumns")}</DialogTitle>
          <DialogDescription>
            {t("settings:columnEditor.manageColumnsDescription")}
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <ColumnList projectId={projectId} />
        </DialogPanel>
      </DialogPopup>
    </Dialog>
  );
}
