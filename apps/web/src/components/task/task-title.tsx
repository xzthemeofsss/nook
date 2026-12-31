import { hasExternalLinks } from "@kaneo/editor";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { LinkifiedText } from "@/components/shared/linkified-text";
import { Form, FormField } from "@/components/ui/form";
import { useUpdateTaskTitle } from "@/hooks/mutations/task/use-update-task-title";
import useGetTask from "@/hooks/queries/task/use-get-task";
import { useAutoGrowTextarea } from "@/hooks/use-auto-grow-textarea";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { cn } from "@/lib/cn";
import { createDescriptionSaveQueue } from "@/lib/description-save-queue";
import { isComposing } from "@/lib/is-composing";
import { stripLineBreaks } from "@/lib/strip-line-breaks";
import { toast } from "@/lib/toast";

const titleSaveQueue = createDescriptionSaveQueue(0);

type TaskTitleProps = {
  taskId: string;
};

export default function TaskTitle({ taskId }: TaskTitleProps) {
  const { t } = useTranslation();
  const { data: task } = useGetTask(taskId);
  const { mutateAsync: updateTaskTitle } = useUpdateTaskTitle();
  const { canUpdateTasks } = useWorkspacePermission();
  const canEdit = canUpdateTasks();
  const taskRef = useRef(task);
  const updateTaskRef = useRef(updateTaskTitle);
  const tRef = useRef(t);
  const [isEditing, setIsEditing] = useState(false);
  const focusOnEditRef = useRef<"focus" | "select" | null>(null);
  const acknowledgedTitleRef = useRef(task?.title ?? "");
  const pendingTitleRef = useRef<string | null>(null);

  useEffect(() => {
    taskRef.current = task;
    updateTaskRef.current = updateTaskTitle;
    tRef.current = t;
  }, [task, updateTaskTitle, t]);

  const form = useForm<{ title: string }>({
    defaultValues: { title: task?.title ?? "" },
  });
  const { reset } = form;
  const fetchedTaskId = task?.id;
  const fetchedTitle = task?.title ?? "";
  const didSaveFail = useSyncExternalStore(
    titleSaveQueue.subscribe,
    () => titleSaveQueue.get(taskId)?.state === "failed",
    () => false,
  );

  useEffect(() => {
    acknowledgedTitleRef.current = fetchedTitle;
    const queued = fetchedTaskId ? titleSaveQueue.get(fetchedTaskId) : null;
    if (pendingTitleRef.current === null && (!queued || didSaveFail)) {
      reset({ title: fetchedTitle });
    }
  }, [didSaveFail, fetchedTaskId, fetchedTitle, reset]);

  const commitTitle = useCallback(() => {
    const title = pendingTitleRef.current;
    const currentTask = taskRef.current;
    if (title === null || !currentTask) return;
    pendingTitleRef.current = null;

    const queued = titleSaveQueue.get(currentTask.id);
    const lastTitle =
      queued && queued.state !== "failed"
        ? queued.value
        : acknowledgedTitleRef.current;
    if (title === lastTitle) return;

    titleSaveQueue.schedule(currentTask.id, title, async (value) => {
      try {
        await updateTaskRef.current({ ...currentTask, title: value });
        if (taskRef.current?.id === currentTask.id)
          acknowledgedTitleRef.current = value;
      } catch (error) {
        toast.error(tRef.current("tasks:detail.editor.saveFailed"));
        // Only restore this editor's draft if it still shows the same task.
        if (
          taskRef.current?.id === currentTask.id &&
          titleSaveQueue.get(currentTask.id)?.value === value
        )
          pendingTitleRef.current ??= value;
        throw error;
      }
    });
  }, []);

  useEffect(() => {
    const warnIfUnsaved = (event: BeforeUnloadEvent) => {
      const currentTask = taskRef.current;
      if (!currentTask) return;
      const pending = pendingTitleRef.current;
      const queued = titleSaveQueue.get(currentTask.id);
      if (
        (pending !== null && pending !== acknowledgedTitleRef.current) ||
        (queued && queued.state !== "failed")
      )
        event.preventDefault();
    };
    window.addEventListener("beforeunload", warnIfUnsaved);
    return () => window.removeEventListener("beforeunload", warnIfUnsaved);
  }, []);

  // Closing or switching tasks doesn't always fire blur, so save here too.
  useEffect(() => () => commitTitle(), [taskId, commitTitle]);

  useEffect(() => {
    setIsEditing(false);
    focusOnEditRef.current = null;
  }, [taskId]);

  const title = form.watch("title");
  const showLinkifiedDisplay = hasExternalLinks(title) && !isEditing;
  const textareaRef = useAutoGrowTextarea(showLinkifiedDisplay ? "" : title);

  useEffect(() => {
    if (!isEditing || !focusOnEditRef.current) return;
    const mode = focusOnEditRef.current;
    focusOnEditRef.current = null;
    const element = textareaRef.current;
    if (!element) return;
    element.focus();
    if (mode === "select") {
      element.select();
    }
  }, [isEditing, textareaRef]);

  return (
    <Form {...form}>
      <FormField
        control={form.control}
        name="title"
        render={({ field }) =>
          showLinkifiedDisplay ? (
            canEdit ? (
              <div className="relative">
                <div className="pointer-events-none block w-full break-words font-heading font-semibold text-2xl text-foreground leading-8 tracking-[-0.01em]">
                  <LinkifiedText
                    text={title}
                    stopPropagation
                    linkClassName="pointer-events-auto relative z-10 max-w-[min(26rem,100%)]"
                  />
                </div>
                <button
                  type="button"
                  data-task-action="title"
                  aria-label={title}
                  className="absolute inset-0 z-0 cursor-text rounded-sm outline-none"
                  onClick={() => {
                    focusOnEditRef.current = "focus";
                    setIsEditing(true);
                  }}
                  onFocus={() => {
                    focusOnEditRef.current = "select";
                    setIsEditing(true);
                  }}
                />
              </div>
            ) : (
              <div
                data-task-action="title"
                className="block w-full break-words font-heading font-semibold text-2xl text-foreground leading-8 tracking-[-0.01em]"
              >
                <LinkifiedText
                  text={title}
                  stopPropagation
                  linkClassName="max-w-[min(26rem,100%)]"
                />
              </div>
            )
          ) : (
            <textarea
              {...field}
              data-task-action="title"
              ref={(element) => {
                field.ref(element);
                textareaRef.current = element;
              }}
              rows={1}
              placeholder={t("tasks:detail.titlePlaceholder")}
              readOnly={!canEdit}
              className={cn(
                "block h-auto w-full resize-none appearance-none overflow-hidden border-0 bg-transparent p-0 font-heading font-semibold text-2xl text-foreground leading-8 tracking-[-0.01em] outline-none placeholder:text-foreground/45",
              )}
              onKeyDown={(e) => {
                // Titles are single-line; Enter commits instead of adding a break.
                if (
                  (e.key === "Enter" || e.key === "Escape") &&
                  !isComposing(e.nativeEvent)
                ) {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
              onChange={(e) => {
                const value = stripLineBreaks(e.target.value);
                field.onChange(value);
                pendingTitleRef.current = value;
              }}
              onBlur={() => {
                field.onBlur();
                commitTitle();
                setIsEditing(false);
              }}
            />
          )
        }
      />
    </Form>
  );
}
