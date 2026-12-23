import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type { T3StatusMappings } from "@/fetchers/t3-code-integration/types";
import {
  applyGroupMappedSlug,
  getGroupMappedSlug,
  isDoneColumnOption,
  suggestDefaultStatusMappings,
  T3_STATUS_RULE_GROUPS,
} from "./t3-code-form-state";

type ColumnOption = {
  id: string;
  name: string;
  slug: string;
  isFinal?: boolean;
};

type T3CodeStatusMappingsEditorProps = {
  columns: ColumnOption[];
  autoSyncStatus: boolean;
  statusMappings: T3StatusMappings;
  disabled: boolean;
  onChangeAutoSync: (next: boolean) => void;
  onChangeStatusMappings: (next: T3StatusMappings) => void;
};

export function T3CodeStatusMappingsEditor({
  columns,
  autoSyncStatus,
  statusMappings,
  disabled,
  onChangeAutoSync,
  onChangeStatusMappings,
}: T3CodeStatusMappingsEditorProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium">
            {t("settings:t3CodeIntegration.statusSectionTitle")}
          </p>
          <p className="text-xs text-muted-foreground">
            {t("settings:t3CodeIntegration.statusSectionSubtitle")}
          </p>
        </div>
        {!disabled && columns.length > 0 && (
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() =>
              onChangeStatusMappings(suggestDefaultStatusMappings(columns))
            }
          >
            {t("settings:t3CodeIntegration.applyDefaultMappings")}
          </Button>
        )}
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={autoSyncStatus}
          disabled={disabled}
          onChange={(event) => onChangeAutoSync(event.target.checked)}
        />
        {t("settings:t3CodeIntegration.autoSyncStatus")}
      </label>

      {autoSyncStatus && (
        <div className="space-y-2">
          {T3_STATUS_RULE_GROUPS.map((group) => {
            const allowedColumns = group.allowDone
              ? columns
              : columns.filter((col) => !isDoneColumnOption(col));
            const rawSlug = getGroupMappedSlug(statusMappings, group);
            const selectedSlug = allowedColumns.some(
              (col) => col.slug === rawSlug,
            )
              ? rawSlug
              : "";
            return (
              <label
                key={group.key}
                className="flex items-center justify-between gap-3 rounded-md bg-muted/50 px-3 py-2 text-xs"
              >
                <span className="flex items-center gap-2 font-medium text-foreground">
                  <span
                    aria-hidden="true"
                    className={`size-2 shrink-0 rounded-full ${group.dotClassName}`}
                  />
                  {t(`settings:t3CodeIntegration.statusRules.${group.key}`)}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">
                    {t("settings:t3CodeIntegration.moveToColumn")}
                  </span>
                  <select
                    aria-label={t(
                      "settings:t3CodeIntegration.statusMappingFor",
                      {
                        status: t(
                          `settings:t3CodeIntegration.statusRules.${group.key}`,
                        ),
                      },
                    )}
                    className="h-7 rounded-md border border-input bg-background px-2 text-xs"
                    value={selectedSlug}
                    disabled={disabled}
                    onChange={(event) =>
                      onChangeStatusMappings(
                        applyGroupMappedSlug(
                          statusMappings,
                          group,
                          event.target.value,
                        ),
                      )
                    }
                  >
                    <option value="">
                      {t("settings:t3CodeIntegration.statusUnmapped")}
                    </option>
                    {allowedColumns.map((col) => (
                      <option key={col.id} value={col.slug}>
                        {col.name}
                      </option>
                    ))}
                  </select>
                </div>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
