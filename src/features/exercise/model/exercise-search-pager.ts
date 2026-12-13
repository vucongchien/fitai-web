import {
  EMPTY_FILTERS,
  type ExerciseFilters,
  type ExercisePage,
  type ExerciseSummary,
} from "@/features/exercise/domain/exercise";

export type FetchExercisePage = (filters: ExerciseFilters, offset: number) => Promise<ExercisePage>;

export interface ExerciseSearchState {
  filters: ExerciseFilters;
  items: ExerciseSummary[];
  /** Every match on the server; `items` holds the pages loaded so far. */
  total: number;
  hasMore: boolean;
  isLoading: boolean;
  isLoadingMore: boolean;
  hasLoaded: boolean;
  error: boolean;
  loadMoreError: boolean;
}

export const INITIAL_SEARCH_STATE: ExerciseSearchState = {
  filters: EMPTY_FILTERS,
  items: [],
  total: 0,
  hasMore: false,
  isLoading: false,
  isLoadingMore: false,
  hasLoaded: false,
  error: false,
  loadMoreError: false,
};

// Server-side paged search; a new search bumps the generation so stale pages are dropped.
export class ExerciseSearchPager {
  private state: ExerciseSearchState;
  private generation = 0;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private listeners = new Set<() => void>();

  constructor(
    private readonly fetchPage: FetchExercisePage,
    initial?: { filters: ExerciseFilters; page: ExercisePage },
  ) {
    this.state = initial
      ? withPage(
          { ...INITIAL_SEARCH_STATE, filters: initial.filters },
          initial.page.items,
          initial.page,
        )
      : INITIAL_SEARCH_STATE;
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = () => this.state;

  search = (filters: ExerciseFilters, options?: { debounceMs?: number }) => {
    this.cancelDebounce();
    const generation = ++this.generation;
    this.setState({
      ...this.state,
      filters,
      isLoading: true,
      isLoadingMore: false,
      error: false,
      loadMoreError: false,
    });

    const debounceMs = options?.debounceMs ?? 0;
    if (debounceMs > 0) {
      this.debounceTimer = setTimeout(() => {
        this.debounceTimer = null;
        void this.runSearch(filters, generation);
      }, debounceMs);
      return;
    }
    void this.runSearch(filters, generation);
  };

  loadMore = () => {
    const { hasMore, isLoading, isLoadingMore, filters, items } = this.state;
    if (!hasMore || isLoading || isLoadingMore) {
      return;
    }
    const generation = this.generation;
    this.setState({ ...this.state, isLoadingMore: true, loadMoreError: false });
    void this.runLoadMore(filters, items.length, generation);
  };

  /** Shows a page already in hand (e.g. the server-rendered first page) without a request. */
  show = (filters: ExerciseFilters, page: ExercisePage) => {
    this.cancelDebounce();
    this.generation += 1;
    this.setState(withPage({ ...INITIAL_SEARCH_STATE, filters }, page.items, page));
  };

  /** Drops pending and in-flight requests but keeps what is on screen. */
  cancel = () => {
    this.cancelDebounce();
    this.generation += 1;
    if (this.state.isLoading || this.state.isLoadingMore) {
      this.setState({ ...this.state, isLoading: false, isLoadingMore: false });
    }
  };

  reset = () => {
    this.cancelDebounce();
    this.generation += 1;
    this.setState(INITIAL_SEARCH_STATE);
  };

  private async runSearch(filters: ExerciseFilters, generation: number) {
    try {
      const page = await this.fetchPage(filters, 0);
      if (generation === this.generation) {
        this.setState(withPage({ ...this.state, isLoading: false }, page.items, page));
      }
    } catch {
      if (generation === this.generation) {
        this.setState({
          ...this.state,
          items: [],
          total: 0,
          hasMore: false,
          isLoading: false,
          hasLoaded: true,
          error: true,
        });
      }
    }
  }

  private async runLoadMore(filters: ExerciseFilters, offset: number, generation: number) {
    try {
      const page = await this.fetchPage(filters, offset);
      if (generation === this.generation) {
        this.setState(
          withPage(
            { ...this.state, isLoadingMore: false },
            [...this.state.items, ...page.items],
            page,
          ),
        );
      }
    } catch {
      if (generation === this.generation) {
        this.setState({ ...this.state, isLoadingMore: false, loadMoreError: true });
      }
    }
  }

  private cancelDebounce() {
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
  }

  private setState(next: ExerciseSearchState) {
    this.state = next;
    for (const listener of this.listeners) {
      listener();
    }
  }
}

/** An empty page ends the list even if `total` says more: rows can vanish mid-browse. */
function withPage(
  state: ExerciseSearchState,
  items: ExerciseSummary[],
  page: ExercisePage,
): ExerciseSearchState {
  return {
    ...state,
    items,
    total: page.total,
    hasMore: page.items.length > 0 && items.length < page.total,
    hasLoaded: true,
    error: false,
    loadMoreError: false,
  };
}
