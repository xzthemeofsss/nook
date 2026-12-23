import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { T3CodeConnection, T3CodeConnectionInput } from "./types";

export async function getT3CodeConnection(
  projectId: string,
): Promise<T3CodeConnection | null> {
  const response = await client["t3-code-integration"].project[
    ":projectId"
  ].$get({
    param: { projectId },
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json() as Promise<T3CodeConnection | null>;
}

export async function saveT3CodeConnection(
  projectId: string,
  data: T3CodeConnectionInput | Partial<T3CodeConnectionInput>,
  connected: boolean,
): Promise<T3CodeConnection> {
  const endpoint = client["t3-code-integration"].project[":projectId"];
  const response = connected
    ? await endpoint.$patch({ param: { projectId }, json: data })
    : await endpoint.$post({
        param: { projectId },
        json: data as T3CodeConnectionInput,
      });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json() as Promise<T3CodeConnection>;
}

export async function deleteT3CodeConnection(projectId: string) {
  const response = await client["t3-code-integration"].project[
    ":projectId"
  ].$delete({
    param: { projectId },
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}
