import { and, asc, eq, inArray, isNotNull, notInArray, or } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import createActivities from "../../activity/controllers/create-activities";
import db from "../../database";
import {
  assetTable,
  columnTable,
  externalLinkTable,
  integrationTable,
  projectTable,
  tangledTaskOwnershipTable,
  taskRelationTable,
  taskTable,
} from "../../database/schema";
import { publishEvent } from "../../events";
import { prepareGithubMove } from "../../plugins/github/services/detached-issue";
import { insertProject } from "../../project/controllers/insert-project";
import { toPublicProject } from "../../project/response";
import { filterUsersWithProjectAccess } from "../../project-access/filter-users-with-project-access";
import { projectAccessCondition } from "../../project-access/project-access-condition";
import { queueStorageCleanup } from "../../storage/cleanup-queue";
import { claimTaskNumber } from "./claim-task-numbers";
import { nextTaskPosition } from "./next-task-position";
import { resolveConvertedTaskColumn } from "./resolve-converted-task-column";
import { publishTaskMutation } from "./task-mutation-effects";

export type ConvertTaskSourceAction = "archive" | "delete";

type MigratedSubtaskEvent = {
  taskId: string;
  fromProjectId: string;
  fromProjectName: string;
  oldStatus: string;
  newStatus: string;
};

type DeletedRelationEvent = {
  id: string;
  sourceTaskId: string;
  targetTaskId: string;
  relationType: string;
  createdAt: Date;
  projectId: string;
  taskId: string;
};

