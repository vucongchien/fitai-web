import { cleanup, render as rtlRender, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";

import commonMessages from "../../messages/en/common.json";
import liveMessages from "../../messages/en/live.json";
import { ExerciseMetaRow } from "@/features/workout/ui/live/exercise-meta-row";

function IntlWrapper({ children }: { children: ReactNode }) {
  return (
    <NextIntlClientProvider
      locale="en"
      messages={{ common: commonMessages, live: liveMessages }}
    >
      {children}
    </NextIntlClientProvider>
  );
}

const render = (ui: ReactElement) => rtlRender(ui, { wrapper: IntlWrapper });

afterEach(cleanup);

describe(ExerciseMetaRow, () => {
  it("shows the exercise name and its target on the left", () => {
    render(<ExerciseMetaRow currentSet={1} name="Plank Hold" target="30 sec" totalSets={3} />);

    expect(screen.getByText("Plank Hold")).toBeInTheDocument();
    expect(screen.getByText("30 sec")).toBeInTheDocument();
  });

  // The current set and the total live in separate spans so they can carry
  // Different weight, so these read the counter element as a whole.
  it("shows the set counter on the right in 'n / total Sets' form", () => {
    const { container } = render(
      <ExerciseMetaRow currentSet={1} name="Plank Hold" target="30 sec" totalSets={3} />,
    );

    expect(container.querySelector(".live-meta__sets")?.textContent).toBe("1 / 3 Sets");
  });

  it("uses the singular label for a one-set prescription", () => {
    const { container } = render(
      <ExerciseMetaRow currentSet={1} name="Plank Hold" target="30 sec" totalSets={1} />,
    );

    expect(container.querySelector(".live-meta__sets")?.textContent).toBe("1 / 1 Set");
  });
});
