import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { Bot } from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod/v4";
import useUpdateWorkspaceAgent from "@/hooks/mutations/workspace/use-update-workspace-agent";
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

type Props = {
  workspaceId: string;
  agent: { userId: string; name: string } | null;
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

  const form = useForm<RenameAgentFormValues>({
    resolver: standardSchemaResolver(renameAgentSchema),
    defaultValues: {
      name: agent?.name ?? "",
    },
  });

  useEffect(() => {
    if (open && agent) {
      form.reset({ name: agent.name });
    }
  }, [open, agent, form]);

  const onSubmit = async ({ name }: RenameAgentFormValues) => {
    if (!agent) return;
    if (name === agent.name) {
      onOpenChange(false);
      return;
    }

    try {
      await updateAgent({
        workspaceId,
        userId: agent.userId,
        name,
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
            <DialogPanel>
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
