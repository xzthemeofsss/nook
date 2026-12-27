import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import {
  AGENT_KINDS,
  type AgentKind,
  MAX_EXECUTION_MACHINE_LENGTH,
} from "@kaneo/permissions";
import { Bot, CheckIcon, CopyIcon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod/v4";
import { AgentKindIcon } from "@/components/icons/agent-kind-icon";
import useCreateWorkspaceAgent from "@/hooks/mutations/workspace/use-create-workspace-agent";
import useCreateWorkspaceAgentApiKey from "@/hooks/mutations/workspace/use-create-workspace-agent-api-key";
import useGetProjects from "@/hooks/queries/project/use-get-projects";
import useGetMyProjectAccess from "@/hooks/queries/workspace-users/use-get-my-project-access";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { AGENT_KIND_META } from "@/lib/agent-kind";
import { cn } from "@/lib/cn";
import { copyToClipboard } from "@/lib/copy-to-clipboard";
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
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "../ui/form";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Switch } from "../ui/switch";
import { isProjectAccessComplete } from "./project-access/is-project-access-complete";
import {
  ALL_PROJECTS_ACCESS,
  type ProjectAccessValue,
  SELECTED_PROJECTS_ACCESS,
} from "./project-access/project-access-value";
import { toProjectAccessRequest } from "./project-access/to-project-access-request";
import ProjectAccessFields from "./project-access-fields";

type Props = {
  workspaceId: string;
  open: boolean;
  onClose: () => void;
};

const createAgentSchema = z.object({
  name: z.string().trim().min(1).max(100),
});

type CreateAgentFormValues = z.infer<typeof createAgentSchema>;

