import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

export type PromoteSubtaskInput = {
  taskId: string;
  parentTaskId?: string;
};

async function promoteSubtask({ taskId, parentTaskId }: PromoteSubtaskInput) {
  const response = await client.task.promote[":id"].$post({
    param: { id: taskId },
    json: parentTaskId ? { parentTaskId } : {},
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default promoteSubtask;
