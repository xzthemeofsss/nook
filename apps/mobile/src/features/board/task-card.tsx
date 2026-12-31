import { useTranslation } from "react-i18next";
import { CalendarDays, Cpu, ListTree } from "lucide-react-native";
import { View } from "react-native";

import { AgentBadge } from "@/components/agent-badge";
import { Avatar } from "@/components/avatar";
import { PriorityIcon } from "@/components/icons";
import { T3StatusPill } from "@/components/t3-status-pill";
import { Txt } from "@/components/text";
import { LabelTag, Touch } from "@/components/ui";
import { normalizeAgentKind, normalizeExecutionMachine } from "@/lib/agent";
import type { BoardTask } from "@/lib/api/types";
import { daysOverdue, formatDate, isOverdue, ticketId } from "@/lib/format";
import { primaryT3Link } from "@/lib/t3-code";
import { useColors } from "@/theme";

/** The web board card: mono ID, title, label dots, a meta row; overdue cards get a red ring. */
export function TaskCard({
  task,
  projectSlug,
  isFinal = false,
  onPress,
  onLongPress,
}: {
  task: BoardTask;
  projectSlug?: string;
  isFinal?: boolean;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const { t } = useTranslation(["mobile"]);
  const c = useColors();
  const overdue = !isFinal && isOverdue(task.dueDate);
  const late = overdue ? daysOverdue(task.dueDate) : 0;
  const subtasks = task.subtaskCounts?.total
    ? `${task.subtaskCounts.completed ?? 0}/${task.subtaskCounts.total}`
    : null;
  const t3Link = primaryT3Link(task.t3CodeLinks);
  const agentKind = normalizeAgentKind(task.assigneeAgentKind);
  const machine = normalizeExecutionMachine(
    t3Link?.machineName ?? task.executionMachine,
  );
  const hasMeta =
    (task.priority && task.priority !== "no-priority") ||
    task.dueDate ||
    subtasks ||
    t3Link ||
    machine;
  return (
    <Touch
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
      style={{
        gap: 10,
        padding: 14,
        borderRadius: 10,
        backgroundColor: c.card,
        borderWidth: 1,
        borderColor: overdue ? c.dangerRing : c.hairline,
        ...(overdue
          ? {
              shadowColor: c.dangerRing,
              shadowOpacity: 0.25,
              shadowRadius: 3,
              shadowOffset: { width: 0, height: 0 },
            }
          : {
              shadowColor: "#000",
              shadowOpacity: 0.04,
              shadowRadius: 1,
              shadowOffset: { width: 0, height: 1 },
            }),
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          minHeight: 22,
        }}
      >
        <Txt variant="mono" tone="muted">
          {ticketId(projectSlug, task.number)}
        </Txt>
        {task.assigneeName ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            {agentKind ? <AgentBadge kind={agentKind} compact /> : null}
            <Avatar
              name={task.assigneeName}
              image={task.assigneeImage}
              size={22}
            />
          </View>
        ) : null}
      </View>
      <Txt variant="card" color={c.ink}>
        {task.title}
      </Txt>
      {task.labels?.length ? (
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            columnGap: 12,
            rowGap: 4,
          }}
        >
          {task.labels.map((l) => (
            <LabelTag key={l.id} name={l.name} color={l.color} />
          ))}
        </View>
      ) : null}
      {hasMeta ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            flexWrap: "wrap",
            columnGap: 12,
            rowGap: 6,
            paddingTop: 2,
          }}
        >
          {task.priority && task.priority !== "no-priority" ? (
            <PriorityIcon priority={task.priority} />
          ) : null}
          {t3Link ? (
            <T3StatusPill
              status={t3Link.t3Status}
              machineName={machine}
              showMark
              compact
            />
          ) : machine ? (
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
            >
              <Cpu size={12} color={c.muted} strokeWidth={2} />
              <Txt variant="mono" tone="muted">
                {machine}
              </Txt>
            </View>
          ) : null}
          {subtasks ? (
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
            >
              <ListTree size={14} color={c.muted} strokeWidth={2} />
              <Txt variant="caption" tone="muted">
                {subtasks}
              </Txt>
            </View>
          ) : null}
          {task.dueDate ? (
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
            >
              <CalendarDays
                size={14}
                color={overdue ? c.danger : c.muted}
                strokeWidth={2}
              />
              <Txt
                variant="caption"
                weight={overdue ? "medium" : "regular"}
                color={overdue ? c.danger : c.muted}
              >
                {overdue
                  ? t("mobile:board.dueDateOverdue", {
                      date: formatDate(task.dueDate),
                      count: late,
                    })
                  : formatDate(task.dueDate)}
              </Txt>
            </View>
          ) : null}
        </View>
      ) : null}
    </Touch>
  );
}
