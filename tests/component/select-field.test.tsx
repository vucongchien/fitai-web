import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { SelectField } from "@/shared/ui/compact-select";

import { openSelect } from "../support/select-field";

const options = [
  { value: 0, label: "All" },
  { value: 1, label: "One" },
  { value: 2, label: "Two" },
];

it("moves focus without changing the filter and preserves numeric zero on selection", () => {
  const change = vi.fn();
  const submit = vi.fn();
  render(
    <form onSubmit={submit}>
      <SelectField label="Filter" options={options} value={1} onChange={change} />
    </form>,
  );
  const menu = openSelect("Filter");
  const [all, one, two] = menu.getAllByRole("menuitemradio", { hidden: true });
  expect(one).toHaveAttribute("aria-checked", "true");
  fireEvent.keyDown(one, { key: "ArrowDown" });
  expect(two).toHaveFocus();
  fireEvent.keyDown(two, { key: "ArrowDown" });
  expect(all).toHaveFocus();
  expect(change).not.toHaveBeenCalled();
  fireEvent.click(all);
  expect(change).toHaveBeenCalledWith(0);
  expect(submit).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Filter: One" })).toHaveFocus();
});

it("disables the trigger when there are no options", () => {
  render(<SelectField label="Filter" options={[]} value="" onChange={vi.fn()} />);
  expect(screen.getByRole("button")).toBeDisabled();
});
