import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { T3AgentMapping } from "@/fetchers/t3-code-integration/types";
import { slugifyAgentId } from "./t3-code-form-state";

type T3CodeAgentMappingsEditorProps = {
  mappings: T3AgentMapping[];
  defaultAgentId: string;
  disabled: boolean;
  onChangeMappings: (next: T3AgentMapping[]) => void;
  onChangeDefaultAgentId: (next: string) => void;
};

export function T3CodeAgentMappingsEditor({
  mappings,
  defaultAgentId,
  disabled,
  onChangeMappings,
  onChangeDefaultAgentId,
}: T3CodeAgentMappingsEditorProps) {
  const { t } = useTranslation();
  const [adding, setAdding] = useState(false);
  const [nookAgentName, setNookAgentName] = useState("");
  const [model, setModel] = useState("");
  const [providerInstanceId, setProviderInstanceId] = useState("");

  const canAdd = !disabled && nookAgentName.trim().length > 0;

  const handleAdd = () => {
    if (!canAdd) return;
    const baseId = slugifyAgentId(nookAgentName);
    let candidateId = baseId;
    let suffix = 2;
    while (mappings.some((item) => item.nookAgentId === candidateId)) {
      candidateId = `${baseId}-${suffix}`;
      suffix += 1;
    }

    const entry: T3AgentMapping = {
      nookAgentId: candidateId,
      nookAgentName: nookAgentName.trim(),
      ...(providerInstanceId.trim()
        ? { providerInstanceId: providerInstanceId.trim() }
        : {}),
      ...(model.trim() ? { model: model.trim() } : {}),
    };
    onChangeMappings([...mappings, entry]);
    if (mappings.length === 0 && !defaultAgentId) {
      onChangeDefaultAgentId(candidateId);
    }
    setNookAgentName("");
    setModel("");
    setProviderInstanceId("");
    setAdding(false);
  };

  const handleRemove = (id: string) => {
    onChangeMappings(mappings.filter((item) => item.nookAgentId !== id));
    if (defaultAgentId === id) {
      onChangeDefaultAgentId("");
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium">
            {t("settings:t3CodeIntegration.agentSectionTitle")}
          </p>
          <p className="text-xs text-muted-foreground">
            {t("settings:t3CodeIntegration.agentSectionSubtitle")}
          </p>
        </div>
        {!disabled && !adding && (
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => setAdding(true)}
          >
            <Plus className="size-3.5" />
            {t("settings:t3CodeIntegration.addAgent")}
          </Button>
        )}
      </div>

      {mappings.length > 0 && (
        <div className="space-y-2">
          {mappings.map((mapping) => (
            <div
              key={mapping.nookAgentId}
              className="flex items-center justify-between gap-2 rounded-md border border-border bg-background px-3 py-2 text-xs"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-medium text-foreground">
                    {mapping.nookAgentName}
                  </span>
                  {defaultAgentId === mapping.nookAgentId && (
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                      {t("settings:t3CodeIntegration.defaultAgentBadge")}
                    </span>
                  )}
                </div>
                <p className="truncate text-muted-foreground">
                  {[mapping.model, mapping.providerInstanceId]
                    .filter(Boolean)
                    .join(" · ") ||
                    t("settings:t3CodeIntegration.agentAnyModel")}
                </p>
              </div>
              {!disabled && (
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    onClick={() =>
                      onChangeDefaultAgentId(
                        defaultAgentId === mapping.nookAgentId
                          ? ""
                          : mapping.nookAgentId,
                      )
                    }
                  >
                    {defaultAgentId === mapping.nookAgentId
                      ? t("settings:t3CodeIntegration.unsetDefault")
                      : t("settings:t3CodeIntegration.setDefault")}
                  </Button>
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    aria-label={t("settings:t3CodeIntegration.removeAgent", {
                      name: mapping.nookAgentName,
                    })}
                    onClick={() => handleRemove(mapping.nookAgentId)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {!disabled && adding && (
        <div className="space-y-2.5 rounded-md border border-dashed border-border p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <Input
              aria-label={t("settings:t3CodeIntegration.nookAgentName")}
              placeholder={t(
                "settings:t3CodeIntegration.nookAgentNamePlaceholder",
              )}
              value={nookAgentName}
              onChange={(event) => setNookAgentName(event.target.value)}
            />
            <Input
              aria-label={t("settings:t3CodeIntegration.model")}
              placeholder={t("settings:t3CodeIntegration.modelPlaceholder")}
              value={model}
              onChange={(event) => setModel(event.target.value)}
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <Input
              aria-label={t("settings:t3CodeIntegration.providerInstanceId")}
              placeholder={t(
                "settings:t3CodeIntegration.providerInstanceIdPlaceholder",
              )}
              className="max-w-56"
              value={providerInstanceId}
              onChange={(event) => setProviderInstanceId(event.target.value)}
            />
            <div className="flex gap-1.5">
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() => setAdding(false)}
              >
                {t("tasks:t3CodeLinks.cancel")}
              </Button>
              <Button
                type="button"
                size="xs"
                disabled={!canAdd}
                onClick={handleAdd}
              >
                {t("settings:t3CodeIntegration.addAgent")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
