import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { PROJECT_ICON_URL_PREFIX } from "../icon";
import { insertProject } from "./insert-project";

async function createProject(
  workspaceId: string,
  name: string,
  icon: string,
  slug: string,
  userId: string,
) {
  if (icon.startsWith(PROJECT_ICON_URL_PREFIX)) {
    throw new HTTPException(400, {
      message:
        "Uploaded project icons must be uploaded via the project icon endpoint",
    });
  }

  return db.transaction((tx) =>
    insertProject(tx, { workspaceId, name, icon, slug, userId }),
  );
}

export default createProject;
