import { Calendar, FolderKanban } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  type ViewPillTabOption,
  ViewPillTabs,
} from "@/components/common/page-chrome/view-pill-tabs";

export type MyTasksGroupBy = "dueDate" | "project";

type MyTasksGroupByProps = {
  value: MyTasksGroupBy;
  onChange: (value: MyTasksGroupBy) => void;
};

export function MyTasksGroupByToggle({ value, onChange }: MyTasksGroupByProps) {
  const { t } = useTranslation();
  const options: ReadonlyArray<ViewPillTabOption<MyTasksGroupBy>> = [
    {
      value: "dueDate",
      label: t("workspace:myTasks.groupBy.dueDate"),
      icon: <Calendar />,
    },
    {
      value: "project",
      label: t("workspace:myTasks.groupBy.project"),
      icon: <FolderKanban />,
    },
  ];

  return (
    <ViewPillTabs
      ariaLabel={t("workspace:myTasks.groupBy.label")}
      value={value}
      onChange={onChange}
      options={options}
    />
  );
}
