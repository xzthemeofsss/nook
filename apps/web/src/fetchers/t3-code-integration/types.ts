export const T3_THREAD_STATUSES = [
  "idle",
  "preparing",
  "queued",
  "starting",
  "running",
  "waiting",
  "completed",
  "settled",
  "interrupted",
  "failed",
  "cancelled",
  "rolled_back",
] as const;

export type T3ThreadStatus = (typeof T3_THREAD_STATUSES)[number];

export const T3_RUNTIME_MODES = [
  "approval-required",
  "auto-accept-edits",
  "auto",
  "full-access",
] as const;

export type T3RuntimeMode = (typeof T3_RUNTIME_MODES)[number];

export const T3_INTERACTION_MODES = ["default", "plan"] as const;

export type T3InteractionMode = (typeof T3_INTERACTION_MODES)[number];

export type T3AgentMapping = {
  nookAgentId: string;
  nookAgentName: string;
  providerInstanceId?: string;
  model?: string;
  runtimeMode?: T3RuntimeMode;
  interactionMode?: T3InteractionMode;
};

export type T3DefaultAgent = {
  nookAgentId?: string;
  nookAgentName?: string;
  providerInstanceId?: string;
  model?: string;
  runtimeMode?: T3RuntimeMode;
  interactionMode?: T3InteractionMode;
};

export type T3StatusMappings = Partial<Record<T3ThreadStatus, string>>;

export type T3CodeConnectionInput = {
  t3ProjectId: string;
  t3ProjectTitle?: string;
  workspaceRoot?: string;
  environmentId?: string;
  environmentName?: string;
  defaultAgent?: T3DefaultAgent | null;
  agentMappings?: T3AgentMapping[];
  statusMappings?: T3StatusMappings;
  autoSyncStatus?: boolean;
  syncSecret?: string | null;
  isActive?: boolean;
};

export type T3CodeConnection = {
  id: string;
  projectId: string;
  t3ProjectId: string;
  t3ProjectTitle: string | null;
  workspaceRoot: string | null;
  environmentId: string | null;
  environmentName: string | null;
  defaultAgent: T3DefaultAgent | null;
  agentMappings: T3AgentMapping[];
  statusMappings: T3StatusMappings;
  autoSyncStatus: boolean;
  syncSecretConfigured: boolean;
  maskedSyncSecret: string | null;
  webhookUrl: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type T3CodeTaskLink = {
  id: string;
  taskId: string;
  projectId: string;
  integrationId: string | null;
  t3ProjectId: string | null;
  environmentId: string | null;
  machineName: string | null;
  t3ThreadId: string;
  t3ThreadTitle: string | null;
  t3ThreadUrl: string;
  t3Status: T3ThreadStatus;
  statusSummary: string | null;
  latestRunId: string | null;
  nookAgentId: string | null;
  nookAgentName: string | null;
  providerInstanceId: string | null;
  model: string | null;
  runtimeMode: T3RuntimeMode | null;
  interactionMode: T3InteractionMode | null;
  lastSyncedAt: string | null;
  lastMappedColumnSlug: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CreateT3CodeTaskLinkInput = {
  t3ThreadId: string;
  t3ThreadTitle?: string;
  t3ThreadUrl?: string;
  t3ProjectId?: string;
  environmentId?: string;
  machineName?: string | null;
  t3Status?: T3ThreadStatus;
  settled?: boolean;
  statusSummary?: string;
  latestRunId?: string;
  nookAgentId?: string;
  nookAgentName?: string;
  providerInstanceId?: string;
  model?: string;
  runtimeMode?: T3RuntimeMode;
  interactionMode?: T3InteractionMode;
  syncTaskStatus?: boolean;
  syncTaskAssignee?: boolean;
};

export type UpdateT3CodeTaskLinkInput = {
  t3ThreadTitle?: string | null;
  t3ThreadUrl?: string;
  machineName?: string | null;
  t3Status?: T3ThreadStatus;
  settled?: boolean;
  statusSummary?: string | null;
  latestRunId?: string | null;
  nookAgentId?: string | null;
  nookAgentName?: string | null;
  providerInstanceId?: string | null;
  model?: string | null;
  runtimeMode?: T3RuntimeMode | null;
  interactionMode?: T3InteractionMode | null;
  syncTaskStatus?: boolean;
  syncTaskAssignee?: boolean;
};

export type WorkspaceT3CodeRunItem = T3CodeTaskLink & {
  taskNumber: number | null;
  taskTitle: string;
  taskStatus: string;
  taskPriority: string;
  taskExecutionMachine: string | null;
  projectName: string;
  projectSlug: string;
  projectIcon: string | null;
};

export type WorkspaceT3CodeRunsSummary = {
  needsAttention: number;
  waiting: number;
  running: number;
  completed: number;
  failed: number;
  settled: number;
  total: number;
};

export type WorkspaceT3CodeRunsResponse = {
  summary: WorkspaceT3CodeRunsSummary;
  machines: string[];
  items: WorkspaceT3CodeRunItem[];
};
