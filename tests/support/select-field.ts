import { fireEvent, screen, within } from "@testing-library/react";

export function openSelect(label: string) {
  const trigger = screen.getByRole("button", { name: (name) => name.startsWith(`${label}: `) });
  fireEvent.click(trigger);
  const menu = document.querySelector(`#${trigger.getAttribute("aria-controls")}`);
  if (!(menu instanceof HTMLElement)) {
    throw new Error(`Missing menu for ${label}`);
  }
  return within(menu);
}

export function chooseOption(label: string, name: string) {
  // The Popover API is unavailable in jsdom.
  fireEvent.click(openSelect(label).getByRole("menuitemradio", { name, hidden: true }));
}
