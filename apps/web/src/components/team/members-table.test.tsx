import {
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import type {
  WorkspaceUser,
  WorkspaceUserInvitation,
} from "@/types/workspace-user";
import MembersTable from "./members-table";

const copyToClipboard = vi.fn();
const success = vi.fn();
const error = vi.fn();

vi.mock("@/lib/copy-to-clipboard", () => ({
  copyToClipboard: (text: string) => copyToClipboard(text),
}));

vi.mock("@/lib/toast", () => ({
  toast: {
    success: (msg: string) => success(msg),
    error: (msg: string) => error(msg),
  },
}));

vi.mock("react-i18next", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-i18next")>()),
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@/lib/format", () => ({
  formatDateMedium: () => "Sep 1, 2026",
}));

vi.mock("@/hooks/mutations/workspace-user/use-cancel-invitation", () => ({
  default: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock("@/hooks/mutations/workspace-user/use-delete-workspace-user", () => ({
  default: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock(
  "@/hooks/mutations/workspace-user/use-update-workspace-user-role",
  () => ({
    default: () => ({ mutateAsync: vi.fn() }),
  }),
);

vi.mock("@/hooks/queries/workspace/use-workspace-roles", () => ({
  default: () => ({ data: [] }),
}));

vi.mock("@/hooks/mutations/workspace/use-update-workspace-agent", () => ({
  default: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock("@/hooks/queries/workspace/use-workspace-agent-api-keys", () => ({
  default: () => ({
    data: { apiKeys: [] },
    isLoading: false,
    isError: false,
    error: null,
  }),
}));

vi.mock(
  "@/hooks/mutations/workspace/use-create-workspace-agent-api-key",
  () => ({
    default: () => ({ mutateAsync: vi.fn(), isPending: false }),
  }),
);

vi.mock(
  "@/hooks/mutations/workspace/use-revoke-workspace-agent-api-key",
  () => ({
    default: () => ({ mutateAsync: vi.fn(), isPending: false }),
  }),
);

const updateProjectAccess = vi.fn();

vi.mock(
  "@/hooks/mutations/workspace-user/use-update-member-project-access",
  () => ({
    default: () => ({ mutateAsync: updateProjectAccess, isPending: false }),
  }),
);

vi.mock(
  "@/hooks/queries/workspace-users/use-get-workspace-project-access",
  () => ({
    default: () => ({
      data: [
        {
          userId: "restricted-user",
          projectAccess: "selected",
          projectIds: ["project-a"],
        },
      ],
    }),
  }),
);

const myProjectAccess = vi.fn(() => ({
  projectAccess: "all",
  projectIds: [] as string[],
}));

vi.mock("@/hooks/queries/workspace-users/use-get-my-project-access", () => ({
  default: () => ({ data: myProjectAccess() }),
}));

vi.mock("@/hooks/queries/project/use-get-projects", () => ({
  default: () => ({
    data: [
      { id: "project-a", name: "Alpha" },
      { id: "project-b", name: "Beta" },
    ],
    isLoading: false,
  }),
}));

const canInviteUsers = vi.fn(() => true);
const canRemoveMembers = vi.fn(() => true);

vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({
    canManageTeam: () => true,
    canUpdateMembers: () => true,
    canRemoveMembers: () => canRemoveMembers(),
    canInviteUsers: () => canInviteUsers(),
  }),
}));

vi.mock("../providers/auth-provider/hooks/use-auth", () => ({
  useAuth: () => ({ user: { id: "current-user" } }),
}));

beforeEach(() => {
  canInviteUsers.mockReturnValue(true);
  canRemoveMembers.mockReturnValue(true);
  Object.defineProperty(Element.prototype, "getAnimations", {
    configurable: true,
    value: () => [],
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const pendingInvitation = {
  id: "invite-1",
  email: "invitee@example.com",
  role: "member",
  status: "pending",
  expiresAt: "2026-09-01T00:00:00.000Z",
} as unknown as WorkspaceUserInvitation;

describe("MembersTable pending invitation row menu", () => {
  it("copies the invitation link for that invitation when 'Copy link' is clicked", async () => {
    copyToClipboard.mockResolvedValue(true);

    render(
      <MembersTable
        workspaceId="workspace-1"
        invitations={[pendingInvitation]}
        users={[] as WorkspaceUser[]}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "team:membersTable.ariaInvitationActions",
      }),
    );

    fireEvent.click(
      await screen.findByRole("menuitem", {
        name: "team:invitations.copyLink",
      }),
    );

    expect(copyToClipboard).toHaveBeenCalledWith(
      `${window.location.origin}/invitation/accept/invite-1`,
    );
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith("team:invitations.linkCopied"),
    );
  });

  it("still opens the cancel confirmation dialog instead of cancelling directly", async () => {
    render(
      <MembersTable
        workspaceId="workspace-1"
        invitations={[pendingInvitation]}
        users={[] as WorkspaceUser[]}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "team:membersTable.ariaInvitationActions",
      }),
    );

    fireEvent.click(
      await screen.findByRole("menuitem", {
        name: "team:membersTable.cancelInvitation",
      }),
    );

    expect(
      await screen.findByText("team:membersTable.cancelDialogTitle"),
    ).toBeVisible();
    expect(copyToClipboard).not.toHaveBeenCalled();
  });

  it("hides the row menu entirely when the user lacks canInvite", () => {
    canInviteUsers.mockReturnValue(false);

    render(
      <MembersTable
        workspaceId="workspace-1"
        invitations={[pendingInvitation]}
        users={[] as WorkspaceUser[]}
      />,
    );

    expect(
      screen.queryByRole("button", {
        name: "team:membersTable.ariaInvitationActions",
      }),
    ).toBeNull();
  });

  it("opens the same invitation actions on right-click and suppresses them without canInvite", async () => {
    copyToClipboard.mockResolvedValue(true);

    const { rerender } = render(
      <MembersTable
        workspaceId="workspace-1"
        invitations={[pendingInvitation]}
        users={[] as WorkspaceUser[]}
      />,
    );

    const invitationRow = screen.getByText("invitee@example.com");
    const openEvent = createEvent.contextMenu(invitationRow);
    fireEvent(invitationRow, openEvent);

    expect(openEvent.defaultPrevented).toBe(true);
    fireEvent.click(
      await screen.findByRole("menuitem", {
        name: "team:invitations.copyLink",
      }),
    );

    expect(copyToClipboard).toHaveBeenCalledWith(
      `${window.location.origin}/invitation/accept/invite-1`,
    );

    canInviteUsers.mockReturnValue(false);
    rerender(
      <MembersTable
        workspaceId="workspace-1"
        invitations={[pendingInvitation]}
        users={[] as WorkspaceUser[]}
      />,
    );

    const disabledEvent = createEvent.contextMenu(
      screen.getByText("invitee@example.com"),
    );
    fireEvent(screen.getByText("invitee@example.com"), disabledEvent);

    expect(disabledEvent.defaultPrevented).toBe(false);
    expect(
      screen.queryByRole("menuitem", {
        name: "team:invitations.copyLink",
      }),
    ).toBeNull();
  });
});

it("filters people and pending invitations and restores them when cleared", () => {
  render(
    <MembersTable
      users={[makeMember("person", "member", "Luna")]}
      invitations={[pendingInvitation]}
      workspaceId="workspace-1"
    />,
  );
  const field = screen.getByRole("searchbox");
  fireEvent.change(field, { target: { value: " LUNA " } });
  expect(screen.getByText("Luna")).toBeVisible();
  expect(screen.queryByText(pendingInvitation.email)).toBeNull();
  fireEvent.change(field, { target: { value: "invitee@" } });
  expect(screen.queryByText("Luna")).toBeNull();
  expect(screen.getByText(pendingInvitation.email)).toBeVisible();
  fireEvent.change(field, { target: { value: "absent" } });
  expect(screen.getByText("workspace:search.noResultsTitle")).toBeVisible();
  fireEvent.change(field, { target: { value: "" } });
  expect(screen.getByText("Luna")).toBeVisible();
  expect(screen.getByText(pendingInvitation.email)).toBeVisible();
});

function makeMember(userId: string, role: string, name: string) {
  return {
    id: `member-${userId}`,
    userId,
    role,
    createdAt: "2026-09-01T00:00:00.000Z",
    user: { id: userId, name, email: `${userId}@example.com`, image: null },
  } as unknown as WorkspaceUser;
}

describe("MembersTable project access", () => {
  const members = [
    makeMember("owner-user", "owner", "Olive Owner"),
    makeMember("current-user", "admin", "Casey Current"),
    makeMember("restricted-user", "member", "Riley Restricted"),
    makeMember("open-user", "member", "Avery All"),
  ];

  it("lets managers edit other members' access but not owners or themselves", () => {
    render(
      <MembersTable
        workspaceId="workspace-1"
        invitations={[]}
        users={members}
      />,
    );

    const editButtons = screen.getAllByRole("button", {
      name: "team:projectAccess.editAria",
    });
    expect(editButtons).toHaveLength(2);
    expect(
      screen.getAllByText("team:projectAccess.projectCount").length,
    ).toBeGreaterThan(0);
  });

  it("lets a limited manager edit only limited members", () => {
    myProjectAccess.mockReturnValue({
      projectAccess: "selected",
      projectIds: ["project-a"],
    });

    render(
      <MembersTable
        workspaceId="workspace-1"
        invitations={[]}
        users={members}
      />,
    );

    expect(
      screen.getAllByRole("button", { name: "team:projectAccess.editAria" }),
    ).toHaveLength(1);
    myProjectAccess.mockReturnValue({ projectAccess: "all", projectIds: [] });
  });

  it("saves selected projects for a member from the dialog", async () => {
    updateProjectAccess.mockResolvedValue({});

    render(
      <MembersTable
        workspaceId="workspace-1"
        invitations={[]}
        users={[members[2]]}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "team:projectAccess.editAria" }),
    );

    expect(
      await screen.findByText("team:projectAccess.dialogTitle"),
    ).toBeVisible();
    expect(screen.getByRole("checkbox", { name: "Alpha" })).toBeChecked();

    fireEvent.click(screen.getByRole("checkbox", { name: "Beta" }));
    fireEvent.click(
      screen.getByRole("button", { name: "team:projectAccess.save" }),
    );

    await waitFor(() =>
      expect(updateProjectAccess).toHaveBeenCalledWith({
        workspaceId: "workspace-1",
        userId: "restricted-user",
        projectAccess: "selected",
        projectIds: ["project-a", "project-b"],
      }),
    );
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith("team:projectAccess.updateSuccess"),
    );
  });

  it("asks for a project instead of saving an empty selection", async () => {
    render(
      <MembersTable
        workspaceId="workspace-1"
        invitations={[]}
        users={[members[2]]}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "team:projectAccess.editAria" }),
    );
    fireEvent.click(await screen.findByRole("checkbox", { name: "Alpha" }));
    fireEvent.click(
      screen.getByRole("button", { name: "team:projectAccess.save" }),
    );

    expect(
      await screen.findByText("team:projectAccess.selectAtLeastOne"),
    ).toBeVisible();
    expect(updateProjectAccess).not.toHaveBeenCalled();
  });

  it("opens remove action on right-click for removable members, but not for self or without permission", async () => {
    render(
      <MembersTable
        workspaceId="workspace-1"
        invitations={[]}
        users={members}
      />,
    );

    const selfRow = screen.getByText("Casey Current");
    const selfEvent = createEvent.contextMenu(selfRow);
    fireEvent(selfRow, selfEvent);
    expect(selfEvent.defaultPrevented).toBe(false);
    expect(
      screen.queryByRole("menuitem", {
        name: "team:membersTable.removeMember",
      }),
    ).toBeNull();

    const otherRow = screen.getByText("Riley Restricted");
    const otherEvent = createEvent.contextMenu(otherRow);
    fireEvent(otherRow, otherEvent);
    expect(otherEvent.defaultPrevented).toBe(true);

    fireEvent.click(
      await screen.findByRole("menuitem", {
        name: "team:membersTable.removeMember",
      }),
    );
    expect(
      await screen.findByText("team:membersTable.removeDialogTitle"),
    ).toBeVisible();

    cleanup();

    canRemoveMembers.mockReturnValue(false);
    render(
      <MembersTable
        workspaceId="workspace-1"
        invitations={[]}
        users={[members[2]]}
      />,
    );

    const noPermRow = screen.getByText("Riley Restricted");
    const noPermEvent = createEvent.contextMenu(noPermRow);
    fireEvent(noPermRow, noPermEvent);
    expect(noPermEvent.defaultPrevented).toBe(false);
    expect(
      screen.queryByRole("menuitem", {
        name: "team:membersTable.removeMember",
      }),
    ).toBeNull();
  });
});

