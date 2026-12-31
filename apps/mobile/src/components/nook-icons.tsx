import Svg, { G, Path, Rect } from "react-native-svg";

import type { AgentKind } from "@/lib/api/types";
import { useColors } from "@/theme";

const T3_CODE_WORDMARK_PATH =
  "M33.4509 93V47.56H15.5309V37H64.3309V47.56H46.4109V93H33.4509ZM86.7253 93.96C82.832 93.96 78.9653 93.4533 75.1253 92.44C71.2853 91.3733 68.032 89.88 65.3653 87.96L70.4053 78.04C72.5386 79.5867 75.0186 80.8133 77.8453 81.72C80.672 82.6267 83.5253 83.08 86.4053 83.08C89.6586 83.08 92.2186 82.44 94.0853 81.16C95.952 79.88 96.8853 78.12 96.8853 75.88C96.8853 73.7467 96.0586 72.0667 94.4053 70.84C92.752 69.6133 90.0853 69 86.4053 69H80.4853V60.44L96.0853 42.76L97.5253 47.4H68.1653V37H107.365V45.4L91.8453 63.08L85.2853 59.32H89.0453C95.9253 59.32 101.125 60.8667 104.645 63.96C108.165 67.0533 109.925 71.0267 109.925 75.88C109.925 79.0267 109.099 81.9867 107.445 84.76C105.792 87.48 103.259 89.6933 99.8453 91.4C96.432 93.1067 92.0586 93.96 86.7253 93.96Z";

export function T3CodeWordmark({
  height = 10,
  color,
}: {
  height?: number;
  color?: string;
}) {
  const c = useColors();
  const fill = color ?? c.ink2;
  const width = Math.round((height * 98.5) / 61);
  return (
    <Svg width={width} height={height} viewBox="13.5 35 98.5 61">
      <Path d={T3_CODE_WORDMARK_PATH} fill={fill} />
    </Svg>
  );
}

export function T3CodeIcon({
  size = 15,
  color,
}: {
  size?: number;
  color?: string;
}) {
  const c = useColors();
  const tint = color ?? c.muted;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect
        x={2.25}
        y={2.25}
        width={19.5}
        height={19.5}
        rx={5}
        fill="none"
        stroke={tint}
        strokeWidth={1.65}
      />
      <G transform="translate(2.70 2.29) scale(0.1483)">
        <Path d={T3_CODE_WORDMARK_PATH} fill={tint} />
      </G>
    </Svg>
  );
}

export function AgentKindIcon({
  kind,
  size = 12,
  color,
}: {
  kind: AgentKind;
  size?: number;
  color?: string;
}) {
  const c = useColors();
  const tint = color ?? c.muted;
  switch (kind) {
    case "t3":
      return (
        <T3CodeWordmark
          height={Math.max(8, Math.round(size * 0.78))}
          color={tint}
        />
      );
    case "alma":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path
            d="M12 3.2L14.4 9.6L20.8 12L14.4 14.4L12 20.8L9.6 14.4L3.2 12L9.6 9.6L12 3.2Z"
            fill="none"
            stroke={tint}
            strokeWidth={2.1}
            strokeLinejoin="round"
          />
        </Svg>
      );
    case "codex":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path
            d="M8.5 7.5L4 12L8.5 16.5M15.5 7.5L20 12L15.5 16.5M13.5 5.5L10.5 18.5"
            fill="none"
            stroke={tint}
            strokeWidth={2.1}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
    case "pi":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path
            d="M5 7.5H19M9 7.5V17.5M15 7.5V15.5C15 16.8 15.8 17.5 17 17.5H18"
            fill="none"
            stroke={tint}
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
  }
}