function CreateAgentModal({ workspaceId, open, onClose }: Props) {
  const { t } = useTranslation();
  const { mutateAsync: createAgent } = useCreateWorkspaceAgent();
  const { mutateAsync: createAgentApiKey } = useCreateWorkspaceAgentApiKey();
  const { canCreateMembers, canUpdateMembers } = useWorkspacePermission();
  const canCreate = canCreateMembers();
  const canIssueKey = Boolean(canUpdateMembers?.());
  const myAccess = useGetMyProjectAccess(workspaceId, open);
  const isMyAccessPending = myAccess.isPending;
  const managerLimited =
    myAccess.isError || myAccess.data?.projectAccess === "selected";
  const [agentKind, setAgentKind] = useState<AgentKind | null>(null);
  const [initialMachineName, setInitialMachineName] = useState("");
  const [chosenAccess, setProjectAccess] = useState<ProjectAccessValue | null>(
    null,
  );
  const [generateApiKey, setGenerateApiKey] = useState(true);
  const [createdAgentKey, setCreatedAgentKey] = useState<{
    name: string;
    key: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const projectAccess =
    chosenAccess ??
    (managerLimited ? SELECTED_PROJECTS_ACCESS : ALL_PROJECTS_ACCESS);
  const [showProjectAccessError, setShowProjectAccessError] = useState(false);
  const { data: projects, isLoading: isLoadingProjects } = useGetProjects({
    workspaceId,
    includeArchived: true,
    enabled: open,
  });

  const form = useForm<CreateAgentFormValues>({
    resolver: standardSchemaResolver(createAgentSchema),
    defaultValues: {
      name: "",
    },
  });

  const handleSelectKind = (nextKind: AgentKind | null) => {
    const currentName = form.getValues("name").trim();
    const previousPresetLabel = agentKind
      ? AGENT_KIND_META[agentKind].label
      : "";
    setAgentKind(nextKind);
    if (nextKind && (!currentName || currentName === previousPresetLabel)) {
      form.setValue("name", AGENT_KIND_META[nextKind].label, {
        shouldValidate: true,
      });
    }
  };

  const onSubmit = async ({ name }: CreateAgentFormValues) => {
    if (!workspaceId || !canCreate) {
      toast.error(t("team:createAgentModal.error"));
      return;
    }

    const access = toProjectAccessRequest(
      projectAccess,
      (projects ?? []).map((project) => project.id),
    );
    if (!isProjectAccessComplete(access)) {
      setShowProjectAccessError(true);
      return;
    }

    try {
      const agent = await createAgent({
        workspaceId,
        name,
        ...(agentKind ? { agentKind } : {}),
        ...access,
      });
      toast.success(t("team:createAgentModal.success"), { icon: Bot });

      if (canIssueKey && generateApiKey && agent?.id) {
        try {
          const trimmedMachine = initialMachineName.trim();
          const createdKey = await createAgentApiKey({
            workspaceId,
            userId: agent.id,
            name: trimmedMachine
              ? `${agent.name} (${trimmedMachine})`
              : agent.name,
            ...(trimmedMachine ? { machineName: trimmedMachine } : {}),
          });
          setCreatedAgentKey({ name: agent.name, key: createdKey.key });
          setCopied(false);
          form.reset();
          setAgentKind(null);
          setInitialMachineName("");
          setProjectAccess(null);
          return;
        } catch (keyError) {
          toast.error(
            keyError instanceof Error
              ? keyError.message
              : t("team:agentApiKeys.createError"),
          );
        }
      }

      onClose();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("team:createAgentModal.error"),
      );
    }
  };

  const handleCopyKey = async () => {
    if (!createdAgentKey) return;
    if (await copyToClipboard(createdAgentKey.key)) {
      setCopied(true);
      return;
    }
    toast.error(t("settings:apiKey.createdModal.copyError"));
  };

  const resetAfterClose = (isOpen: boolean) => {
    if (isOpen) return;
    form.reset();
    setAgentKind(null);
    setInitialMachineName("");
    setProjectAccess(null);
    setGenerateApiKey(true);
    setCreatedAgentKey(null);
    setCopied(false);
    setShowProjectAccessError(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      onOpenChangeComplete={resetAfterClose}
    >
      <DialogPopup className="w-full max-w-md">
        <DialogHeader className="gap-1 px-5 pt-4 pb-2 in-[[data-slot=dialog-popup]:has([data-slot=dialog-panel])]:pb-2">
          <DialogTitle className="text-[15px] leading-5 font-medium">
            {createdAgentKey
              ? t("team:createAgentModal.createdTitle", {
                  name: createdAgentKey.name,
                })
              : t("team:createAgentModal.title")}
          </DialogTitle>
          <DialogDescription>
            {createdAgentKey
              ? t("team:agentApiKeys.createdNotice")
              : t("team:createAgentModal.description")}
          </DialogDescription>
        </DialogHeader>

        {createdAgentKey ? (
          <>
            <DialogPanel className="px-5 py-3 in-[[data-slot=dialog-popup]:has([data-slot=dialog-header])]:pt-3">
              <div className="flex items-center gap-2 rounded-lg border border-input bg-muted/40 py-1.5 ps-3 pe-1.5">
                <code className="min-w-0 flex-1 select-all truncate font-mono text-xs">
                  {createdAgentKey.key}
                </code>
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  onClick={handleCopyKey}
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
            </DialogPanel>
            <DialogFooter className="border-t border-border/60 px-5 py-3 sm:py-3">
              <Button
                size="sm"
                onClick={onClose}
                className="h-7 rounded-full px-3 text-xs font-medium"
              >
                {t("team:inviteModal.done")}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="contents">
              <DialogPanel className="space-y-3.5 px-5 py-3 in-[[data-slot=dialog-popup]:has([data-slot=dialog-header])]:pt-3">
                <div className="space-y-1.5">
                  <Label className="text-[13px] sm:text-[13px]">
                    {t("team:createAgentModal.kindLabel")}
                  </Label>
                  <div className="grid grid-cols-5 gap-1.5">
                    {AGENT_KINDS.map((kind) => {
                      const meta = AGENT_KIND_META[kind];
                      const selected = agentKind === kind;
                      return (
                        <button
                          key={kind}
                          type="button"
                          aria-pressed={selected}
                          disabled={form.formState.isSubmitting}
                          onClick={() => handleSelectKind(kind)}
                          className={cn(
                            "flex flex-col items-center gap-1 rounded-lg border px-2 py-2 text-xs font-medium transition-colors",
                            selected
                              ? "border-primary bg-primary/8 text-foreground"
                              : "border-border/75 bg-background text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                          )}
                        >
                          <span
                            className={cn(
                              "flex size-6 items-center justify-center rounded-full",
                              meta.avatarClassName,
                            )}
                          >
                            <AgentKindIcon
                              kind={kind}
                              className={
                                kind === "t3" ? "h-[10px] w-[15px]" : "size-3.5"
                              }
                            />
                          </span>
                          <span>{meta.label}</span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      aria-pressed={agentKind === null}
                      disabled={form.formState.isSubmitting}
                      onClick={() => handleSelectKind(null)}
                      className={cn(
                        "flex flex-col items-center gap-1 rounded-lg border px-2 py-2 text-xs font-medium transition-colors",
                        agentKind === null
                          ? "border-primary bg-primary/8 text-foreground"
                          : "border-border/75 bg-background text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                      )}
                    >
                      <span className="flex size-6 items-center justify-center rounded-full border border-violet-500/30 bg-violet-500/15 text-violet-700 dark:text-violet-300">
                        <Bot className="size-3.5" aria-hidden="true" />
                      </span>
                      <span>{t("team:createAgentModal.kindCustom")}</span>
                    </button>
                  </div>
                </div>
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-[13px] sm:text-[13px]">
                        {t("team:createAgentModal.nameLabel")}
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder={t(
                            "team:createAgentModal.namePlaceholder",
                          )}
                          maxLength={100}
                          autoFocus
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {canIssueKey ? (
                  <div className="space-y-2 rounded-lg border border-border/75 bg-secondary/35 px-3 py-2">
                    <div className="flex items-center justify-between gap-4">
                      <div className="space-y-0.5">
                        <Label
                          htmlFor="create-agent-generate-api-key"
                          className="text-[13px] font-medium sm:text-[13px]"
                        >
                          {t("team:createAgentModal.generateApiKeyLabel")}
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          {t("team:createAgentModal.generateApiKeyDescription")}
                        </p>
                      </div>
                      <Switch
                        id="create-agent-generate-api-key"
                        checked={generateApiKey}
                        onCheckedChange={setGenerateApiKey}
                        disabled={form.formState.isSubmitting}
                      />
                    </div>
                    {generateApiKey ? (
                      <div className="space-y-1 pt-1">
                        <Label
                          htmlFor="create-agent-key-machine"
                          className="text-xs text-muted-foreground"
                        >
                          {t("team:agentApiKeys.machineLabel")}
                        </Label>
                        <Input
                          id="create-agent-key-machine"
                          value={initialMachineName}
                          onChange={(event) =>
                            setInitialMachineName(event.target.value)
                          }
                          placeholder={t(
                            "team:agentApiKeys.machinePlaceholder",
                          )}
                          maxLength={MAX_EXECUTION_MACHINE_LENGTH}
                          disabled={form.formState.isSubmitting}
                        />
                      </div>
                    ) : null}
                  </div>
                ) : null}
                <ProjectAccessFields
                  allowAll={!managerLimited}
                  value={projectAccess}
                  onChange={(next) => {
                    setProjectAccess(next);
                    setShowProjectAccessError(false);
                  }}
                  projects={projects}
                  isLoadingProjects={isLoadingProjects}
                  disabled={form.formState.isSubmitting || isMyAccessPending}
                  error={
                    showProjectAccessError
                      ? t("team:projectAccess.selectAtLeastOne")
                      : undefined
                  }
                />
              </DialogPanel>

              <DialogFooter className="border-t border-border/60 px-5 py-3 sm:py-3">
                <DialogClose
                  render={
                    <Button
                      variant="ghost"
                      size="sm"
                      type="button"
                      className="h-7 rounded-full px-3 text-xs text-muted-foreground hover:text-foreground"
                    />
                  }
                >
                  {t("common:actions.cancel")}
                </DialogClose>
                <Button
                  type="submit"
                  size="sm"
                  disabled={
                    !workspaceId ||
                    !canCreate ||
                    isMyAccessPending ||
                    form.formState.isSubmitting
                  }
                  className="h-7 rounded-full px-3 text-xs font-medium"
                >
                  {t("team:createAgentModal.submit")}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        )}
      </DialogPopup>
    </Dialog>
  );
}

export default CreateAgentModal;