describe("MembersTable agent members", () => {
  it("renders the agent badge, hides synthetic email, and exposes agent actions", async () => {
    const agentMember = {
      id: "member-agent",
      userId: "agent-1",
      role: "agent",
      createdAt: "2026-09-01T00:00:00.000Z",
      user: {
        id: "agent-1",
        name: "T3 Code Agent",
        email: "agent-agent-1@agent.kaneo.invalid",
        image: null,
      },
    } as unknown as WorkspaceUser;

    render(
      <MembersTable
        workspaceId="workspace-1"
        invitations={[]}
        users={[agentMember]}
      />,
    );

    expect(screen.getByText("T3 Code Agent")).toBeVisible();
    expect(screen.getAllByText("team:roles.agent").length).toBeGreaterThan(0);
    expect(screen.getByText("team:members.agentSubtitle")).toBeVisible();
    expect(screen.queryByText("agent-agent-1@agent.kaneo.invalid")).toBeNull();

    fireEvent.click(
      screen.getByRole("button", {
        name: "team:membersTable.ariaRemoveMember",
      }),
    );
    expect(
      await screen.findByRole("menuitem", {
        name: "team:membersTable.renameAgent",
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("menuitem", {
        name: "team:membersTable.manageAgentApiKeys",
      }),
    ).toBeVisible();
  });
});
