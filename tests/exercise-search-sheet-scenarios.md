# ExerciseSearchSheet — Test Scenarios

Test file: [exercise-search-sheet.test.tsx](file:///e:/LEARN/a/fitai-web/tests/component/exercise-search-sheet.test.tsx)

## Table of Contents

1. [Closed State](#1-closed-state)
2. [Single Initial Fetch Without Preloaded Data (Infinite Loop Regression)](#2-single-initial-fetch-without-preloaded-data-infinite-loop-regression)
3. [Instant Render With Server-Preloaded Initial Exercises](#3-instant-render-with-server-preloaded-initial-exercises)
4. [Zero-Jitter Instant Client Filter + Debounced Server Sync](#4-zero-jitter-instant-client-filter--debounced-server-sync)
5. [Facet Filtering via FilterPanel & Active Chips](#5-facet-filtering-via-filterpanel--active-chips)
6. [Out-of-Order Response Guard (Race Condition)](#6-out-of-order-response-guard-race-condition)
7. [ExerciseSummary Mapping, Selection & Escape Dismissal](#7-exercisesummary-mapping-selection--escape-dismissal)

## Scenarios

### 1. Closed State

- **Given**: `isOpen={false}`.
- **Then**: Dialog does not mount and `searchExercisesServerAction` is never invoked.

### 2. Single Initial Fetch Without Preloaded Data (Infinite Loop Regression)

- **Given**: Sheet opens (`isOpen={true}`) without `initialExercises`, and parent re-renders with a new inline `onClose` callback.
- **Then**: `searchExercisesServerAction(EMPTY_FILTERS)` is called **exactly once**.

### 3. Instant Render With Server-Preloaded Initial Exercises

- **Given**: Sheet opens with `initialExercises` (`ExerciseSummary[]`) prefetched via `searchExercisesCached(EMPTY_FILTERS)` in `adhoc/page.tsx`.
- **Then**: Exercises render immediately with **zero** server calls on open.

### 4. Zero-Jitter Instant Client Filter + Debounced Server Sync

- **Given**: User types `"squat"` in the search input while the server request stays pending, then clears input back to `""`.
- **Then**: Client-side `filterExercises` narrows the list immediately on keystroke; when the 250ms debounced server call is in flight, the rendered list is **not** wiped to `"Searching..."` (only an inline spinner shows); clearing the query restores `initialExercises` immediately without another server call.

### 5. Facet Filtering via FilterPanel & Active Chips

- **Given**: User opens `FilterPanel`, selects `Dumbbell`, closes the panel, then removes the `Dumbbell` chip.
- **Then**: List filters immediately client-side, syncs with `searchExercisesServerAction({ ...EMPTY_FILTERS, equipment: [Equipment.DUMBBELL] })`, and restores all exercises when the chip is removed.

### 6. Out-of-Order Response Guard (Race Condition)

- **Given**: First query `"bench"` resolves slower than second query `"squat"`.
- **Then**: Late `"bench"` response is discarded; `"Back Squat"` stays rendered.

### 7. ExerciseSummary Mapping, Selection & Escape Dismissal

- **Given**: User clicks `Add <exercise>` or presses `Escape`.
- **Then**: `onAddExercise` receives `toExerciseResult(summary)` and `onClose` is called.
