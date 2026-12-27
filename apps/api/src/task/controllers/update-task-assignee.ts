import { normalizeExecutionMachine } from "@kaneo/permissions";
import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { withLockedTask } from "./with-locked-task";
import { taskTable } from "../../database/schema";
import {
  publishTaskMutation,
  recordTaskMutation,
} from "./task-mutation-effects";
import {
  assertAssignableUser,
  getProjectWorkspaceId,
} from "../../utils/assert-assignable-user";

async function updateTaskAssignee({
  id,
  userId,
  executionMachine,
  apiKeyMachineName,
  currentUserId,
}: {
  id: string;
  userId: string | null;
  executionMachine?: string | null;
  apiKeyMachineName?: string | null;
  currentUserId: string;
}) {
  const {
    before: existingTask,
    after: updatedTask,
    workspaceId,
  } = await withLockedTask(id, async (tx, existingTask) => {
    const nextAssigneeId = userId?.trim() || null;
    const normalizedApiKeyMachine =
      normalizeExecutionMachine(apiKeyMachineName);
    const nextExecutionMachine =
      executionMachine !== undefined
        ? normalizeExecutionMachine(executionMachine)
        : nextAssigneeId === null
          ? null
          : nextAssigneeId === currentUserId && normalizedApiKeyMachine
            ? normalizedApiKeyMachine
            : nextAssigneeId !== existingTask.userId
              ? null
              : existingTask.executionMachine;

    if (
      existingTask.userId === nextAssigneeId &&
      existingTask.executionMachine === nextExecutionMachine
    ) {
      return existingTask;
    }

    if (nextAssigneeId && nextAssigneeId !== existingTask.userId) {
      await assertAssignableUser(
        nextAssigneeId,
        await getProjectWorkspaceId(existingTask.projectId, tx),
        existingTask.projectId,
        tx,
      );
    }

    const [updatedTask] = await tx
      .update(taskTable)
      .set({
        userId: nextAssigneeId,
        executionMachine: nextExecutionMachine,
      })
      .where(eq(taskTable.id, id))
      .returning();

    if (!updatedTask) {
      throw new HTTPException(500, {
        message: "Failed to update task assignee",
      });
    }

    if (existingTask.userId !== nextAssigneeId) {
      await recordTaskMutation(
        tx,
        existingTask,
        { userId: nextAssigneeId },
        currentUserId,
      );
    }

    return updatedTask;
  });

  await publishTaskMutation(existingTask, updatedTask, currentUserId, {
    workspaceId,
    fields: ["userId"],
  });

  return updatedTask;
}

export default updateTaskAssignee;
