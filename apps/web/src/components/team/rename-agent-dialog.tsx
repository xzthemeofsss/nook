import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { AGENT_KINDS, type AgentKind } from "@kaneo/permissions";
import { Bot } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod/v4";
import { AgentKindIcon } from "@/components/icons/agent-kind-icon";
import useUpdateWorkspaceAgent from "@/hooks/mutations/workspace/use-update-workspace-agent";
import { AGENT_KIND_META } from "@/lib/agent-kind";
import { cn } from "@/lib/cn";
import { toast } from "@/lib/toast";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogClose,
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

type Props = {
  workspaceId: string;
  agent: {
    userId: string;
    name: string;
    agentKind?: AgentKind | null;
  } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const renameAgentSchema = z.object({
  name: z.string().trim().min(1).max(100),
});

type RenameAgentFormValues = z.infer<typeof renameAgentSchema>;

function RenameAgentDialog({ workspaceId, agent, open, onOpenChange }: Props) {
  const { t } = useTranslation();
  const { mutateAsync: updateAgent, isPending } = useUpdateWorkspaceAgent();
  const [agentKind, setAgentKind] = useState<AgentKind | null>(
    agent?.agentKind ?? null,
  );

  const form = useForm<RenameAgentFormValues>({
    resolver: standardSchemaResolver(renameAgentSchema),
    defaultValues: {
      name: agent?.name ?? "",
    },
  });

  useEffect(() => {
    if (open && agent) {
      form.reset({ name: agent.name });
      setAgentKind(agent.agentKind ?? null);
    }
  }, [open, agent, form]);

  const onSubmit = async ({ name }: RenameAgentFormValues) => {
    if (!agent) return;
    const prevKind = agent.agentKind ?? null;
    if (name === agent.name && agentKind === prevKind) {
      onOpenChange(false);
      return;
    }

    try {
      await updateAgent({
        workspaceId,
        userId: agent.userId,
        name,
        agentKind,
      });
      toast.success(t("team:renameAgentModal.success"), { icon: Bot });
      onOpenChange(false);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("team:renameAgentModal.error"),
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="w-full max-w-md">
        <DialogHeader>
          <DialogTitle>{t("team:renameAgentModal.title")}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="contents">
            <DialogPanel className="space-y-3.5">
              <div className="space-y-1.5">
                <Label>{t("team:createAgentModal.kindLabel")}</Label>
                <div className="grid grid-cols-5 gap-1.5">
                  {AGENT_KINDS.map((kind) => {
                    const meta = AGENT_KIND_META[kind];
                    const selected = agentKind === kind;
                    return (
                      <button
                        key={kind}
                        type="button"
                        aria-pressed={selected}
                        disabled={isPending}
                        onClick={() => setAgentKind(kind)}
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
                    disabled={isPending}
                    onClick={() => setAgentKind(null)}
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
                  <FormItem>
                    <FormLabel>
                      {t("team:createAgentModal.nameLabel")}
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder={t("team:createAgentModal.namePlaceholder")}
                        maxLength={100}
                        autoFocus
                        disabled={isPending}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </DialogPanel>

            <DialogFooter>
              <DialogClose
                render={
                  <Button
                    variant="outline"
                    size="sm"
                    type="button"
                    disabled={isPending}
                  />
                }
              >
                {t("common:actions.cancel")}
              </DialogClose>
              <Button type="submit" size="sm" disabled={isPending}>
                {t("team:renameAgentModal.submit")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogPopup>
    </Dialog>
  );
}

export default RenameAgentDialog;
