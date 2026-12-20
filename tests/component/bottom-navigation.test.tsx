import { screen } from "@testing-library/react";
import { usePathname } from "next/navigation";
import { describe, expect, it } from "vitest";

import { BottomNavigation } from "@/shared/ui/bottom-navigation";

import { renderWithIntl } from "../support/intl";

vi.mock<typeof import("next/navigation")>(import("next/navigation"), () => ({
  usePathname: vi.fn(),
}));

vi.mock<typeof import("next/link")>(import("next/link"), () => ({
  default: ({ children, href, ...props }: React.ComponentPropsWithRef<"a">) => (
    <a href={href as string} {...props}>
      {children}
    </a>
  ),
}));

describe(BottomNavigation, () => {
  it("renders a nav landmark with descriptive aria-label", () => {
    vi.mocked(usePathname).mockReturnValue("/home");
    renderWithIntl(<BottomNavigation />);

    expect(screen.getByRole("navigation", { name: /primary navigation/i })).toBeInTheDocument();
  });

  it("marks the active route with aria-current='page'", () => {
    vi.mocked(usePathname).mockReturnValue("/nutrition");
    renderWithIntl(<BottomNavigation />);

    const activeLink = screen.getByRole("link", { name: /nutrition/i });
    expect(activeLink).toHaveAttribute("aria-current", "page");
  });

  it("marks the active route in HTML prerendered at the internal path", () => {
    vi.mocked(usePathname).mockReturnValue("/en/home");
    renderWithIntl(<BottomNavigation />);

    expect(screen.getByRole("link", { name: /today/i })).toHaveAttribute("aria-current", "page");
  });

  it("does NOT set aria-current on inactive routes", () => {
    vi.mocked(usePathname).mockReturnValue("/nutrition");
    renderWithIntl(<BottomNavigation />);

    const homeLink = screen.getByRole("link", { name: /today/i });
    expect(homeLink).not.toHaveAttribute("aria-current");

    const profileLink = screen.getByRole("link", { name: /profile/i });
    expect(profileLink).not.toHaveAttribute("aria-current");
  });

  it("renders all 6 navigation destinations", () => {
    vi.mocked(usePathname).mockReturnValue("/home");
    renderWithIntl(<BottomNavigation />);

    expect(screen.getByRole("link", { name: /today/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /nutrition/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /workout/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /arena/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /community/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /profile/i })).toBeInTheDocument();
  });

  it("treats /schedule sub-paths as the Workout route being active", () => {
    vi.mocked(usePathname).mockReturnValue("/schedule");
    renderWithIntl(<BottomNavigation />);

    const workoutLink = screen.getByRole("link", { name: /workout/i });
    expect(workoutLink).toHaveAttribute("aria-current", "page");
  });

  it("hides decorative icons from assistive technology", () => {
    vi.mocked(usePathname).mockReturnValue("/home");
    const { container } = renderWithIntl(<BottomNavigation />);

    const hiddenSvgs = container.querySelectorAll("svg[aria-hidden='true']");
    // 6 nav icons should all be aria-hidden
    expect(hiddenSvgs.length).toBeGreaterThanOrEqual(6);
  });
});
