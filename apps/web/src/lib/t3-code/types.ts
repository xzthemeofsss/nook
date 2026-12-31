export type T3CodeThreadRef = {
  environmentId: string;
  threadId: string;
};

export type T3CodeThreadLinkSource =
  | "explicit"
  | "integration"
  | "external-link";

export type T3CodeLinkedThread = T3CodeThreadRef & {
  desktopUrl: string;
  webUrl: string;
  source: T3CodeThreadLinkSource;
  label?: string | null;
  originalUrl?: string;
};

export type T3CodeLinkCandidate = {
  url: string;
  title?: string | null;
  resourceType?: string;
  externalId?: string;
  metadata?: Record<string, unknown> | null;
  integration?: {
    id: string;
    type: string;
  } | null;
};

export type T3CodeRepositorySource = {
  github?: {
    repositoryOwner?: string | null;
    repositoryName?: string | null;
  } | null;
  gitlab?: {
    baseUrl?: string | null;
    projectPath?: string | null;
    repositoryOwner?: string | null;
    repositoryName?: string | null;
  } | null;
};

export type T3CodeBoundSession = {
  t3ThreadId: string;
  environmentId?: string | null;
  machineName?: string | null;
  t3ThreadUrl?: string | null;
  t3ThreadTitle?: string | null;
  t3Status?: string | null;
  statusSummary?: string | null;
  updatedAt?: string | null;
  createdAt?: string | null;
};

export type T3CodeAcceptanceCriterion = {
  text: string;
  checked?: boolean;
};

export type T3CodeTaskContext = {
  taskId: string;
  ticketId?: string | null;
  title: string;
  description?: string | null;
  taskUrl: string;
  projectName?: string | null;
  repository?: string | null;
  acceptanceCriteria?: readonly T3CodeAcceptanceCriterion[] | null;
  externalLinks?: readonly T3CodeLinkCandidate[] | null;
  boundSessions?: readonly T3CodeBoundSession[] | null;
  defaultEnvironmentId?: string | null;
  linkedThread?: T3CodeThreadRef | null;
};

export type T3CodeLaunchTarget =
  | {
      kind: "thread";
      thread: T3CodeLinkedThread;
      desktopUrl: string;
      webUrl: string;
      prompt: string;
    }
  | {
      kind: "new";
      prompt: string;
      repository?: string;
      desktopUrl: string;
      webUrl: string;
    };

export type T3CodeLaunchMode = "desktop" | "web";

export type T3CodeLaunchResult =
  | {
      ok: true;
      target: T3CodeLaunchTarget;
      mode: T3CodeLaunchMode;
      url: string;
    }
  | {
      ok: false;
      reason: "invalid-url" | "launch-failed";
      target: T3CodeLaunchTarget;
    };

export type T3CodeLinkOptions = {
  scheme?: string;
  webOrigin?: string;
};

export type T3CodeThreadResolver = (
  context: T3CodeTaskContext,
) => T3CodeLinkedThread | null;
