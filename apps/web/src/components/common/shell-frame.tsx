import { cn } from "@/lib/cn";
import { useUserPreferencesStore } from "@/store/user-preferences";

export function ShellFrame() {
  const sidebarOpen = useUserPreferencesStore(
    (state) => state.sidebarDefaultOpen,
  );

  return (
    <div aria-hidden="true" className="flex h-svh w-full bg-sidebar">
      {sidebarOpen ? (
        <div className="hidden w-(--shell-sidebar-width) shrink-0 md:block" />
      ) : null}
      <div
        className={cn(
          "m-1.5 flex-1 rounded-[10px] border border-canvas-border bg-canvas md:m-2 md:mt-10 md:rounded-xl md:shadow-canvas",
          sidebarOpen && "md:ms-0",
        )}
      />
    </div>
  );
}
