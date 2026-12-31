import { boundedTaskRead } from "../bounded-read";
import { alias } from "drizzle-orm/pg-core";
import { boardDescription, descriptionDeferred } from "../description-pages";
import { isSubtask } from "../is-subtask";
import { getSubtaskCounts } from "../get-subtask-counts";
import { getSubtaskParents } from "../get-subtask-parents";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import {
  taskTable,
  t3CodeTaskLinkTable,
  userTable,
  projectTable,
  taskRelationTable,
} from "../../database/schema";

async function getTask(taskId: string, board = false, userId?: string) {
  const task = await db
    .select({
      id: taskTable.id,
      isSubtask,
      title: taskTable.title,
      number: taskTable.number,
      description: board ? boardDescription : taskTable.description,
      ...(board
        ? {
            descriptionDeferred,
          }
        : {}),
      status: taskTable.status,
      columnId: taskTable.columnId,
      priority: taskTable.priority,
      startDate: taskTable.startDate,
      dueDate: taskTable.dueDate,
      completedAt: taskTable.completedAt,
      recurrence: taskTable.recurrence,
      ...(board
        ? {}
        : {
            acceptanceCriteria: taskTable.acceptanceCriteria,
          }),
      position: taskTable.position,
      createdAt: taskTable.createdAt,
      userId: taskTable.userId,
      executionMachine: taskTable.executionMachine,
      assigneeName: userTable.name,
      assigneeId: userTable.id,
      assigneeAgentKind: userTable.agentKind,
      projectId: taskTable.projectId,
      workspaceId: sql<string>`(select ${projectTable.workspaceId} from ${projectTable} where ${projectTable.id} = ${taskTable.projectId})`,
    })
    .from(taskTable)
    .leftJoin(userTable, eq(taskTable.userId, userTable.id))
    .where(eq(taskTable.id, taskId))
    .limit(1);

  if (!task.length || !task[0]) {
    throw new HTTPException(404, {
      message: "Task not found",
    });
  }

  if (!board) return task[0];
  const { workspaceId, ...result } = task[0];
  if (!workspaceId) return result;
  const parent = alias(taskTable, "parent");
  const parents = await db
    .selectDistinct({ id: parent.id })
    .from(taskRelationTable)
    .innerJoin(parent, eq(taskRelationTable.sourceTaskId, parent.id))
    .where(
      and(
        eq(taskRelationTable.targetTaskId, taskId),
        eq(taskRelationTable.relationType, "subtask"),
        eq(parent.projectId, result.projectId),
      ),
    );
  const { counts, accessibleParents, t3CodeLinks } = await boundedTaskRead(
    async (tx) => ({
      counts: await getSubtaskCounts(
        tx,
        [taskId, ...parents.map((task) => task.id)],
        workspaceId,
        false,
        userId,
      ),
      accessibleParents: userId
        ? await getSubtaskParents(tx, [taskId], workspaceId, userId)
        : undefined,
      t3CodeLinks: await tx
        .select({
          id: t3CodeTaskLinkTable.id,
          t3ThreadId: t3CodeTaskLinkTable.t3ThreadId,
          environmentId: t3CodeTaskLinkTable.environmentId,
          machineName: t3CodeTaskLinkTable.machineName,
          t3ThreadUrl: t3CodeTaskLinkTable.t3ThreadUrl,
          t3ThreadTitle: t3CodeTaskLinkTable.t3ThreadTitle,
          t3Status: t3CodeTaskLinkTable.t3Status,
          statusSummary: t3CodeTaskLinkTable.statusSummary,
          updatedAt: t3CodeTaskLinkTable.updatedAt,
        })
        .from(t3CodeTaskLinkTable)
        .where(eq(t3CodeTaskLinkTable.taskId, taskId))
        .orderBy(
          desc(t3CodeTaskLinkTable.updatedAt),
          asc(t3CodeTaskLinkTable.id),
        ),
    }),
  );
  return {
    ...result,
    subtaskCounts: counts.get(taskId) ?? { completed: 0, total: 0 },
    ...(accessibleParents
      ? { subtaskParents: accessibleParents.get(taskId) ?? [] }
      : {}),
    t3CodeLinks,
    parentSubtaskCounts: parents.map(({ id }) => ({
      taskId: id,
      ...(counts.get(id) ?? { completed: 0, total: 0 }),
    })),
  };
}

export default getTask;
