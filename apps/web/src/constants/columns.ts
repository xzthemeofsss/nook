import { Check, Circle, CircleDashed, CircleDot, CircleX } from "lucide-react";

export const DEFAULT_COLUMNS = [
  { id: "backlog", name: "Backlog", icon: CircleDashed },
  { id: "to-do", name: "To Do", icon: Circle },
  { id: "in-progress", name: "In Progress", icon: CircleDot },
  { id: "done", name: "Done", icon: Check },
  { id: "canceled", name: "Canceled", icon: CircleX },
] as const;
