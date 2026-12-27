import { ChevronDown, ChevronRight, Copy } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { DeliveryFooter } from "@/components/project/integrations/delivery-panel/delivery-footer";
import { DeliveryPanelSkeleton } from "@/components/project/integrations/delivery-panel/delivery-panel-skeleton";
import { IntegrationPanel } from "@/components/project/integrations/panel/integration-panel";
import { IntegrationPanelSection } from "@/components/project/integrations/panel/integration-panel-section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGetColumns } from "@/hooks/queries/column/use-get-columns";
import { useT3CodeIntegration } from "@/hooks/queries/t3-code-integration/use-t3-code-integration";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { toast } from "@/lib/toast";
import { T3CodeAgentMappingsEditor } from "./t3-code-agent-mappings-editor";
import {
  buildT3CodeConnectionPayload,
  EMPTY_T3_CODE_FORM,
  fromT3CodeConnection,
  type T3CodeFormValues,
} from "./t3-code-form-state";
import { T3CodeStatusMappingsEditor } from "./t3-code-status-mappings-editor";

export function T3CodeIntegrationSettings({
  projectId,
}: {
  projectId: string;
}) {
  const { t } = useTranslation();
  const { canManageSettings } = useWorkspacePermission();
  const query = useT3CodeIntegration(projectId);
  const { data: columns = [] } = useGetColumns(projectId);
  const [values, setValues] = useState<T3CodeFormValues>(EMPTY_T3_CODE_FORM);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [message, setMessage] = useState("");

  const integration = query.data;
  const canEdit = canManageSettings();

  useEffect(() => {
    setValues(fromT3CodeConnection(integration));
  }, [integration]);

  if (query.isLoading) return <DeliveryPanelSkeleton />;
  if (query.isError) {
    return (
      <div role="alert" className="space-y-2 p-4">
        <p className="text-sm">{t("settings:t3CodeIntegration.loadError")}</p>
        <Button type="button" size="sm" onClick={() => void query.refetch()}>
          {t("settings:t3CodeIntegration.retry")}
        </Button>
      </div>
    );
  }

  const busy = query.isPending;
  const ready =
    values.t3ProjectTitle.trim().length > 0 ||
    values.t3ProjectId.trim().length > 0 ||
    values.workspaceRoot.trim().length > 0;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canEdit || !ready) return;
    setMessage("");
    try {
      await query.save(buildT3CodeConnectionPayload(values));
      setValues((current) => ({
        ...current,
        syncSecret: "",
        clearSyncSecret: false,
      }));
      toast.success(t("settings:t3CodeIntegration.saved"));
    } catch {
      setMessage(t("settings:t3CodeIntegration.saveError"));
    }
  };

  const disconnect = async () => {
    try {
      await query.disconnect();
      setValues(EMPTY_T3_CODE_FORM);
      toast.success(t("settings:t3CodeIntegration.removed"));
      return true;
    } catch {
      setMessage(t("settings:t3CodeIntegration.removeError"));
      return false;
    }
  };

  const handleCopyWebhookUrl = async () => {
    if (!integration?.webhookUrl) return;
    try {
      await navigator.clipboard.writeText(integration.webhookUrl);
      toast.success(t("settings:t3CodeIntegration.webhookUrlCopied"));
    } catch {
      toast.error(t("settings:t3CodeIntegration.copyError"));
    }
  };

  return (
    <form onSubmit={(event) => void submit(event)}>
      <IntegrationPanel>
        {/* 1. Project binding */}
        <IntegrationPanelSection className="space-y-3">
          <div>
            <p className="text-sm font-medium">
              {t("settings:t3CodeIntegration.projectSectionTitle")}
            </p>
            <p className="text-xs text-muted-foreground">
              {t("settings:t3CodeIntegration.instructions")}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-sm">
              <span>{t("settings:t3CodeIntegration.t3ProjectTitle")}</span>
              <Input
                aria-label={t("settings:t3CodeIntegration.t3ProjectTitle")}
                placeholder={t(
                  "settings:t3CodeIntegration.t3ProjectTitlePlaceholder",
                )}
                value={values.t3ProjectTitle}
                disabled={!canEdit || busy}
                onChange={(event) =>
                  setValues((current) => ({
                    ...current,
                    t3ProjectTitle: event.target.value,
                  }))
                }
              />
            </label>

            <label className="block space-y-1 text-sm">
              <span>{t("settings:t3CodeIntegration.workspaceRoot")}</span>
              <Input
                aria-label={t("settings:t3CodeIntegration.workspaceRoot")}
                placeholder={t(
                  "settings:t3CodeIntegration.workspaceRootPlaceholder",
                )}
                value={values.workspaceRoot}
                disabled={!canEdit || busy}
                onChange={(event) =>
                  setValues((current) => ({
                    ...current,
                    workspaceRoot: event.target.value,
                  }))
                }
              />
            </label>
          </div>
        </IntegrationPanelSection>

        {/* 2. Status sync rules */}
        <IntegrationPanelSection>
          <T3CodeStatusMappingsEditor
            columns={columns}
            autoSyncStatus={values.autoSyncStatus}
            statusMappings={values.statusMappings}
            disabled={!canEdit || busy}
            onChangeAutoSync={(autoSyncStatus) =>
              setValues((current) => ({ ...current, autoSyncStatus }))
            }
            onChangeStatusMappings={(statusMappings) =>
              setValues((current) => ({ ...current, statusMappings }))
            }
          />
        </IntegrationPanelSection>

        {/* 3. Agents */}
        <IntegrationPanelSection>
          <T3CodeAgentMappingsEditor
            mappings={values.agentMappings}
            defaultAgentId={values.defaultAgentId}
            disabled={!canEdit || busy}
            onChangeMappings={(agentMappings) =>
              setValues((current) => ({ ...current, agentMappings }))
            }
            onChangeDefaultAgentId={(defaultAgentId) =>
              setValues((current) => ({ ...current, defaultAgentId }))
            }
          />
        </IntegrationPanelSection>

        {/* 4. Collapsed Advanced technical settings */}
        <IntegrationPanelSection className="space-y-3">
          <button
            type="button"
            className="flex w-full items-center justify-between text-left text-xs font-medium text-muted-foreground hover:text-foreground"
            onClick={() => setShowAdvanced((open) => !open)}
          >
            <span className="flex items-center gap-1.5">
              {showAdvanced ? (
                <ChevronDown className="size-3.5" />
              ) : (
                <ChevronRight className="size-3.5" />
              )}
              {t("settings:t3CodeIntegration.advancedSettings")}
            </span>
          </button>

          {showAdvanced && (
            <div className="space-y-3 pt-1">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-sm">
                  <span>{t("settings:t3CodeIntegration.t3ProjectId")}</span>
                  <Input
                    aria-label={t("settings:t3CodeIntegration.t3ProjectId")}
                    placeholder={t(
                      "settings:t3CodeIntegration.t3ProjectIdPlaceholder",
                    )}
                    value={values.t3ProjectId}
                    disabled={!canEdit || busy}
                    onChange={(event) =>
                      setValues((current) => ({
                        ...current,
                        t3ProjectId: event.target.value,
                      }))
                    }
                  />
                </label>

                <label className="block space-y-1 text-sm">
                  <span>{t("settings:t3CodeIntegration.environmentId")}</span>
                  <Input
                    aria-label={t("settings:t3CodeIntegration.environmentId")}
                    placeholder={t(
                      "settings:t3CodeIntegration.environmentIdPlaceholder",
                    )}
                    value={values.environmentId}
                    disabled={!canEdit || busy}
                    onChange={(event) =>
                      setValues((current) => ({
                        ...current,
                        environmentId: event.target.value,
                      }))
                    }
                  />
                </label>
              </div>

              <label className="block space-y-1 text-sm">
                <span>{t("settings:t3CodeIntegration.environmentName")}</span>
                <Input
                  aria-label={t("settings:t3CodeIntegration.environmentName")}
                  placeholder={t(
                    "settings:t3CodeIntegration.environmentNamePlaceholder",
                  )}
                  value={values.environmentName}
                  disabled={!canEdit || busy}
                  onChange={(event) =>
                    setValues((current) => ({
                      ...current,
                      environmentName: event.target.value,
                    }))
                  }
                />
              </label>

              {integration && (
                <label className="block space-y-1 text-sm">
                  <span>{t("settings:t3CodeIntegration.webhookUrl")}</span>
                  <div className="flex gap-2">
                    <Input
                      aria-label={t("settings:t3CodeIntegration.webhookUrl")}
                      readOnly
                      value={integration.webhookUrl}
                      className="font-mono text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleCopyWebhookUrl()}
                    >
                      <Copy className="size-3.5" />
                      {t("settings:t3CodeIntegration.copy")}
                    </Button>
                  </div>
                </label>
              )}

              <div className="space-y-1.5 text-sm">
                <label className="block space-y-1">
                  <span>{t("settings:t3CodeIntegration.syncSecret")}</span>
                  <Input
                    aria-label={t("settings:t3CodeIntegration.syncSecret")}
                    type="password"
                    autoComplete="new-password"
                    placeholder={
                      integration?.syncSecretConfigured
                        ? t("settings:t3CodeIntegration.syncSecretConfigured", {
                            masked: integration.maskedSyncSecret ?? "••••",
                          })
                        : t("settings:t3CodeIntegration.syncSecretPlaceholder")
                    }
                    value={values.syncSecret}
                    disabled={!canEdit || busy || values.clearSyncSecret}
                    onChange={(event) =>
                      setValues((current) => ({
                        ...current,
                        syncSecret: event.target.value,
                      }))
                    }
                  />
                </label>
                {integration?.syncSecretConfigured && canEdit && (
                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={values.clearSyncSecret}
                      disabled={busy}
                      onChange={(event) =>
                        setValues((current) => ({
                          ...current,
                          clearSyncSecret: event.target.checked,
                          syncSecret: event.target.checked
                            ? ""
                            : current.syncSecret,
                        }))
                      }
                    />
                    {t("settings:t3CodeIntegration.clearSyncSecret")}
                  </label>
                )}
              </div>

              {integration && (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={values.isActive}
                    disabled={!canEdit || busy}
                    onChange={(event) =>
                      setValues((current) => ({
                        ...current,
                        isActive: event.target.checked,
                      }))
                    }
                  />
                  {t("settings:t3CodeIntegration.active")}
                </label>
              )}
            </div>
          )}
        </IntegrationPanelSection>

        {message && (
          <IntegrationPanelSection>
            <p role="alert" className="text-sm text-destructive">
              {message}
            </p>
          </IntegrationPanelSection>
        )}

        {canEdit && (
          <DeliveryFooter
            busy={busy || !ready}
            connectLabel={t("settings:t3CodeIntegration.connect")}
            connected={Boolean(integration)}
            disconnectDescription={t(
              "settings:t3CodeIntegration.disconnectDescription",
            )}
            disconnectTitle={t("settings:t3CodeIntegration.disconnectTitle")}
            disconnecting={busy}
            onDisconnect={disconnect}
          />
        )}
      </IntegrationPanel>
    </form>
  );
}
