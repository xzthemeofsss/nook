import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { createApp } from "../../apps/api/src/index";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

let taskCounter = 0;

async function seedTask({
  userId,
  projectId,
  title,
  status = "to-do",
  columnId = null,
  description = null,
  priority = "medium",
}: {
  userId: string;
  projectId: string;
  title: string;
  status?: string;
  columnId?: string | null;
  description?: string | null;
  priority?: string;
}) {
  taskCounter += 1;
  const [task] = await db
    .insert(schema.taskTable)
    .values({
      projectId,
      userId,
      title,
      description,
      status,
      columnId,
      priority,
      number: taskCounter,
      position: taskCounter,
    })
    .returning();
  return task;
}

async function linkSubtask(parentId: string, childId: string) {
  const [relation] = await db
    .insert(schema.taskRelationTable)
    .values({
      sourceTaskId: parentId,
      targetTaskId: childId,
      relationType: "subtask",
    })
    .returning();
  return relation;
}

describe("API integration: task/subtask conversions (NOK-7)", () => {
  beforeEach(async () => {
    await resetTestDatabase();
    taskCounter = 0;
  });

  describe("POST /api/task/promote/:id", () => {
    it("promotes a subtask to a standalone task while preserving all data and child subtasks", async () => {
      const member = await createWorkspaceMember({ role: "owner" });
      mockAuthenticatedSession(member.user);
      const { project } = await createProjectFixture({
        workspaceId: member.workspace.id,
      });

      const parent = await seedTask({
        userId: member.user.id,
        projectId: project.id,
        title: "Parent task",
      });
      const subtask = await seedTask({
        userId: member.user.id,
        projectId: project.id,
        title: "Subtask to promote",
        description: "Keep this description",
        priority: "high",
      });
      const grandchild = await seedTask({
        userId: member.user.id,
        projectId: project.id,
        title: "Nested child",
      });

      const parentRel = await linkSubtask(parent.id, subtask.id);
      const childRel = await linkSubtask(subtask.id, grandchild.id);

      await db.insert(schema.labelTable).values({
        name: "backend",
        color: "#3b82f6",
        taskId: subtask.id,
        workspaceId: member.workspace.id,
      });

      const { app } = createApp();
      const response = await app.request(`/api/task/promote/${subtask.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      expect(response.status).toBe(200);
      const body = (await response.json()) as {
        task: {
          id: string;
          title: string;
          description: string;
          priority: string;
        };
        removedRelationIds: string[];
        parentTaskIds: string[];
      };

      expect(body.task.id).toBe(subtask.id);
      expect(body.task.title).toBe("Subtask to promote");
      expect(body.task.description).toBe("Keep this description");
      expect(body.task.priority).toBe("high");
      expect(body.removedRelationIds).toEqual([parentRel.id]);
      expect(body.parentTaskIds).toEqual([parent.id]);

      const remainingParentRels = await db
        .select()
        .from(schema.taskRelationTable)
        .where(
          and(
            eq(schema.taskRelationTable.targetTaskId, subtask.id),
            eq(schema.taskRelationTable.relationType, "subtask"),
          ),
        );
      expect(remainingParentRels).toHaveLength(0);

      // Child subtasks stay attached to the promoted task.
      const remainingChildRels = await db
        .select()
        .from(schema.taskRelationTable)
        .where(eq(schema.taskRelationTable.id, childRel.id));
      expect(remainingChildRels).toHaveLength(1);

      // Labels and activity are preserved / recorded.
      const labels = await db
        .select()
        .from(schema.labelTable)
        .where(eq(schema.labelTable.taskId, subtask.id));
      expect(labels).toHaveLength(1);

      const activities = await db
        .select()
        .from(schema.activityTable)
        .where(
          and(
            eq(schema.activityTable.taskId, subtask.id),
            eq(schema.activityTable.type, "promoted"),
          ),
        );
      expect(activities).toHaveLength(1);
    });

    it("returns 400 when the task is not a subtask", async () => {
      const member = await createWorkspaceMember({ role: "owner" });
      mockAuthenticatedSession(member.user);
      const { project } = await createProjectFixture({
        workspaceId: member.workspace.id,
      });

      const standalone = await seedTask({
        userId: member.user.id,
        projectId: project.id,
        title: "Already standalone",
      });

      const { app } = createApp();
      const response = await app.request(`/api/task/promote/${standalone.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      expect(response.status).toBe(400);
    });

    it("rejects callers lacking task:update permission", async () => {
      const owner = await createWorkspaceMember({ role: "owner" });
      const viewer = await createWorkspaceMember({
        workspaceId: owner.workspace.id,
        role: "viewer",
      });
      const { project } = await createProjectFixture({
        workspaceId: owner.workspace.id,
      });

      const parent = await seedTask({
        userId: owner.user.id,
        projectId: project.id,
        title: "Parent",
      });
      const child = await seedTask({
        userId: owner.user.id,
        projectId: project.id,
        title: "Child",
      });
      await linkSubtask(parent.id, child.id);

      mockAuthenticatedSession(viewer.user);
      const { app } = createApp();
      const response = await app.request(`/api/task/promote/${child.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      expect(response.status).toBe(403);
    });
  });

  describe("POST /api/task/convert-to-project/:id", () => {
    it("creates a project, migrates direct and nested subtasks, maps statuses, and archives the source task", async () => {
      const member = await createWorkspaceMember({ role: "owner" });
      mockAuthenticatedSession(member.user);
      const { project: sourceProject } = await createProjectFixture({
        workspaceId: member.workspace.id,
        slug: "SRC",
      });

      // Add custom columns to verify status mapping into the new project's default columns.
      const [customOpenCol] = await db
        .insert(schema.columnTable)
        .values({
          projectId: sourceProject.id,
          name: "In Review",
          slug: "in-review",
          position: 10,
          isFinal: false,
        })
        .returning();
      const [customFinalCol] = await db
        .insert(schema.columnTable)
        .values({
          projectId: sourceProject.id,
          name: "Shipped",
          slug: "shipped",
          position: 11,
          isFinal: true,
        })
        .returning();

      const epic = await seedTask({
        userId: member.user.id,
        projectId: sourceProject.id,
        title: "Mobile App v2",
        description: "Full v2 roadmap",
      });
      const subOpen = await seedTask({
        userId: member.user.id,
        projectId: sourceProject.id,
        title: "Design system",
        status: "in-review",
        columnId: customOpenCol.id,
      });
      const subDone = await seedTask({
        userId: member.user.id,
        projectId: sourceProject.id,
        title: "Auth flow",
        status: "shipped",
        columnId: customFinalCol.id,
      });
      const grandchild = await seedTask({
        userId: member.user.id,
        projectId: sourceProject.id,
        title: "Color tokens",
        status: "in-progress",
      });

      await linkSubtask(epic.id, subOpen.id);
      await linkSubtask(epic.id, subDone.id);
      const nestedRel = await linkSubtask(subOpen.id, grandchild.id);

      await db.insert(schema.assetTable).values({
        workspaceId: member.workspace.id,
        projectId: sourceProject.id,
        taskId: subOpen.id,
        objectKey: "assets/sub-open-spec.png",
        filename: "spec.png",
        mimeType: "image/png",
        size: 1024,
        kind: "image",
        surface: "description",
        createdBy: member.user.id,
      });

      const { app } = createApp();
      const response = await app.request(
        `/api/task/convert-to-project/${epic.id}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "Mobile App v2",
            slug: "MOB",
            icon: "Rocket:blue",
            sourceTaskAction: "archive",
          }),
        },
      );

      expect(response.status).toBe(200);
      const body = (await response.json()) as {
        project: {
          id: string;
          name: string;
          slug: string;
          icon: string;
          description: string | null;
        };
        sourceProjectId: string;
        sourceTaskId: string;
        sourceTaskAction: string;
        migratedTaskIds: string[];
        migratedCount: number;
      };

      expect(body.project.name).toBe("Mobile App v2");
      expect(body.project.slug).toBe("MOB");
      expect(body.project.icon).toBe("Rocket:blue");
      expect(body.project.description).toBe("Full v2 roadmap");
      expect(body.sourceProjectId).toBe(sourceProject.id);
      expect(body.sourceTaskId).toBe(epic.id);
      expect(body.sourceTaskAction).toBe("archive");
      expect(body.migratedCount).toBe(3);
      expect(body.migratedTaskIds).toEqual(
        expect.arrayContaining([subOpen.id, subDone.id, grandchild.id]),
      );

      // Migrated tasks belong to the new project with mapped default statuses.
      const migratedTasks = await db
        .select()
        .from(schema.taskTable)
        .where(eq(schema.taskTable.projectId, body.project.id));
      expect(migratedTasks).toHaveLength(3);

      const migratedOpen = migratedTasks.find((t) => t.id === subOpen.id);
      const migratedDone = migratedTasks.find((t) => t.id === subDone.id);
      const migratedGrand = migratedTasks.find((t) => t.id === grandchild.id);
      expect(migratedOpen?.status).toBe("to-do");
      expect(migratedDone?.status).toBe("done");
      expect(migratedGrand?.status).toBe("in-progress");

      // Direct parent relations to epic are removed; nested relation is kept.
      const epicChildRels = await db
        .select()
        .from(schema.taskRelationTable)
        .where(
          and(
            eq(schema.taskRelationTable.sourceTaskId, epic.id),
            eq(schema.taskRelationTable.relationType, "subtask"),
          ),
        );
      expect(epicChildRels).toHaveLength(0);

      const keptNested = await db
        .select()
        .from(schema.taskRelationTable)
        .where(eq(schema.taskRelationTable.id, nestedRel.id));
      expect(keptNested).toHaveLength(1);

      // Assets moved to the new project.
      const movedAssets = await db
        .select()
        .from(schema.assetTable)
        .where(eq(schema.assetTable.taskId, subOpen.id));
      expect(movedAssets[0]?.projectId).toBe(body.project.id);

      // Original task is archived with a converted_to_project activity.
      const [archivedEpic] = await db
        .select()
        .from(schema.taskTable)
        .where(eq(schema.taskTable.id, epic.id));
      expect(archivedEpic?.status).toBe("archived");
      expect(archivedEpic?.columnId).toBeNull();

      const epicActivities = await db
        .select()
        .from(schema.activityTable)
        .where(
          and(
            eq(schema.activityTable.taskId, epic.id),
            eq(schema.activityTable.type, "converted_to_project"),
          ),
        );
      expect(epicActivities).toHaveLength(1);
    });

    it("deletes the original task when sourceTaskAction is delete and caller has task:delete", async () => {
      const member = await createWorkspaceMember({ role: "owner" });
      mockAuthenticatedSession(member.user);
      const { project: sourceProject } = await createProjectFixture({
        workspaceId: member.workspace.id,
        slug: "SRC",
      });

      const task = await seedTask({
        userId: member.user.id,
        projectId: sourceProject.id,
        title: "Temporary task",
      });
      const child = await seedTask({
        userId: member.user.id,
        projectId: sourceProject.id,
        title: "Migrated child",
      });
      await linkSubtask(task.id, child.id);

      const { app } = createApp();
      const response = await app.request(
        `/api/task/convert-to-project/${task.id}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "Standalone Project",
            slug: "STD",
            icon: "Layout",
            sourceTaskAction: "delete",
          }),
        },
      );

      expect(response.status).toBe(200);
      const body = (await response.json()) as {
        project: { id: string };
        migratedCount: number;
      };
      expect(body.migratedCount).toBe(1);

      const remainingSource = await db
        .select()
        .from(schema.taskTable)
        .where(eq(schema.taskTable.id, task.id));
      expect(remainingSource).toHaveLength(0);

      const [migratedChild] = await db
        .select()
        .from(schema.taskTable)
        .where(eq(schema.taskTable.id, child.id));
      expect(migratedChild?.projectId).toBe(body.project.id);
    });

    it("returns 403 when deleting source task without task:delete permission", async () => {
      const owner = await createWorkspaceMember({ role: "owner" });
      const customMember = await createWorkspaceMember({
        workspaceId: owner.workspace.id,
        role: "converter",
      });
      await db.insert(schema.workspaceRoleTable).values({
        workspaceId: owner.workspace.id,
        role: "converter",
        permission: JSON.stringify({
          project: ["read", "create"],
          task: ["read", "update"],
          workspace: ["read"],
        }),
      });
      const { project } = await createProjectFixture({
        workspaceId: owner.workspace.id,
      });
      const task = await seedTask({
        userId: owner.user.id,
        projectId: project.id,
        title: "Task to convert",
      });

      mockAuthenticatedSession(customMember.user);
      const { app } = createApp();
      const response = await app.request(
        `/api/task/convert-to-project/${task.id}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "Converted",
            slug: "CNV",
            icon: "Layout",
            sourceTaskAction: "delete",
          }),
        },
      );

      expect(response.status).toBe(403);
    });

    it("rolls back atomically on project key conflict (409)", async () => {
      const member = await createWorkspaceMember({ role: "owner" });
      mockAuthenticatedSession(member.user);
      const { project } = await createProjectFixture({
        workspaceId: member.workspace.id,
        slug: "DUP",
      });

      const task = await seedTask({
        userId: member.user.id,
        projectId: project.id,
        title: "Task",
      });
      const child = await seedTask({
        userId: member.user.id,
        projectId: project.id,
        title: "Child",
      });
      await linkSubtask(task.id, child.id);

      const { app } = createApp();
      const response = await app.request(
        `/api/task/convert-to-project/${task.id}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "Duplicate Key",
            slug: "DUP",
            icon: "Layout",
            sourceTaskAction: "archive",
          }),
        },
      );

      expect(response.status).toBe(409);

      const [stillOriginal] = await db
        .select()
        .from(schema.taskTable)
        .where(eq(schema.taskTable.id, task.id));
      expect(stillOriginal?.status).toBe("to-do");

      const [stillChild] = await db
        .select()
        .from(schema.taskTable)
        .where(eq(schema.taskTable.id, child.id));
      expect(stillChild?.projectId).toBe(project.id);
    });
  });
});
