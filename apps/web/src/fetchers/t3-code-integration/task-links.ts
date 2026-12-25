import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type {
  CreateT3CodeTaskLinkInput,
  T3CodeTaskLink,
  UpdateT3CodeTaskLinkInput,
} from "./types";

export type T3CodeTaskLinkMutationResponse = {
  link: T3CodeTaskLink;
  taskStatusSyncedTo: string | null;
  taskAssigneeSyncedTo: string | null;
};

export async function getTaskT3CodeLinks(
  taskId: string,
): Promise<T3CodeTaskLink[]> {
  const response = await client["t3-code-integration"].task[
    ":taskId"
  ].links.$get({
    param: { taskId },
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json() as Promise<T3CodeTaskLink[]>;
}

export async function createTaskT3CodeLink(
  taskId: string,
  data: CreateT3CodeTaskLinkInput,
): Promise<T3CodeTaskLinkMutationResponse> {
  const response = await client["t3-code-integration"].task[
    ":taskId"
  ].links.$post({
    param: { taskId },
    json: data,
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json() as Promise<T3CodeTaskLinkMutationResponse>;
}

export async function updateTaskT3CodeLink(
  taskId: string,
  linkId: string,
  data: UpdateT3CodeTaskLinkInput,
): Promise<T3CodeTaskLinkMutationResponse> {
  const response = await client["t3-code-integration"].task[":taskId"].links[
    ":linkId"
  ].$patch({
    param: { taskId, linkId },
    json: data,
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json() as Promise<T3CodeTaskLinkMutationResponse>;
}

export async function deleteTaskT3CodeLink(taskId: string, linkId: string) {
  const response = await client["t3-code-integration"].task[":taskId"].links[
    ":linkId"
  ].$delete({
    param: { taskId, linkId },
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}
