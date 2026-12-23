import { isAgentRole } from "@kaneo/permissions";
import type { OptionMenuItem } from "@/components/common/option-menu/option-menu-item";
import { UnassignedAvatar } from "@/components/common/unassigned-avatar";
import { AssigneeAvatar } from "@/components/task/properties/assignee-avatar";
import { AgentBadge } from "@/components/team/agent-badge";

type AssignableMember = {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
  role?: string | null;
};

export function assigneeMenuOptions(
  members: AssignableMember[],
  current: string | null | undefined,
  unassignedLabel: string,
): OptionMenuItem[] {
  return [
    {
      value: "",
      label: unassignedLabel,
      icon: <UnassignedAvatar className="size-4 text-[8px]" />,
      selected: current !== undefined && !current,
    },
    ...members.map((member) => {
      const memberIsAgent = isAgentRole(member.role);
      return {
        value: member.id,
        label: member.name || member.email || "",
        icon: (
          <AssigneeAvatar
            name={member.name}
            image={member.image}
            assigned
            isAgent={memberIsAgent}
            className="size-4"
          />
        ),
        badge: memberIsAgent ? <AgentBadge size="xs" /> : undefined,
        selected: member.id === current,
      };
    }),
  ];
}
