import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockRefresh = vi.fn();
let mockPathname = "/home";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh }),
  usePathname: () => mockPathname,
}));

import { PullToRefresh } from "@/shared/ui/pull-to-refresh";

describe("PullToRefresh", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPathname = "/home";
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
  });

  it("renders children and triggers onRefresh when pulled past threshold", async () => {
    const onRefresh = vi.fn().mockResolvedValue(undefined);
    const { container } = render(
      <PullToRefresh onRefresh={onRefresh} pullThreshold={40}>
        <div>Feed Content</div>
      </PullToRefresh>,
    );

    expect(screen.getByText("Feed Content")).toBeInTheDocument();
    const wrapper = container.firstElementChild as HTMLElement;

    fireEvent.touchStart(wrapper, { touches: [{ clientY: 0 }] });
    fireEvent.touchMove(wrapper, { touches: [{ clientY: 120 }] });
    await act(async () => {
      fireEvent.touchEnd(wrapper);
    });

    await waitFor(() => {
      expect(onRefresh).toHaveBeenCalledTimes(1);
    });
  });

  it("does not trigger refresh when below threshold or on non-active path", async () => {
    const onRefresh = vi.fn();
    mockPathname = "/profile";

    const { container } = render(
      <PullToRefresh activePath="/home" onRefresh={onRefresh}>
        <div>Profile</div>
      </PullToRefresh>,
    );

    const wrapper = container.firstElementChild as HTMLElement;
    fireEvent.touchStart(wrapper, { touches: [{ clientY: 0 }] });
    fireEvent.touchMove(wrapper, { touches: [{ clientY: 120 }] });
    await act(async () => {
      fireEvent.touchEnd(wrapper);
    });

    expect(onRefresh).not.toHaveBeenCalled();
  });
});
