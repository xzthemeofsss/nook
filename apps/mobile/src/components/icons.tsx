import {
  Archive,
  BookOpen,
  Bookmark,
  Bot,
  Box,
  Boxes,
  Briefcase,
  Bug,
  Building2,
  Calendar,
  Camera,
  Circle,
  CircleCheck,
  CircleDashed,
  CircleDot,
  CircleX,
  CircuitBoard,
  Cloud,
  Code,
  Coffee,
  Cog,
  Compass,
  Cpu,
  Database,
  FileText,
  Flag,
  Flame,
  FlaskConical,
  Folder,
  FolderKanban,
  GitBranch,
  Globe,
  GraduationCap,
  Hammer,
  Heart,
  Home,
  Image,
  Inbox,
  Layers,
  Layout,
  Leaf,
  Lightbulb,
  Link2,
  List,
  type LucideIcon,
  MapPin,
  Megaphone,
  MessageSquare,
  Minus,
  Music,
  NotebookPen,
  Package,
  Palette,
  PenTool,
  Phone,
  PieChart,
  Puzzle,
  Radio,
  Rocket,
  ScrollText,
  Search,
  Settings,
  Share2,
  Shield,
  ShoppingBag,
  Smartphone,
  Smile,
  Sparkles,
  Star,
  Table,
  Tags,
  Target,
  Terminal,
  ThumbsUp,
  Timer,
  Trash2,
  Trophy,
  Tv2,
  User,
  Users,
  Video,
  Wallet,
  Wand2,
  Watch,
  Wrench,
  Zap,
} from "lucide-react-native";
import { Image as ExpoImage } from "expo-image";
import { Text } from "react-native";
import Svg, { Circle as SvgCircle, G, Path } from "react-native-svg";

import { resolveUrl } from "@/lib/api/client";
import { useSession } from "@/lib/session";
import { useColors } from "@/theme";

/**
 * The icon names Kaneo stores on projects and workflow columns (`project.icon`, `column.icon`),
 * mapped to the same lucide icons the web app renders.
 */
const NAMED_ICONS: Record<string, LucideIcon> = {
  Layout,
  Inbox,
  Briefcase,
  FolderKanban,
  Target,
  Rocket,
  Sparkles,
  Bot,
  Code,
  NotebookPen,
  BookOpen,
  Home,
  Globe,
  Compass,
  Flame,
  Zap,
  Box,
  Boxes,
  Bookmark,
  Bug,
  Building2,
  Calendar,
  Camera,
  CircuitBoard,
  Cloud,
  Coffee,
  Cog,
  Cpu,
  Database,
  FileText,
  Flag,
  FlaskConical,
  Folder,
  GitBranch,
  GraduationCap,
  Hammer,
  Heart,
  Image,
  Layers,
  Leaf,
  Lightbulb,
  Link2,
  List,
  MapPin,
  Megaphone,
  MessageSquare,
  Music,
  Package,
  Palette,
  PenTool,
  Phone,
  PieChart,
  Puzzle,
  Radio,
  ScrollText,
  Search,
  Settings,
  Share2,
  Shield,
  ShoppingBag,
  Smartphone,
  Smile,
  Star,
  Table,
  Tags,
  Terminal,
  ThumbsUp,
  Timer,
  Tool: PenTool,
  Trash2,
  Trophy,
  Tv2,
  User,
  Users,
  Video,
  Wallet,
  Wand2,
  Watch,
  Wrench,
  Circle,
  CircleDot,
  CircleDashed,
  CircleX,
  CheckCircle2: CircleCheck,
  Archive,
};

const PROJECT_ICON_COLOR_HEX: Record<string, string> = {
  slate: "#64748b",
  red: "#ef4444",
  orange: "#f97316",
  amber: "#f59e0b",
  green: "#22c55e",
  emerald: "#10b981",
  cyan: "#06b6d4",
  blue: "#3b82f6",
  indigo: "#6366f1",
  violet: "#8b5cf6",
  pink: "#ec4899",
  rose: "#f43f5e",
};

const EMOJI_PATTERN =
  /\p{Extended_Pictographic}|\u20E3|\p{Regional_Indicator}{2}/u;

