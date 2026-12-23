import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

export type UploadProjectIconInput = {
  projectId: string;
  contentType: string;
  data: string;
};

async function uploadProjectIcon({
  projectId,
  contentType,
  data,
}: UploadProjectIconInput) {
  const response = await client.project[":id"].icon.$put({
    param: { id: projectId },
    json: { contentType, data },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

export default uploadProjectIcon;
