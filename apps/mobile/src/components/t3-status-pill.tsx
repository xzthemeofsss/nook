import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { T3CodeWordmark } from "@/components/nook-icons";
import { Txt } from "@/components/text";
import { Touch } from "@/components/ui";
import {
  normalizeT3Status,
  t3StatusMeta,
  type T3StatusTone,
} from "@/lib/t3-code";
import { useColors, type Palette } from "@/theme";

function toneColors(
  tone: T3StatusTone,
  c: Palette,
): { bg: string; fg: string; border: string } {
  switch (tone) {
    case "info":
      return { bg: c.mentionBg, fg: c.infoFg, border: c.mentionBorder };
    case "warning":
      return {
        bg: `${c.warning}1F`,
        fg: c.warningFg,
        border: `${c.warning}4D`,
      };
    case "success":
      return { bg: c.successSoft, fg: c.successFg, border: `${c.success}4D` };
    case "danger":
      return { bg: c.dangerSoft, fg: c.danger, border: c.dangerBorder };
    case "neutral":
      return { bg: c.fill, fg: c.muted, border: c.hairline };
  }
}

export function T3StatusPill({
  status,
  machineName,
  showMark = false,
  compact = false,
  onPress,
}: {
  status: string | null | undefined;
  machineName?: string | null;
  showMark?: boolean;
  compact?: boolean;
  onPress?: () => void;
}) {
  const { t } = useTranslation(["mobile"]);
  const c = useColors();
  const normalized = normalizeT3Status(status);
  const colors = toneColors(t3StatusMeta(normalized).tone, c);
  const label = t(`mobile:taskDetail.t3Code.statuses.${normalized}`);
  const machine = machineName?.trim();

  const content = (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        height: compact ? 20 : 24,
        paddingHorizontal: compact ? 6 : 8,
        borderRadius: 999,
        backgroundColor: colors.bg,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      {showMark ? (
        <T3CodeWordmark height={compact ? 8 : 9} color={colors.fg} />
      ) : null}
      <Txt
        variant={compact ? "micro" : "caption"}
        weight="medium"
        color={colors.fg}
        numberOfLines={1}
      >
        {machine ? `${label} · ${machine}` : label}
      </Txt>
    </View>
  );

  if (onPress) {
    return (
      <Touch onPress={onPress} hitSlop={6}>
        {content}
      </Touch>
    );
  }
  return content;
}
