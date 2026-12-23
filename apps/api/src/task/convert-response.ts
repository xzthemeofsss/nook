import { z } from "../openapi";
import { projectSchema } from "../project/response";
import { taskSchema } from "./response";

export const promoteSubtaskResultSchema = z
  .object({
    task: taskSchema,
    removedRelationIds: z.array(z.string()),
    parentTaskIds: z.array(z.string()),
  })
  .openapi("PromoteSubtaskResult");

export const convertTaskToProjectResultSchema = z
  .object({
    project: projectSchema,
    sourceProjectId: z.string(),
    sourceTaskId: z.string(),
    sourceTaskAction: z.enum(["archive", "delete"]),
    migratedTaskIds: z.array(z.string()),
    migratedCount: z.number().int().nonnegative(),
  })
  .openapi("ConvertTaskToProjectResult");
