import { MAX_EXECUTION_MACHINE_LENGTH } from "@kaneo/permissions";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { parseT3ThreadInput } from "@/components/project/t3-code-integration/t3-code-form-state";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type {
  CreateT3CodeTaskLinkInput,
  T3AgentMapping,
  T3CodeConnection,
  T3ThreadStatus,
} from "@/fetchers/t3-code-integration/types";

const SIMPLE_STATUS_OPTIONS: readonly T3ThreadStatus[] = [
  "running",
  "waiting",
  "completed",
  "settled",
  "failed",
  "cancelled",
] as const;

type LinkT3ThreadDialogProps = {
  open: boolean;
  pending: boolean;
  projectConnection: T3CodeConnection | null | undefined;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: CreateT3CodeTaskLinkInput) => Promise<void>;
};

export function LinkT3ThreadDialog({
  open,
  pending,
  projectConnection,
  onOpenChange,
  onSubmit,
}: LinkT3ThreadDialogProps) {
  const { t } = useTranslation();
  const [threadInput, setThreadInput] = useState("");
  const [t3ThreadTitle, setT3ThreadTitle] = useState("");
  const [machineName, setMachineName] = useState(
    projectConnection?.environmentName ?? "",
  );
  const [t3Status, setT3Status] = useState<T3ThreadStatus>("running");
  const [selectedAgentId, setSelectedAgentId] = useState(
    projectConnection?.defaultAgent?.nookAgentId ?? "",
  );
  const [syncTaskStatus, setSyncTaskStatus] = useState(
    projectConnection?.autoSyncStatus ?? true,
  );

  const agentMappings: T3AgentMapping[] =
    projectConnection?.agentMappings ?? [];

  const reset = () => {
    setThreadInput("");
    setT3ThreadTitle("");
    setMachineName(projectConnection?.environmentName ?? "");
    setT3Status("running");
    setSelectedAgentId(projectConnection?.defaultAgent?.nookAgentId ?? "");
    setSyncTaskStatus(projectConnection?.autoSyncStatus ?? true);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    onOpenChange(nextOpen);
    if (!nextOpen && !pending) {
      reset();
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!threadInput.trim() || pending) return;
    const parsed = parseT3ThreadInput(threadInput);
    const preset = agentMappings.find(
      (item) => item.nookAgentId === selectedAgentId,
    );

    await onSubmit({
      t3ThreadId: parsed.t3ThreadId,
      ...(parsed.t3ThreadUrl ? { t3ThreadUrl: parsed.t3ThreadUrl } : {}),
      ...(parsed.environmentId ? { environmentId: parsed.environmentId } : {}),
      ...(machineName.trim() ? { machineName: machineName.trim() } : {}),
      ...(t3ThreadTitle.trim() ? { t3ThreadTitle: t3ThreadTitle.trim() } : {}),
      t3Status,
      ...(preset
        ? {
            nookAgentId: preset.nookAgentId,
            nookAgentName: preset.nookAgentName,
            ...(preset.providerInstanceId
              ? { providerInstanceId: preset.providerInstanceId }
              : {}),
            ...(preset.model ? { model: preset.model } : {}),
            ...(preset.runtimeMode ? { runtimeMode: preset.runtimeMode } : {}),
            ...(preset.interactionMode
              ? { interactionMode: preset.interactionMode }
              : {}),
          }
        : {}),
      syncTaskStatus,
    });

    reset();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <form onSubmit={(event) => void handleSubmit(event)}>
          <DialogHeader>
            <DialogTitle>{t("tasks:t3CodeLinks.dialogTitle")}</DialogTitle>
          </DialogHeader>

          <div className="grid gap-3.5 px-6 py-4">
            <div className="grid gap-1.5">
              <Label htmlFor="t3-thread-input">
                {t("tasks:t3CodeLinks.threadLinkOrId")}
              </Label>
              <Input
                id="t3-thread-input"
                value={threadInput}
                onChange={(event) => setThreadInput(event.target.value)}
                placeholder={t("tasks:t3CodeLinks.threadLinkOrIdPlaceholder")}
                required
                autoFocus
              />
              <p className="text-xs text-muted-foreground">
                {t("tasks:t3CodeLinks.threadLinkHint")}
              </p>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="t3-thread-title">
                {t("tasks:t3CodeLinks.threadTitle")}
              </Label>
              <Input
                id="t3-thread-title"
                value={t3ThreadTitle}
                onChange={(event) => setT3ThreadTitle(event.target.value)}
                placeholder={t("tasks:t3CodeLinks.threadTitlePlaceholder")}
                maxLength={300}
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="t3-thread-machine">
                {t("tasks:machine.label")}
              </Label>
              <Input
                id="t3-thread-machine"
                value={machineName}
                onChange={(event) => setMachineName(event.target.value)}
                placeholder={t("tasks:machine.placeholder")}
                maxLength={MAX_EXECUTION_MACHINE_LENGTH}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="t3-thread-status">
                  {t("tasks:t3CodeLinks.status")}
                </Label>
                <select
                  id="t3-thread-status"
                  className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
                  value={t3Status}
                  onChange={(event) =>
                    setT3Status(event.target.value as T3ThreadStatus)
                  }
                >
                  {SIMPLE_STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {t(`settings:t3CodeIntegration.statuses.${status}`)}
                    </option>
                  ))}
                </select>
              </div>

              {agentMappings.length > 0 && (
                <div className="grid gap-1.5">
                  <Label htmlFor="t3-agent-preset">
                    {t("tasks:t3CodeLinks.agentPreset")}
                  </Label>
                  <select
                    id="t3-agent-preset"
                    className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
                    value={selectedAgentId}
                    onChange={(event) => setSelectedAgentId(event.target.value)}
                  >
                    <option value="">
                      {t("tasks:t3CodeLinks.agentCustom")}
                    </option>
                    {agentMappings.map((mapping) => (
                      <option
                        key={mapping.nookAgentId}
                        value={mapping.nookAgentId}
                      >
                        {mapping.nookAgentName}
                        {mapping.model ? ` · ${mapping.model}` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={syncTaskStatus}
                onChange={(event) => setSyncTaskStatus(event.target.checked)}
              />
              {t("tasks:t3CodeLinks.syncTaskStatus")}
            </label>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => handleOpenChange(false)}
            >
              {t("tasks:t3CodeLinks.cancel")}
            </Button>
            <Button type="submit" disabled={pending || !threadInput.trim()}>
              {pending
                ? t("tasks:t3CodeLinks.linking")
                : t("tasks:t3CodeLinks.linkThread")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
