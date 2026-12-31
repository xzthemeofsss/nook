import { Check, Plus, ShieldCheck, X } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import CircularProgress from "@/components/ui/circular-progress";
import { useUpdateTaskAcceptanceCriteria } from "@/hooks/mutations/task/use-update-task-acceptance-criteria";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { cn } from "@/lib/cn";
import { toast } from "@/lib/toast";
import type { TaskAcceptanceCriterion } from "@/types/task";
import { SectionHeader } from "./sections/section-header";

type TaskAcceptanceCriteriaProps = {
  taskId: string;
  items: readonly TaskAcceptanceCriterion[];
  compact?: boolean;
  autoFocusInput?: boolean;
};

function createCriterionId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID().slice(0, 12);
  }
  return `ac_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function TaskAcceptanceCriteria({
  taskId,
  items,
  compact = false,
  autoFocusInput = false,
}: TaskAcceptanceCriteriaProps) {
  const { t } = useTranslation();
  const { canUpdateTasks } = useWorkspacePermission();
  const canEdit = canUpdateTasks();
  const { mutateAsync: saveCriteria, isPending } =
    useUpdateTaskAcceptanceCriteria();
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocusInput) {
      inputRef.current?.focus();
    }
  }, [autoFocusInput]);

  const checkedCount = items.filter((item) => item.checked).length;

  const persist = async (next: TaskAcceptanceCriterion[]) => {
    try {
      await saveCriteria({ taskId, acceptanceCriteria: next });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("tasks:acceptanceCriteria.saveError"),
      );
    }
  };

  const handleToggle = (id: string) => {
    if (!canEdit) return;
    const next = items.map((item) =>
      item.id === id ? { ...item, checked: !item.checked } : item,
    );
    void persist(next);
  };

  const handleRemove = (id: string) => {
    if (!canEdit) return;
    const next = items.filter((item) => item.id !== id);
    void persist(next);
  };

  const handleAdd = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.trim();
    if (!canEdit || !text) return;
    const next: TaskAcceptanceCriterion[] = [
      ...items,
      { id: createCriterionId(), text, checked: false },
    ];
    setDraft("");
    void persist(next);
    inputRef.current?.focus();
  };

  if (compact && items.length === 0) {
    return null;
  }

  return (
    <section
      data-task-acceptance-criteria="true"
      className={cn(
        "flex flex-col gap-1.5",
        compact && "border-border/60 border-t pt-5",
      )}
    >
      {compact ? (
        <div className="flex items-center gap-2">
          <h3 className="flex items-center gap-1.5 font-medium text-muted-foreground text-xs">
            <ShieldCheck
              aria-hidden="true"
              className="size-3.5 text-emerald-600 dark:text-emerald-400"
            />
            {t("tasks:acceptanceCriteria.title")}
          </h3>
          {items.length > 0 && (
            <span className="flex items-center gap-1.5 text-muted-foreground text-xs tabular-nums">
              <CircularProgress
                completed={checkedCount}
                total={items.length}
                size={13}
              />
              {checkedCount}/{items.length}
            </span>
          )}
        </div>
      ) : (
        <SectionHeader
          title={
            <span className="flex items-center gap-1.5">
              <ShieldCheck
                aria-hidden="true"
                className="size-3.5 text-emerald-600 dark:text-emerald-400"
              />
              {t("tasks:acceptanceCriteria.title")}
            </span>
          }
          meta={
            items.length > 0 && (
              <span className="flex items-center gap-1.5 text-muted-foreground text-xs tabular-nums">
                <CircularProgress
                  completed={checkedCount}
                  total={items.length}
                  size={14}
                />
                {checkedCount}/{items.length}
              </span>
            )
          }
        />
      )}

      {items.length > 0 && (
        <ul className="flex flex-col gap-0.5">
          {items.map((item) => (
            <li
              key={item.id}
              className="group flex items-start gap-2 rounded-[6px] px-1.5 py-1 hover:bg-accent/45"
            >
              <button
                type="button"
                disabled={!canEdit}
                aria-label={item.text}
                aria-pressed={item.checked}
                onClick={() => handleToggle(item.id)}
                className={cn(
                  "mt-0.5 flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-[4px] border transition-colors disabled:cursor-default",
                  item.checked
                    ? "border-emerald-500/80 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    : "border-border text-transparent hover:border-foreground/40",
                )}
              >
                <Check aria-hidden="true" className="size-2.5" />
              </button>
              <span
                className={cn(
                  "min-w-0 flex-1 text-[13px] leading-5",
                  item.checked
                    ? "text-muted-foreground line-through"
                    : "text-foreground/90",
                )}
              >
                {item.text}
              </span>
              {canEdit && (
                <button
                  type="button"
                  aria-label={t("tasks:acceptanceCriteria.remove")}
                  title={t("tasks:acceptanceCriteria.remove")}
                  disabled={isPending}
                  onClick={() => handleRemove(item.id)}
                  className="flex size-5 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground opacity-0 outline-none transition-opacity hover:bg-accent hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
                >
                  <X aria-hidden="true" className="size-3" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {canEdit && !compact && (
        <form
          onSubmit={handleAdd}
          className="flex items-center gap-2 px-1.5 py-1"
        >
          <Plus
            aria-hidden="true"
            className="size-3.5 shrink-0 text-muted-foreground/70"
          />
          <input
            ref={inputRef}
            type="text"
            value={draft}
            maxLength={300}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={t("tasks:acceptanceCriteria.placeholder")}
            aria-label={t("tasks:acceptanceCriteria.placeholder")}
            className="min-w-0 flex-1 bg-transparent text-[13px] text-foreground placeholder:text-muted-foreground/65 outline-none"
          />
        </form>
      )}
    </section>
  );
}
