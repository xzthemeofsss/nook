import { and, eq, inArray } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { HTTPException } from "hono/http-exception";
import createActivities from "../../activity/controllers/create-activities";
import db from "../../database";
import {
  projectTable,
  taskRelationTable,
  taskTable,
} from "../../database/schema";
import { publishEvent } from "../../events";
import { projectAccessCondition } from "../../project-access/project-access-condition";

async function promoteSubtask({
  taskId,
  parentTaskId,
  workspaceId,
  currentUserId,
}: {
  taskId: string;
  parentTaskId?: string;
  workspaceId: string;
  currentUserId: string;
}) {
  const { task, removedRelations } = await db.transaction(async (tx) => {
    const [locked] = await tx
      .select({
        task: taskTable,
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

    if (!locked) {
      throw new HTTPException(404, { message: "Task not found" });
    }

    const parentTask = alias(taskTable, "parent_task");
    const parentProject = alias(projectTable, "parent_project");

    const parentRelations = await tx
      .select({
        id: taskRelationTable.id,
        sourceTaskId: taskRelationTable.sourceTaskId,
        targetTaskId: taskRelationTable.targetTaskId,
        relationType: taskRelationTable.relationType,
        createdAt: taskRelationTable.createdAt,
        parentProjectId: parentTask.projectId,
        parentTitle: parentTask.title,
      })
      .from(taskRelationTable)
      .innerJoin(parentTask, eq(taskRelationTable.sourceTaskId, parentTask.id))
      .innerJoin(parentProject, eq(parentTask.projectId, parentProject.id))
      .where(
        and(
          eq(taskRelationTable.targetTaskId, taskId),
          eq(taskRelationTable.relationType, "subtask"),
          eq(parentProject.workspaceId, workspaceId),
          projectAccessCondition(currentUserId, parentTask.projectId),
          parentTaskId
            ? eq(taskRelationTable.sourceTaskId, parentTaskId)
            : undefined,
        ),
      );

    if (parentRelations.length === 0) {
      throw new HTTPException(400, {
        message: "Task is not a subtask",
      });
    }

    await tx.delete(taskRelationTable).where(
      inArray(
        taskRelationTable.id,
        parentRelations.map((relation) => relation.id),
      ),
    );

    await createActivities(
      [
        {
          taskId,
          type: "promoted",
          userId: currentUserId,
          content: null,
          eventData: {
            parentTaskIds: parentRelations.map(
              (relation) => relation.sourceTaskId,
            ),
            parentTaskTitles: parentRelations.map(
              (relation) => relation.parentTitle,
            ),
          },
        },
      ],
      tx,
    );

    return {
      task: locked.task,
      removedRelations: parentRelations,
    };
  });

  for (const relation of removedRelations) {
    await publishEvent("task-relation.deleted", {
      id: relation.id,
      sourceTaskId: relation.sourceTaskId,
      targetTaskId: relation.targetTaskId,
      relationType: relation.relationType,
      createdAt: relation.createdAt,
      taskId: relation.sourceTaskId,
      projectId: relation.parentProjectId,
      userId: currentUserId,
    });
  }

  await publishEvent("task.updated", {
    taskId: task.id,
    projectId: task.projectId,
    userId: currentUserId,
  });

  return {
    task,
    removedRelationIds: removedRelations.map((relation) => relation.id),
    parentTaskIds: removedRelations.map((relation) => relation.sourceTaskId),
  };
}

export default promoteSubtask;
