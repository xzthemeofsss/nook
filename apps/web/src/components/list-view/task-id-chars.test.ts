import { describe, expect, it } from "vite-plus/test";
import { taskIdChars } from "./task-id-chars";

describe("taskIdChars", () => {
  it("measures the widest slug and task number", () => {
    expect(
      taskIdChars({
        slug: "NOK",
        columns: [
          { tasks: [{ number: 9 }, { number: 12 }] },
          { tasks: [{ number: 104 }] },
        ],
      } as never),
    ).toBe(7);
  });

  it("falls back to a single digit for empty projects", () => {
    expect(taskIdChars({ slug: "AB", columns: [] } as never)).toBe(4);
  });
});
