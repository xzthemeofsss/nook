import { describe, expect, it } from "vite-plus/test";
import {
  selectWorkspaceAgentAssignee,
  shouldSyncT3TaskAssignee,
  type WorkspaceAgentCandidate,
} from "./agent-assignee";

const workspaceMembers: WorkspaceAgentCandidate[] = [
  { id: "user-owner", name: "Owner", role: "owner" },
  { id: "user-member", name: "zepplin", role: "member" },
  { id: "agent-zepplin", name: "zepplin", role: "agent" },
  { id: "agent-odo", name: "Odo", role: "member,agent" },
];

describe("selectWorkspaceAgentAssignee", () => {
  it("matches by nookAgentId first and ignores non-agent members", () => {
    expect(
      selectWorkspaceAgentAssignee({
        candidates: workspaceMembers,
        nookAgentId: "agent-odo",
        nookAgentName: "zepplin",
        actorUserId: "agent-zepplin",
      }),
    ).toEqual({ id: "agent-odo", name: "Odo" });

    expect(
      selectWorkspaceAgentAssignee({
        candidates: workspaceMembers,
        nookAgentId: "user-owner",
      }),
    ).toBeNull();
  });

  it("matches uniquely by case-insensitive trimmed nookAgentName among agents only", () => {
    expect(
      selectWorkspaceAgentAssignee({
        candidates: workspaceMembers,
        nookAgentName: "  ZEPPLIN  ",
      }),
    ).toEqual({ id: "agent-zepplin", name: "zepplin" });

    expect(
      selectWorkspaceAgentAssignee({
        candidates: [
          ...workspaceMembers,
          { id: "agent-zepplin-2", name: "Zepplin", role: "agent" },
        ],
        nookAgentName: "zepplin",
        actorUserId: "agent-odo",
      }),
    ).toBeNull();
  });

  it("falls back to actorUserId only when the actor is a workspace agent", () => {
    expect(
      selectWorkspaceAgentAssignee({
        candidates: workspaceMembers,
        actorUserId: "agent-zepplin",
      }),
    ).toEqual({ id: "agent-zepplin", name: "zepplin" });

    expect(
      selectWorkspaceAgentAssignee({
        candidates: workspaceMembers,
        nookAgentName: "unknown-agent",
        actorUserId: "agent-odo",
      }),
    ).toEqual({ id: "agent-odo", name: "Odo" });

    expect(
      selectWorkspaceAgentAssignee({
        candidates: workspaceMembers,
        nookAgentName: "unknown-agent",
        actorUserId: "user-owner",
      }),
    ).toBeNull();
  });
});

describe("shouldSyncT3TaskAssignee", () => {
  const zepplin = { id: "agent-zepplin", name: "zepplin" };

  it("syncs on a new non-cancelled link even when no project integration exists", () => {
    expect(
      shouldSyncT3TaskAssignee({
        integrationActive: null,
        isNewLink: true,
        t3Status: "running",
        resolvedAgent: zepplin,
      }),
    ).toBe(true);

    expect(
      shouldSyncT3TaskAssignee({
        integrationActive: true,
        isNewLink: true,
        t3Status: "cancelled",
        resolvedAgent: zepplin,
      }),
    ).toBe(false);

    expect(
      shouldSyncT3TaskAssignee({
        integrationActive: true,
        isNewLink: true,
        t3Status: "rolled_back",
        resolvedAgent: zepplin,
      }),
    ).toBe(false);
  });

  it("respects explicit syncTaskAssignee overrides and inactive integrations", () => {
    expect(
      shouldSyncT3TaskAssignee({
        syncTaskAssignee: false,
        integrationActive: true,
        isNewLink: true,
        t3Status: "running",
        resolvedAgent: zepplin,
      }),
    ).toBe(false);

    expect(
      shouldSyncT3TaskAssignee({
        syncTaskAssignee: true,
        integrationActive: false,
        isNewLink: false,
        t3Status: "settled",
        settled: true,
        previousStatus: "settled",
        previousAgentId: zepplin.id,
        resolvedAgent: zepplin,
      }),
    ).toBe(true);

    expect(
      shouldSyncT3TaskAssignee({
        syncTaskAssignee: true,
        integrationActive: true,
        isNewLink: true,
        t3Status: "running",
        resolvedAgent: null,
      }),
    ).toBe(false);

    expect(
      shouldSyncT3TaskAssignee({
        integrationActive: false,
        isNewLink: true,
        t3Status: "running",
        resolvedAgent: zepplin,
      }),
    ).toBe(false);
  });

  it("avoids overwriting manual reassignments on idempotent running or settling updates", () => {
    expect(
      shouldSyncT3TaskAssignee({
        integrationActive: true,
        isNewLink: false,
        t3Status: "running",
        previousStatus: "running",
        previousAgentId: zepplin.id,
        previousAgentName: zepplin.name,
        resolvedAgent: zepplin,
      }),
    ).toBe(false);

    expect(
      shouldSyncT3TaskAssignee({
        integrationActive: true,
        isNewLink: false,
        t3Status: "completed",
        settled: true,
        previousStatus: "running",
        previousAgentId: null,
        previousAgentName: "Zepplin",
        resolvedAgent: zepplin,
      }),
    ).toBe(false);
  });

  it("syncs when the agent changes, enters an active run, or reopens from settled", () => {
    expect(
      shouldSyncT3TaskAssignee({
        integrationActive: true,
        isNewLink: false,
        t3Status: "running",
        previousStatus: "running",
        previousAgentId: "agent-zepplin",
        previousAgentName: "zepplin",
        resolvedAgent: { id: "agent-odo", name: "Odo" },
      }),
    ).toBe(true);

    expect(
      shouldSyncT3TaskAssignee({
        integrationActive: true,
        isNewLink: false,
        t3Status: "completed",
        previousStatus: "completed",
        previousAgentId: null,
        previousAgentName: null,
        resolvedAgent: zepplin,
      }),
    ).toBe(true);

    expect(
      shouldSyncT3TaskAssignee({
        integrationActive: true,
        isNewLink: false,
        t3Status: "running",
        previousStatus: "waiting",
        previousAgentId: zepplin.id,
        resolvedAgent: zepplin,
      }),
    ).toBe(true);

    expect(
      shouldSyncT3TaskAssignee({
        integrationActive: true,
        isNewLink: false,
        t3Status: "completed",
        settled: false,
        previousStatus: "settled",
        previousAgentId: zepplin.id,
        resolvedAgent: zepplin,
      }),
    ).toBe(true);
  });
});
