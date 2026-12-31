import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { LinkifiedText } from "./linkified-text";

afterEach(cleanup);

describe("LinkifiedText", () => {
  it("renders plain text without extra wrappers when no external links exist", () => {
    const { container } = render(
      <div data-testid="wrapper">
        <LinkifiedText text="Fix task-title.tsx for v1.2.3" />
      </div>,
    );

    const wrapper = container.querySelector('[data-testid="wrapper"]')!;
    expect(wrapper.childNodes).toHaveLength(1);
    expect(wrapper.textContent).toBe("Fix task-title.tsx for v1.2.3");
    expect(wrapper.querySelector("a")).toBeNull();
  });

  it("renders clickable external links with target, rel, title, and CJK boundaries", () => {
    render(
      <LinkifiedText text="参考https://example.com/docs查看，以及看www.github.com/org/repo。" />,
    );

    const docsLink = screen.getByRole("link", {
      name: "https://example.com/docs",
    });
    expect(docsLink).toHaveAttribute("href", "https://example.com/docs");
    expect(docsLink).toHaveAttribute("target", "_blank");
    expect(docsLink).toHaveAttribute("rel", "noopener noreferrer");
    expect(docsLink).toHaveAttribute("title", "https://example.com/docs");

    const wwwLink = screen.getByRole("link", {
      name: "www.github.com/org/repo",
    });
    expect(wwwLink).toHaveAttribute("href", "https://www.github.com/org/repo");
    expect(wwwLink).toHaveAttribute("target", "_blank");
    expect(wwwLink).toHaveAttribute("rel", "noopener noreferrer");
    expect(wwwLink).toHaveAttribute("title", "https://www.github.com/org/repo");
  });

  it("stops pointer, touch, click, and keydown propagation when stopPropagation is enabled", () => {
    const onClick = vi.fn();
    const onPointerDown = vi.fn();
    const onTouchStart = vi.fn();
    const onKeyDown = vi.fn();

    render(
      <div
        role="button"
        tabIndex={0}
        onClick={onClick}
        onPointerDown={onPointerDown}
        onTouchStart={onTouchStart}
        onKeyDown={onKeyDown}
      >
        <LinkifiedText
          text="See https://example.com/docs"
          stopPropagation
          linkClassName="custom-link"
        />
      </div>,
    );

    const link = screen.getByRole("link", { name: "https://example.com/docs" });
    expect(link).toHaveClass("custom-link");

    fireEvent.pointerDown(link);
    fireEvent.touchStart(link);
    fireEvent.click(link);
    fireEvent.keyDown(link, { key: "Enter" });

    expect(onPointerDown).not.toHaveBeenCalled();
    expect(onTouchStart).not.toHaveBeenCalled();
    expect(onClick).not.toHaveBeenCalled();
    expect(onKeyDown).not.toHaveBeenCalled();
  });
});
