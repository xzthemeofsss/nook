import { Bot } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { AgentKindIcon } from "@/components/nook-icons";
import { Txt } from "@/components/text";
import { agentKindLabel, normalizeAgentKind } from "@/lib/agent";
import type { AgentKind } from "@/lib/api/types";
import { useColors } from "@/theme";

export function AgentBadge({
  kind,
  compact = false,
}: {
  kind?: AgentKind | string | null;
  compact?: boolean;
}) {
  const { t } = useTranslation(["mobile"]);
  const c = useColors();
  const normalized = normalizeAgentKind(kind);
  const label = agentKindLabel(normalized) ?? t("mobile:meta.role.agent");

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        height: compact ? 18 : 20,
        paddingHorizontal: compact ? 5 : 6,
        borderRadius: 999,
        backgroundColor: c.fill,
        borderWidth: 1,
        borderColor: c.hairline,
      }}
    >
      {normalized ? (
        <AgentKindIcon
          kind={normalized}
          size={compact ? 10 : 11}
          color={c.ink2}
        />
      ) : (
        <Bot size={compact ? 10 : 11} color={c.ink2} strokeWidth={2} />
      )}
      {!compact ? (
        <Txt variant="micro" weight="medium" tone="ink2">
          {label}
        </Txt>
      ) : null}
    </View>
  );
}
