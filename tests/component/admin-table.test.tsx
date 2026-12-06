import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AdminTable } from "@/features/admin/ui/admin-table";

import { renderWithIntl } from "../support/intl";

class IntersectionObserverMock {
  static instances: IntersectionObserverMock[] = [];

  readonly disconnect = vi.fn();
  readonly observe = vi.fn();
  readonly takeRecords = vi.fn(() => []);
  readonly unobserve = vi.fn();

  constructor(private readonly callback: IntersectionObserverCallback) {
    IntersectionObserverMock.instances.push(this);
  }

  trigger(isIntersecting: boolean) {
    this.callback(
      [{ isIntersecting } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    );
  }
}

afterEach(() => {
  cleanup();
  IntersectionObserverMock.instances = [];
  vi.unstubAllGlobals();
});

describe("AdminTable infinite scroll", () => {
  it("waits for the sentinel to leave and re-enter before loading another page", () => {
    expect.assertions(3);
    vi.stubGlobal("IntersectionObserver", IntersectionObserverMock);
    const fetchNextPage = vi.fn();
    const columns = [{ header: "Name", cell: (item: { name: string }) => item.name }];
    const props = {
      columns,
      data: [{ id: "user-1", name: "Ari" }],
      keyExtractor: (item: { id: string }) => item.id,
      fetchNextPage,
      hasNextPage: true,
    };

    const { rerender } = renderWithIntl(<AdminTable {...props} />);
    const observer = IntersectionObserverMock.instances[0];

    observer.trigger(true);
    expect(fetchNextPage).toHaveBeenCalledOnce();

    rerender(<AdminTable {...props} isFetchingNextPage />);
    rerender(<AdminTable {...props} />);
    const currentObserver = IntersectionObserverMock.instances.at(-1);
    if (!currentObserver) {
      throw new Error("Expected an observer after the page load completes");
    }
    currentObserver.trigger(true);
    expect(fetchNextPage).toHaveBeenCalledOnce();

    currentObserver.trigger(false);
    currentObserver.trigger(true);
    expect(fetchNextPage).toHaveBeenCalledTimes(2);
  });
});
