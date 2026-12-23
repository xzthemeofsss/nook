import { DEFAULT_ROLE_NAMES } from "@kaneo/permissions";
import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { useQueryClient } from "@tanstack/react-query";
import { SendIcon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod/v4";
import useInviteWorkspaceUser from "@/hooks/mutations/workspace-user/use-invite-workspace-user";
import useGetProjects from "@/hooks/queries/project/use-get-projects";
import useWorkspaceRoles from "@/hooks/queries/workspace/use-workspace-roles";
import useGetMyProjectAccess from "@/hooks/queries/workspace-users/use-get-my-project-access";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import InvitationLinkField from "./invitation-link-field";
import {
  ALL_PROJECTS_ACCESS,
  type ProjectAccessValue,
  SELECTED_PROJECTS_ACCESS,
} from "./project-access/project-access-value";
import { isProjectAccessComplete } from "./project-access/is-project-access-complete";
import { toProjectAccessRequest } from "./project-access/to-project-access-request";
import ProjectAccessFields from "./project-access-fields";

type Props = {
  open: boolean;
  onClose: () => void;
};

const RESERVED_ROLE_NAMES = new Set<string>([...DEFAULT_ROLE_NAMES, "owner"]);

function capitalize(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

const teamMemberSchema = z.object({
  email: z.string(),
  role: z.string().min(1),
});

type TeamMemberFormValues = z.infer<typeof teamMemberSchema>;

function InviteTeamMemberModal({ open, onClose }: Props) {
  const { t } = useTranslation();
  const { mutateAsync } = useInviteWorkspaceUser();
  const queryClient = useQueryClient();
  const { data: workspace } = useActiveWorkspace();
  const workspaceId = workspace?.id;
  const { canInviteUsers } = useWorkspacePermission();
  const canInvite = canInviteUsers();
  const [createdInvitation, setCreatedInvitation] = useState<{
    id: string;
    email: string;
  } | null>(null);
  const myAccess = useGetMyProjectAccess(workspaceId ?? "", open);
  const isMyAccessPending = myAccess.isPending;
  const inviterLimited =
    myAccess.isError || myAccess.data?.projectAccess === "selected";
  const [chosenAccess, setProjectAccess] = useState<ProjectAccessValue | null>(
    null,
  );
  const projectAccess =
    chosenAccess ??
    (inviterLimited ? SELECTED_PROJECTS_ACCESS : ALL_PROJECTS_ACCESS);
  const [showProjectAccessError, setShowProjectAccessError] = useState(false);
  const { data: projects, isLoading: isLoadingProjects } = useGetProjects({
    workspaceId: workspaceId ?? "",
    includeArchived: true,
    enabled: open,
  });
  const { data: allWorkspaceRoles = [] } = useWorkspaceRoles(
    open ? workspaceId : undefined,
  );
  const customRoles = allWorkspaceRoles.filter(
    (role) => !RESERVED_ROLE_NAMES.has(role.role),
  );

  const form = useForm<TeamMemberFormValues>({
    resolver: standardSchemaResolver(teamMemberSchema),
    defaultValues: {
      email: "",
      role: "member",
    },
  });

  const onSubmit = async ({ email, role }: TeamMemberFormValues) => {
    if (!workspaceId) {
      toast.error(t("team:inviteModal.error"));
      return;
    }
    if (!canInvite) {
      // Defense-in-depth: parent gates the trigger, but if the modal is
      // somehow open without permission we refuse rather than firing a
      // mutation the server will reject.
      toast.error(t("team:inviteModal.error"));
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
      const invitation = await mutateAsync({
        email,
        workspaceId,
        role,
        ...access,
      });
      await queryClient.refetchQueries({
        queryKey: ["workspace-users", workspaceId],
      });

      toast.success(t("team:inviteModal.success"), { icon: SendIcon });

      // The link is the only delivery channel when SMTP is unconfigured, so the
      // modal stays open on it instead of closing. If the API ever stops
      // returning an id, fall back to the previous close-on-success behaviour.
      if (invitation?.id) {
        setCreatedInvitation({ id: invitation.id, email });
        form.reset();
        setProjectAccess(null);
        return;
      }

      closeModal();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("team:inviteModal.error"),
      );
    }
  };

  const closeModal = () => {
    if (workspaceId) {
      void queryClient.invalidateQueries({
        queryKey: ["workspace-users", workspaceId],
      });
    }
    onClose();
  };

  const resetAfterClose = (isOpen: boolean) => {
    if (isOpen) return;
    setCreatedInvitation(null);
    form.reset();
    setProjectAccess(null);
    setShowProjectAccessError(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) closeModal();
      }}
      onOpenChangeComplete={resetAfterClose}
    >
      <DialogPopup className="w-full max-w-md">
        <DialogHeader className="gap-1 px-5 pt-4 pb-2 in-[[data-slot=dialog-popup]:has([data-slot=dialog-panel])]:pb-2">
          <DialogTitle className="text-[15px] leading-5 font-medium">
            {createdInvitation
              ? t("team:inviteModal.createdTitle")
              : t("team:inviteModal.title")}
          </DialogTitle>
        </DialogHeader>

        {createdInvitation ? (
          <>
            <DialogPanel className="space-y-3 px-5 py-3 in-[[data-slot=dialog-popup]:has([data-slot=dialog-header])]:pt-3">
              <p className="text-[13px] leading-relaxed text-muted-foreground">
                {t("team:inviteModal.shareLinkDescription", {
                  email: createdInvitation.email,
                })}
              </p>
              <InvitationLinkField invitationId={createdInvitation.id} />
            </DialogPanel>
            <DialogFooter className="border-t border-border/60 px-5 py-3 sm:py-3">
              <Button
                size="sm"
                onClick={closeModal}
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
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-[13px] sm:text-[13px]">
                        {t("team:inviteModal.emailLabel")}
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder={t("team:inviteModal.emailPlaceholder")}
                          autoFocus
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <FormLabel className="text-[13px] sm:text-[13px]">
                        {t("team:inviteModal.roleLabel", {
                          defaultValue: "Role",
                        })}
                      </FormLabel>
                      <FormControl>
                        <Select
                          value={field.value}
                          onValueChange={(value) => {
                            if (typeof value === "string" && value) {
                              field.onChange(value);
                            }
                          }}
                          disabled={form.formState.isSubmitting}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue>
                              {t(`team:roles.${field.value}`, {
                                defaultValue: capitalize(field.value),
                              })}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {DEFAULT_ROLE_NAMES.map((roleName) => (
                              <SelectItem key={roleName} value={roleName}>
                                {t(`team:roles.${roleName}`, {
                                  defaultValue: capitalize(roleName),
                                })}
                              </SelectItem>
                            ))}
                            {customRoles.map((customRole) => (
                              <SelectItem
                                key={customRole.id}
                                value={customRole.role}
                              >
                                {capitalize(customRole.role)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <ProjectAccessFields
                  allowAll={!inviterLimited}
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
                  disabled={!workspaceId || !canInvite || isMyAccessPending}
                  className="h-7 rounded-full px-3 text-xs font-medium"
                >
                  {t("team:inviteModal.sendInvitation")}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        )}
      </DialogPopup>
    </Dialog>
  );
}

export default InviteTeamMemberModal;
