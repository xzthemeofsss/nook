import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

export type ConvertTaskSourceAction = "archive" | "delete";

export type ConvertTaskToProjectInput = {
  taskId: string;
  name: string;
  slug: string;
  icon: string;
  description?: string;
  sourceTaskAction: ConvertTaskSourceAction;
};

async function convertTaskToProject({
  taskId,
  name,
  slug,
  icon,
  description,
  sourceTaskAction,
}: ConvertTaskToProjectInput) {
  const response = await client.task["convert-to-project"][":id"].$post({
    param: { id: taskId },
    json: {
      name,
      slug,
      icon,
      description,
      sourceTaskAction,
    },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default convertTaskToProject;
