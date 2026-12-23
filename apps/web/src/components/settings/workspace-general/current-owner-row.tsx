import { useTranslation } from "react-i18next";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { getInitials } from "@/lib/get-initials";

type CurrentOwnerRowProps = {
  name: string;
  email: string;
  image?: string | null;
};

export function CurrentOwnerRow({ name, email, image }: CurrentOwnerRowProps) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center min-h-15 gap-3 px-4 py-3">
      <Avatar className="size-8">
        <AvatarImage src={image ?? ""} alt="" />
        <AvatarFallback className="border border-border/30 text-xs font-medium">
          {getInitials(name || email)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="truncate text-[13px] font-medium text-subtle">
          {name || email}
        </p>
        <p className="truncate text-xs text-muted-foreground">{email}</p>
      </div>
      <Badge variant="outline" className="shrink-0">
        {t("team:roles.owner")}
      </Badge>
    </div>
  );
}
