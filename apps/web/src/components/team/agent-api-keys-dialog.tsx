import { MAX_EXECUTION_MACHINE_LENGTH } from "@kaneo/permissions";
import { CheckIcon, CopyIcon, KeyRoundIcon, Trash2Icon } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import useCreateWorkspaceAgentApiKey from "@/hooks/mutations/workspace/use-create-workspace-agent-api-key";
import useRevokeWorkspaceAgentApiKey from "@/hooks/mutations/workspace/use-revoke-workspace-agent-api-key";
import useWorkspaceAgentApiKeys from "@/hooks/queries/workspace/use-workspace-agent-api-keys";
import { getMachineBadgeDisplay } from "@/lib/agent-kind";
import { cn } from "@/lib/cn";
import { copyToClipboard } from "@/lib/copy-to-clipboard";
import { formatDateMedium } from "@/lib/format";
import { toast } from "@/lib/toast";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../ui/dialog";
import { Input } from "../ui/input";
import { Separator } from "../ui/separator";

type Props = {
  workspaceId: string;
  agent: { userId: string; name: string } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function AgentApiKeysDialog({ workspaceId, agent, open, onOpenChange }: Props) {
  const { t } = useTranslation();
  const [keyName, setKeyName] = useState("");
  const [machineName, setMachineName] = useState("");
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const {
    data,
    isLoading,
    isError,
    error: loadError,
  } = useWorkspaceAgentApiKeys(workspaceId, agent?.userId, open);
  const { mutateAsync: createKey, isPending: isCreating } =
    useCreateWorkspaceAgentApiKey();
  const { mutateAsync: revokeKey, isPending: isRevoking } =
    useRevokeWorkspaceAgentApiKey();

  const apiKeys = data?.apiKeys ?? [];

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!agent) return;
    const trimmed = keyName.trim();
    const trimmedMachine = machineName.trim();
    if (!trimmed) return;

    try {
      const created = await createKey({
        workspaceId,
        userId: agent.userId,
        name: trimmed,
        ...(trimmedMachine ? { machineName: trimmedMachine } : {}),
      });
      setCreatedKey(created.key);
      setCopied(false);
      setKeyName("");
      setMachineName("");
      toast.success(t("team:agentApiKeys.createSuccess"), {
        icon: KeyRoundIcon,
      });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("team:agentApiKeys.createError"),
      );
    }
  };

  const handleCopy = async () => {
    if (!createdKey) return;
    if (await copyToClipboard(createdKey)) {
      setCopied(true);
      return;
    }
    toast.error(t("settings:apiKey.createdModal.copyError"));
  };

  const handleRevoke = async (apiKeyId: string) => {
    if (!agent) return;
    try {
      await revokeKey({
        workspaceId,
        userId: agent.userId,
        apiKeyId,
      });
      toast.success(t("team:agentApiKeys.revokeSuccess"), {
        icon: Trash2Icon,
      });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("team:agentApiKeys.revokeError"),
      );
    }
  };

  const resetOnClose = (isOpen: boolean) => {
    if (isOpen) return;
    setKeyName("");
    setMachineName("");
    setCreatedKey(null);
    setCopied(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={resetOnClose}
    >
      <DialogPopup className="w-full max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {t("team:agentApiKeys.title", { name: agent?.name ?? "" })}
          </DialogTitle>
          <DialogDescription>
            {t("team:agentApiKeys.description")}
          </DialogDescription>
        </DialogHeader>

        <DialogPanel className="space-y-4">
          {createdKey ? (
            <div className="space-y-2 rounded-lg border border-border bg-muted/40 p-3">
              <p className="text-xs font-medium text-foreground">
                {t("team:agentApiKeys.createdNotice")}
              </p>
              <div className="flex items-center gap-2 rounded-md border border-input bg-background py-1.5 ps-3 pe-1.5">
                <code className="min-w-0 flex-1 select-all truncate font-mono text-xs">
                  {createdKey}
                </code>
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  onClick={handleCopy}
                >
                  {copied ? (
                    <>
                      <CheckIcon
                        aria-hidden="true"
                        className="text-success-foreground"
                      />
                      {t("settings:apiKey.createdModal.copied")}
                    </>
                  ) : (
                    <>
                      <CopyIcon aria-hidden="true" />
                      {t("settings:apiKey.createdModal.copy")}
                    </>
                  )}
                </Button>
              </div>
            </div>
          ) : null}

          <form
            onSubmit={handleCreate}
            className="flex flex-wrap items-center gap-2 sm:flex-nowrap"
          >
            <Input
              value={keyName}
              onChange={(event) => setKeyName(event.target.value)}
              placeholder={t("team:agentApiKeys.namePlaceholder")}
              maxLength={100}
              disabled={isCreating}
              aria-label={t("team:agentApiKeys.nameLabel")}
            />
            <Input
              value={machineName}
              onChange={(event) => setMachineName(event.target.value)}
              placeholder={t("team:agentApiKeys.machinePlaceholder")}
              maxLength={MAX_EXECUTION_MACHINE_LENGTH}
              disabled={isCreating}
              aria-label={t("team:agentApiKeys.machineLabel")}
              className="sm:max-w-36"
            />
            <Button
              type="submit"
              size="sm"
              disabled={!keyName.trim() || isCreating}
              className="shrink-0"
            >
              {t("team:agentApiKeys.createButton")}
            </Button>
          </form>

          <Separator />

          <div className="space-y-2">
            {isLoading ? (
              <p className="text-xs text-muted-foreground">
                {t("common:empty.loading")}
              </p>
            ) : isError ? (
              <p className="text-xs text-destructive">
                {loadError instanceof Error
                  ? loadError.message
                  : t("team:agentApiKeys.loadError")}
              </p>
            ) : apiKeys.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">
                {t("team:agentApiKeys.empty")}
              </p>
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border">
                {apiKeys.map((apiKey) => {
                  const machineBadge = getMachineBadgeDisplay(
                    apiKey.machineName,
                  );
                  return (
                    <li
                      key={apiKey.id}
                      className="flex items-center justify-between gap-3 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-medium text-foreground">
                            {apiKey.name || t("team:agentApiKeys.unnamedKey")}
                          </span>
                          {machineBadge ? (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-muted/60 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                              <span
                                aria-hidden="true"
                                className={cn(
                                  "flex size-3.5 items-center justify-center rounded-[3px] text-[8px] font-bold",
                                  machineBadge.toneClassName,
                                )}
                              >
                                {machineBadge.text}
                              </span>
                              {machineBadge.name}
                            </span>
                          ) : null}
                          {apiKey.start ? (
                            <code className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                              {apiKey.start}…
                            </code>
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {t("team:agentApiKeys.createdAt", {
                            date: formatDateMedium(apiKey.createdAt),
                          })}
                          {apiKey.lastUsedAt
                            ? ` · ${t("team:agentApiKeys.lastUsedAt", {
                                date: formatDateMedium(apiKey.lastUsedAt),
                              })}`
                            : ""}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        disabled={isRevoking}
                        aria-label={t("team:agentApiKeys.revokeAria", {
                          name: apiKey.name || apiKey.id,
                        })}
                        onClick={() => void handleRevoke(apiKey.id)}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2Icon className="size-3.5" />
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </DialogPanel>

        <DialogFooter>
          <DialogClose render={<Button variant="outline" size="sm" />}>
            {t("team:inviteModal.done")}
          </DialogClose>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}

export default AgentApiKeysDialog;
