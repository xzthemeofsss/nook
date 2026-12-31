import type { AgentKind } from "@kaneo/permissions";
import type { TaskRecurrence } from "./recurrence";

type TaskLabel = {
  id: string;
  name: string;
  color: string;
};

type TaskExternalLink = {
  id: string;
  taskId: string;
  integrationId: string | null;
  resourceType: string;
  externalId: string;
  url: string;
  title: string | null;
  metadata: Record<string, unknown> | null;
};

type TaskT3CodeLinkSummary = {
  id: string;
  t3ThreadId: string;
  environmentId: string | null;
  machineName?: string | null;
  t3ThreadUrl: string;
  t3ThreadTitle: string | null;
  t3Status: string;
  statusSummary?: string | null;
  updatedAt: string;
};

export type TaskAcceptanceCriterion = {
  id: string;
  text: string;
  checked: boolean;
};

type TaskCustomFieldValue = {
  fieldId: string;
  value: string | null;
};

type Task = {
  id: string;
  title: string;
  number: number | null;
  description: string | null;
  descriptionDeferred?: boolean;
  status: string;
  priority: string | null;
  startDate: string | null;
  dueDate: string | null;
  completedAt?: string | null;
  recurrence?: TaskRecurrence | null;
  acceptanceCriteria?: TaskAcceptanceCriterion[] | null;
  position: number | null;
  createdAt: string;
  updatedAt?: string;
  userId: string | null;
  executionMachine?: string | null;
  assigneeId: string | null;
  assigneeName: string | null;
  assigneeImage?: string | null;
  assigneeAgentKind?: AgentKind | null;
  projectId: string;
  columnId?: string | null;
  isSubtask?: boolean;
  subtaskCounts?: { completed: number; total: number };
  subtaskParents?: { id: string; title: string; projectId: string }[];
  labels?: TaskLabel[];
  externalLinks?: TaskExternalLink[];
  t3CodeLinks?: TaskT3CodeLinkSummary[];
  customFieldValues?: TaskCustomFieldValue[];
};

export default Task;
