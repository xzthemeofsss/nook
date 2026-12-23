import { z } from "../openapi";
import { MAX_AVATAR_INPUT_CHARS } from "../user/avatar";

export const projectParam = z.object({ id: z.string() });

export const workspaceIdQuery = z.object({ workspaceId: z.string() });

export const listProjectsQuery = z.object({
  workspaceId: z.string(),
  includeArchived: z.string().optional().openapi({
    description: 'Pass "true" to include archived projects in the list.',
  }),
});

const projectIconField = z.string().trim().min(1).max(128).openapi({
  description:
    'Project icon identifier: a built-in Lucide icon name (e.g. "Layout"), an icon with a color suffix (e.g. "Rocket:blue"), a single emoji (e.g. "🚀"), or an uploaded icon path (e.g. "/api/project/icon/{id}").',
});

export const createProjectBody = z.object({
  name: z.string(),
  workspaceId: z.string(),
  icon: projectIconField,
  slug: z.string(),
});

export const updateProjectBody = z.object({
  name: z.string(),
  icon: projectIconField,
  slug: z.string(),
  description: z.string(),
  isPublic: z.boolean(),
  includeSubtasks: z.boolean().optional(),
});

export const reorderProjectsBody = z.object({
  // Positions express a relative order only; the controller renumbers the
  // workspace to 0..n-1, so the values just have to be sane.
  projects: z
    .array(z.object({ id: z.string(), position: z.number().int().min(0) }))
    .min(1),
});

export const uploadProjectBackgroundBody = z.object({
  contentType: z.string(),
  size: z.number(),
});

export const finalizeProjectBackgroundBody = z.object({
  key: z.string(),
  contentType: z.string(),
  version: z.string(),
  size: z.number(),
});
export const moveProjectBody = z.object({ workspaceId: z.string().min(1) });

export const uploadProjectIconBody = z.object({
  contentType: z.string().max(64).openapi({
    description: "One of image/png, image/jpeg, or image/webp.",
    example: "image/webp",
  }),
  data: z
    .string()
    .max(MAX_AVATAR_INPUT_CHARS)
    .openapi({ description: "Base64 encoded image bytes." }),
});