/** Kaneo's default icon for each built-in column slug. */
const STATUS_ICONS: Record<string, string> = {
  backlog: "CircleDashed",
  "to-do": "Circle",
  "in-progress": "CircleDot",
  "in-review": "Search",
  done: "CheckCircle2",
  canceled: "CircleX",
  archived: "Archive",
  planned: "CircleDashed",
};

/**
 * A workflow column's icon, resolved like the web app: the column's own icon, then the default for
 * its slug, then a check for final columns and a plain circle for the rest. Always muted; Kaneo keeps
 * status monochrome and saves color for priority, due dates and labels.
 */
export function StatusIcon({
  status,
  icon,
  isFinal,
  size = 16,
  color,
}: {
  status: string;
  icon?: string | null;
  isFinal?: boolean;
  size?: number;
  color?: string;
}) {
  const c = useColors();
  const name = icon || STATUS_ICONS[status];
  const Icon = (name && NAMED_ICONS[name]) || (isFinal ? CircleCheck : Circle);
  return <Icon size={size} color={color ?? c.muted} strokeWidth={2} />;
}

/** A project's icon (`project.icon`), supporting built-in icons, `Icon:color`, emojis, and uploaded images. */
export function ProjectIcon({
  name,
  size = 16,
  color,
}: {
  name?: string | null;
  size?: number;
  color?: string;
}) {
  const c = useColors();
  const session = useSession();
  const trimmed = name?.trim() ?? "";

  if (trimmed) {
    if (trimmed.startsWith("/api/project/icon/")) {
      const uri = session ? resolveUrl(session.serverUrl, trimmed) : null;
      if (uri) {
        return (
          <ExpoImage
            source={{ uri }}
            style={{
              width: size,
              height: size,
              borderRadius: Math.max(3, Math.round(size * 0.25)),
            }}
            contentFit="cover"
          />
        );
      }
    }

    const emojiCandidate = trimmed.startsWith("emoji:")
      ? trimmed.slice("emoji:".length).trim()
      : trimmed;
    const colonIndex = trimmed.indexOf(":");
    if (colonIndex > 0 && !trimmed.startsWith("emoji:")) {
      const iconName = trimmed.slice(0, colonIndex);
      const colorKey = trimmed.slice(colonIndex + 1);
      const Icon = NAMED_ICONS[iconName];
      const tint = PROJECT_ICON_COLOR_HEX[colorKey];
      if (Icon && tint) {
        return <Icon size={size} color={tint} strokeWidth={2} />;
      }
    }

    if (NAMED_ICONS[trimmed]) {
      const Icon = NAMED_ICONS[trimmed];
      return <Icon size={size} color={color ?? c.muted} strokeWidth={2} />;
    }

    if (emojiCandidate.length <= 32 && EMOJI_PATTERN.test(emojiCandidate)) {
      return (
        <Text
          style={{
            fontSize: Math.max(12, size - 1),
            lineHeight: size + 2,
            width: size,
            textAlign: "center",
          }}
        >
          {emojiCandidate}
        </Text>
      );
    }
  }

  return <Layout size={size} color={color ?? c.muted} strokeWidth={2} />;
}

const PRIORITY_MARKS: Record<string, number> = {
  low: 1,
  medium: 2,
  high: 3,
  urgent: 3,
};

export function PriorityIcon({
  priority,
  size = 14,
}: {
  priority?: string | null;
  size?: number;
}) {
  const c = useColors();
  const filled = (priority && PRIORITY_MARKS[priority]) || 0;
  if (!filled) return <Minus size={size} color={c.muted} strokeWidth={2} />;
  const tint =
    priority === "urgent"
      ? c.priorityUrgent
      : priority === "high"
        ? c.priorityHigh
        : priority === "medium"
          ? c.priorityMedium
          : c.priorityLow;
  return (
    <Svg width={size} height={size} viewBox="0 0 14 14">
      {[3, 7, 11].map((x, i) => {
        const color = i < filled ? tint : c.priorityEmpty;
        return (
          <G key={x}>
            <Path
              d={`M${x} 2.5v5.5`}
              stroke={color}
              strokeWidth={1.7}
              strokeLinecap="round"
            />
            <SvgCircle cx={x} cy={11} r={1} fill={color} />
          </G>
        );
      })}
    </Svg>
  );
}