async function convertTaskToProject({
  taskId,
  name,
  slug,
  icon,
  description,
  sourceTaskAction,
  workspaceId,
  currentUserId,
}: {
  taskId: string;
  name: string;
  slug: string;
  icon: string;
  description?: string;
  sourceTaskAction: ConvertTaskSourceAction;
  workspaceId: string;
  currentUserId: string;
}) {
  const result = await db.transaction(async (tx) => {
    const [sourceRow] = await tx
      .select({
        task: taskTable,
        projectId: projectTable.id,
        projectName: projectTable.name,
        workspaceId: projectTable.workspaceId,
      })
      .from(taskTable)
      .innerJoin(projectTable, eq(taskTable.projectId, projectTable.id))
      .where(
        and(
          eq(taskTable.id, taskId),
          eq(projectTable.workspaceId, workspaceId),
        ),
      )
      .for("update", { of: taskTable })
      .limit(1);

    if (!sourceRow) {
      throw new HTTPException(404, { message: "Task not found" });
    }

    const sourceTask = sourceRow.task;
    const sourceProject = {
      id: sourceRow.projectId,
      name: sourceRow.projectName,
      workspaceId: sourceRow.workspaceId,
    };

    // Walk accessible descendant subtasks in BFS order so direct subtasks and
    // their nested subtasks migrate together without looping on cyclic edges.
    const visited = new Set<string>([sourceTask.id]);
    let frontier = [sourceTask.id];
    const discoveredSubtasks: Array<{
      task: typeof taskTable.$inferSelect;
      sourceProjectName: string;
    }> = [];
    const directRelations: DeletedRelationEvent[] = [];

    while (frontier.length > 0) {
      const edges = await tx
        .select({
          relationId: taskRelationTable.id,
          sourceTaskId: taskRelationTable.sourceTaskId,
          targetTaskId: taskRelationTable.targetTaskId,
          relationType: taskRelationTable.relationType,
          relationCreatedAt: taskRelationTable.createdAt,
          targetTask: taskTable,
          targetProjectName: projectTable.name,
        })
        .from(taskRelationTable)
        .innerJoin(taskTable, eq(taskRelationTable.targetTaskId, taskTable.id))
        .innerJoin(projectTable, eq(taskTable.projectId, projectTable.id))
        .where(
          and(
            inArray(taskRelationTable.sourceTaskId, frontier),
            eq(taskRelationTable.relationType, "subtask"),
            eq(projectTable.workspaceId, workspaceId),
            projectAccessCondition(currentUserId, taskTable.projectId),
          ),
        )
        .orderBy(
          asc(taskTable.position),
          asc(taskTable.createdAt),
          asc(taskTable.id),
        );

      const nextFrontier: string[] = [];
      for (const edge of edges) {
        if (edge.sourceTaskId === sourceTask.id) {
          directRelations.push({
            id: edge.relationId,
            sourceTaskId: edge.sourceTaskId,
            targetTaskId: edge.targetTaskId,
            relationType: edge.relationType,
            createdAt: edge.relationCreatedAt,
            projectId: sourceProject.id,
            taskId: sourceTask.id,
          });
        }
        if (visited.has(edge.targetTaskId)) continue;
        visited.add(edge.targetTaskId);
        discoveredSubtasks.push({
          task: edge.targetTask,
          sourceProjectName: edge.targetProjectName,
        });
        nextFrontier.push(edge.targetTaskId);
      }
      frontier = nextFrontier;
    }

    // Lock all involved source projects in sorted order so a concurrent
    // workspace project move cannot race with subtask migration.
    const involvedProjectIds = [
      ...new Set([
        sourceProject.id,
        ...discoveredSubtasks.map((item) => item.task.projectId),
      ]),
    ].sort();
    for (const projectId of involvedProjectIds) {
      const [project] = await tx
        .select({ id: projectTable.id })
        .from(projectTable)
        .where(
          and(
            eq(projectTable.id, projectId),
            eq(projectTable.workspaceId, workspaceId),
          ),
        )
        .for("key share");
      if (!project) {
        throw new HTTPException(409, {
          message: "Project was moved to another workspace, please try again",
        });
      }
    }

    const resolvedDescription =
      description !== undefined
        ? description
        : (sourceTask.description ?? null);

    const createdProject = await insertProject(tx, {
      workspaceId,
      name,
      icon,
      slug,
      description: resolvedDescription,
      userId: currentUserId,
    });

    if (!createdProject) {
      throw new HTTPException(500, {
        message: "Failed to create project from task",
      });
    }

    const destinationColumns = await tx
      .select({
        id: columnTable.id,
        slug: columnTable.slug,
        isFinal: columnTable.isFinal,
        position: columnTable.position,
      })
      .from(columnTable)
      .where(eq(columnTable.projectId, createdProject.id))
      .orderBy(asc(columnTable.position));

    const sourceColumnsByProject = new Map<
      string,
      Array<{ id: string; slug: string; isFinal: boolean }>
    >();
    if (discoveredSubtasks.length > 0) {
      const subtaskProjectIds = [
        ...new Set(discoveredSubtasks.map((item) => item.task.projectId)),
      ];
      const sourceColumns = await tx
        .select({
          id: columnTable.id,
          projectId: columnTable.projectId,
          slug: columnTable.slug,
          isFinal: columnTable.isFinal,
        })
        .from(columnTable)
        .where(inArray(columnTable.projectId, subtaskProjectIds));
      for (const col of sourceColumns) {
        const list = sourceColumnsByProject.get(col.projectId) ?? [];
        list.push(col);
        sourceColumnsByProject.set(col.projectId, list);
      }
    }

    const migratedEvents: MigratedSubtaskEvent[] = [];

    for (const { task: subtask, sourceProjectName } of discoveredSubtasks) {
      const [lockedSubtask] = await tx
        .select()
        .from(taskTable)
        .where(
          and(
            eq(taskTable.id, subtask.id),
            eq(taskTable.projectId, subtask.projectId),
          ),
        )
        .for("update")
        .limit(1);

      if (!lockedSubtask) {
        throw new HTTPException(409, {
          message: "A subtask was moved concurrently, please try again",
        });
      }

      const projectCols =
        sourceColumnsByProject.get(lockedSubtask.projectId) ?? [];
      const matchingSourceCols = projectCols.filter(
        (col) =>
          col.slug === lockedSubtask.status &&
          (lockedSubtask.columnId === null ||
            col.id === lockedSubtask.columnId),
      );
      const wasCompleted =
        lockedSubtask.status === "archived"
          ? lockedSubtask.completedBeforeArchive
          : matchingSourceCols.length > 0 &&
            matchingSourceCols.every((col) => col.isFinal);

      const target = resolveConvertedTaskColumn({
        currentStatus: lockedSubtask.status,
        wasCompleted,
        columns: destinationColumns,
      });

      await prepareGithubMove(
        tx,
        lockedSubtask.id,
        lockedSubtask.projectId,
        createdProject.id,
      );

      const nextNumber = await claimTaskNumber(createdProject.id, tx);
      const nextPosition = await nextTaskPosition(
        tx,
        createdProject.id,
        target.status,
        target.columnId,
      );

      await tx
        .update(taskTable)
        .set({
          projectId: createdProject.id,
          status: target.status,
          columnId: target.columnId,
          number: nextNumber,
          position: nextPosition,
        })
        .where(eq(taskTable.id, lockedSubtask.id));

      if (
        lockedSubtask.userId &&
        !(
          await filterUsersWithProjectAccess(
            [lockedSubtask.userId],
            createdProject.id,
            tx,
          )
        ).has(lockedSubtask.userId)
      ) {
        await tx
          .update(taskTable)
          .set({ userId: null })
          .where(eq(taskTable.id, lockedSubtask.id));
        await createActivities(
          [
            {
              taskId: lockedSubtask.id,
              type: "unassigned",
              userId: currentUserId,
              content: null,
              eventData: {},
            },
          ],
          tx,
        );
      }

      await tx
        .delete(externalLinkTable)
        .where(
          and(
            eq(externalLinkTable.taskId, lockedSubtask.id),
            isNotNull(externalLinkTable.integrationId),
            notInArray(
              externalLinkTable.integrationId,
              tx
                .select({ id: integrationTable.id })
                .from(integrationTable)
                .where(eq(integrationTable.projectId, createdProject.id)),
            ),
          ),
        );

      await tx
        .delete(tangledTaskOwnershipTable)
        .where(eq(tangledTaskOwnershipTable.taskId, lockedSubtask.id));

      await tx
        .update(assetTable)
        .set({ projectId: createdProject.id })
        .where(eq(assetTable.taskId, lockedSubtask.id));

      await createActivities(
        [
          {
            taskId: lockedSubtask.id,
            type: "moved",
            userId: currentUserId,
            content: null,
            eventData: {
              fromProjectId: lockedSubtask.projectId,
              fromProjectName: sourceProjectName,
              toProjectId: createdProject.id,
              toProjectName: createdProject.name,
              oldStatus: lockedSubtask.status,
              newStatus: target.status,
            },
          },
        ],
        tx,
      );

      migratedEvents.push({
        taskId: lockedSubtask.id,
        fromProjectId: lockedSubtask.projectId,
        fromProjectName: sourceProjectName,
        oldStatus: lockedSubtask.status,
        newStatus: target.status,
      });
    }

    if (directRelations.length > 0) {
      await tx.delete(taskRelationTable).where(
        inArray(
          taskRelationTable.id,
          directRelations.map((relation) => relation.id),
        ),
      );
    }

    let archivedSourceTask: typeof taskTable.$inferSelect | null = null;
    let remainingDeletedRelations: DeletedRelationEvent[] = [];

    if (sourceTaskAction === "delete") {
      const remaining = await tx
        .select()
        .from(taskRelationTable)
        .where(
          or(
            eq(taskRelationTable.sourceTaskId, sourceTask.id),
            eq(taskRelationTable.targetTaskId, sourceTask.id),
          ),
        );
      remainingDeletedRelations = remaining.map((relation) => ({
        ...relation,
        projectId: sourceProject.id,
        taskId: sourceTask.id,
      }));

      const assets = await tx
        .select({ objectKey: assetTable.objectKey })
        .from(assetTable)
        .where(eq(assetTable.taskId, sourceTask.id));
      await queueStorageCleanup(
        tx,
        assets.map((asset) => asset.objectKey),
      );

      await tx.delete(taskTable).where(eq(taskTable.id, sourceTask.id));
    } else {
      const [updatedSourceTask] = await tx
        .update(taskTable)
        .set({
          status: "archived",
          columnId: null,
        })
        .where(eq(taskTable.id, sourceTask.id))
        .returning();

      archivedSourceTask = updatedSourceTask ?? {
        ...sourceTask,
        status: "archived",
        columnId: null,
      };

      await createActivities(
        [
          {
            taskId: sourceTask.id,
            type: "converted_to_project",
            userId: currentUserId,
            content: null,
            eventData: {
              projectId: createdProject.id,
              projectName: createdProject.name,
              projectSlug: createdProject.slug,
            },
          },
        ],
        tx,
      );
    }

    return {
      project: toPublicProject(createdProject),
      sourceProject,
      sourceTask,
      archivedSourceTask,
      migratedEvents,
      directRelations,
      remainingDeletedRelations,
    };
  });

  await publishEvent("project.updated", { projectId: result.project.id });

  for (const migrated of result.migratedEvents) {
    await publishEvent("task.moved", {
      taskId: migrated.taskId,
      type: "moved",
      workspaceId,
      userId: currentUserId,
      fromProjectId: migrated.fromProjectId,
      fromProjectName: migrated.fromProjectName,
      toProjectId: result.project.id,
      toProjectName: result.project.name,
      oldStatus: migrated.oldStatus,
      newStatus: migrated.newStatus,
    });
  }

  for (const relation of result.directRelations) {
    await publishEvent("task-relation.deleted", {
      ...relation,
      userId: currentUserId,
    });
  }

  if (sourceTaskAction === "delete") {
    await publishEvent("task.deleted", {
      taskId: result.sourceTask.id,
      projectId: result.sourceProject.id,
      workspaceId,
      userId: currentUserId,
      title: result.sourceTask.title,
    });
    for (const relation of result.remainingDeletedRelations) {
      await publishEvent("task-relation.deleted", {
        ...relation,
        userId: currentUserId,
      });
    }
  } else if (result.archivedSourceTask) {
    await publishTaskMutation(
      result.sourceTask,
      result.archivedSourceTask,
      currentUserId,
      {
        workspaceId,
        fields: ["status"],
      },
    );
    await publishEvent("task.updated", {
      taskId: result.archivedSourceTask.id,
      projectId: result.sourceProject.id,
      userId: currentUserId,
    });
  }

  return {
    project: result.project,
    sourceProjectId: result.sourceProject.id,
    sourceTaskId: result.sourceTask.id,
    sourceTaskAction,
    migratedTaskIds: result.migratedEvents.map((event) => event.taskId),
    migratedCount: result.migratedEvents.length,
  };
}

export default convertTaskToProject;
