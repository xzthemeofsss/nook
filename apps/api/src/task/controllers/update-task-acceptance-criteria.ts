import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { taskTable } from "../../database/schema";
import { publishEvent } from "../../events";
import type { TaskAcceptanceCriterion } from "../schema";

async function updateTaskAcceptanceCriteria({
  id,
  acceptanceCriteria,
  currentUserId,
}: {
  id: string;
  acceptanceCriteria: TaskAcceptanceCriterion[];
  currentUserId: string;
}) {
  const normalized = acceptanceCriteria
    .map((item) => ({
      id: item.id.trim(),
      text: item.text.trim(),
      checked: Boolean(item.checked),
    }))
    .filter((item) => item.id.length > 0 && item.text.length > 0);

  const [task] = await db
    .update(taskTable)
    .set({
      acceptanceCriteria: normalized.length > 0 ? normalized : null,
    })
    .where(eq(taskTable.id, id))
    .returning();

  if (!task) {
    throw new HTTPException(404, { message: "Task not found" });
  }

  await publishEvent("task.updated", {
    taskId: task.id,
    projectId: task.projectId,
    userId: currentUserId,
  });

  return task;
}

export default updateTaskAcceptanceCriteria;
