type CardSurfaceState = {
  isDragging: boolean;
  isSelected: boolean;
  isCompleted: boolean;
};

// Resting cards follow Linear: no visible border, a hairline ring plus a soft
// drop shadow, and the raised muted surface in dark mode. Only one surface
// applies at a time so the dark-mode override never masks selection.
export function cardSurfaceClass({
  isDragging,
  isSelected,
  isCompleted,
}: CardSurfaceState) {
  if (isDragging) {
    return "border-board-card-border-hover bg-board-card shadow-[0_8px_24px_rgb(0_0_0/0.12)] dark:bg-muted";
  }
  if (isSelected) {
    return "border-board-card-selected-border bg-board-card-selected";
  }
  if (isCompleted) {
    return "border-board-card-done-border bg-board-card-done";
  }
  return "border-transparent bg-board-card shadow-[0_0_0_1px_rgb(0_0_0/0.03),0_3px_6px_-2px_rgb(0_0_0/0.02),0_1px_1px_rgb(0_0_0/0.04)] dark:bg-muted dark:shadow-[0_0_0_1px_rgb(255_255_255/0.05),0_0.5px_1px_1px_rgb(0_0_0/0.3)]";
}
