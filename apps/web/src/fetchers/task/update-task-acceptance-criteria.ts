import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { TaskAcceptanceCriterion } from "@/types/task";

async function updateTaskAcceptanceCriteria(
  taskId: string,
  acceptanceCriteria: TaskAcceptanceCriterion[],
) {
  const response = await client.task["acceptance-criteria"][":id"].$put({
    param: { id: taskId },
    json: { acceptanceCriteria },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default updateTaskAcceptanceCriteria;
