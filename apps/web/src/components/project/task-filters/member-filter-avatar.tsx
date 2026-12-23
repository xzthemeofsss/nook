import { Bot } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { getInitials } from "@/lib/get-initials";

export function MemberFilterAvatar({
  name,
  image,
  isAgent = false,
}: {
  name?: string | null;
  image?: string | null;
  isAgent?: boolean;
}) {
  return (
    <Avatar className="size-4">
      <AvatarImage src={image ?? ""} alt="" />
      <AvatarFallback
        className={
          isAgent
            ? "border border-violet-500/30 bg-violet-500/15 text-violet-700 dark:text-violet-300"
            : "border border-border/30 text-[8px] font-medium"
        }
      >
        {isAgent ? (
          <Bot className="size-2.5" aria-hidden="true" />
        ) : (
          getInitials(name)
        )}
      </AvatarFallback>
    </Avatar>
  );
}
