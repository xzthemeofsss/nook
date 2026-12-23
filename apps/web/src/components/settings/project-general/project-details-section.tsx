import { ImageUp } from "lucide-react";
import { type UseFormReturn, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { ProjectIconPicker } from "@/components/project-icon/project-icon-picker";
import { ProjectBackgroundRow } from "@/components/settings/project-general/project-background-row";
import type { ProjectFormValues } from "@/components/settings/project-general/project-form-values";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsFormRow } from "@/components/settings/settings-form-row";
import { SettingsRow } from "@/components/settings/settings-row";
import { SettingsSection } from "@/components/settings/settings-section";
import { Form, FormField } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import useUploadProjectIcon from "@/hooks/mutations/project/use-upload-project-icon";
import { toast } from "@/lib/toast";
import type { ProjectWithTasks } from "@/types/project";

type ProjectDetailsSectionProps = {
  form: UseFormReturn<ProjectFormValues>;
  project: ProjectWithTasks | undefined;
  canEdit: boolean;
};

export function ProjectDetailsSection({
  form,
  project,
  canEdit,
}: ProjectDetailsSectionProps) {
  const { t } = useTranslation();
  const slug = useWatch({ control: form.control, name: "slug" });
  const icon = useWatch({ control: form.control, name: "icon" });
  const { mutateAsync: uploadProjectIcon, isPending: isUploadingIcon } =
    useUploadProjectIcon(project?.workspaceId);

  const handleUploadIcon = async (file: File) => {
    if (!project?.id) return false;
    try {
      const saved = await uploadProjectIcon({ projectId: project.id, file });
      form.setValue("icon", saved.url, { shouldDirty: false });
      toast.success(t("common:projectIcon.uploadSuccess"), { icon: ImageUp });
      return true;
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("common:projectIcon.uploadError"),
      );
      return false;
    }
  };

  return (
    <SettingsSection title={t("settings:projectGeneral.projectInfoTitle")}>
      <Form {...form}>
        <form onSubmit={(event) => event.preventDefault()}>
          <SettingsCard>
            <FormField
              control={form.control}
              name="includeSubtasks"
              render={({ field }) => (
                <SettingsFormRow label={t("tasks:display.includeSubtasks")}>
                  <Switch
                    checked={field.value ?? true}
                    onCheckedChange={field.onChange}
                    disabled={!canEdit}
                  />
                </SettingsFormRow>
              )}
            />
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <SettingsFormRow
                  label={t("settings:projectGeneral.projectNameLabel")}
                >
                  <Input
                    size="sm"
                    className="rounded-md sm:w-(--settings-input-width)"
                    placeholder={t(
                      "settings:projectGeneral.projectNamePlaceholder",
                    )}
                    disabled={!canEdit}
                    {...field}
                  />
                </SettingsFormRow>
              )}
            />
            <FormField
              control={form.control}
              name="slug"
              render={({ field }) => (
                <SettingsFormRow
                  label={t("settings:projectGeneral.keyLabel")}
                  description={t("settings:projectGeneral.keyHint", {
                    slug: slug?.trim() || "ABC",
                  })}
                >
                  <Input
                    size="sm"
                    className="font-mono rounded-md sm:w-(--settings-input-width)"
                    placeholder={t("settings:projectGeneral.keyPlaceholder")}
                    disabled={!canEdit}
                    {...field}
                  />
                </SettingsFormRow>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <SettingsFormRow
                  label={t("settings:projectGeneral.descriptionLabel")}
                >
                  <Input
                    size="sm"
                    className="rounded-md sm:w-(--settings-input-width)"
                    placeholder={t(
                      "settings:projectGeneral.descriptionPlaceholder",
                    )}
                    disabled={!canEdit}
                    {...field}
                  />
                </SettingsFormRow>
              )}
            />
            <SettingsRow
              title={t("settings:projectGeneral.iconLabel")}
              description={t("settings:projectGeneral.iconHint")}
            >
              <ProjectIconPicker
                value={icon}
                disabled={!canEdit}
                isUploadingImage={isUploadingIcon}
                onSelectImage={project?.id ? handleUploadIcon : undefined}
                onChange={(next) =>
                  form.setValue("icon", next, {
                    shouldDirty: true,
                    shouldValidate: true,
                  })
                }
              />
            </SettingsRow>
            <ProjectBackgroundRow project={project} canEdit={canEdit} />
          </SettingsCard>
        </form>
      </Form>
    </SettingsSection>
  );
}
