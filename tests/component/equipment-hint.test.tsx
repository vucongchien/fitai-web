import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Equipment } from "@/shared/api/gen/contracts/supporting/exercise/v1/message/taxonomy_pb";
import { EquipmentHint } from "@/shared/exercise/equipment-hint";

import { renderWithIntl } from "../support/intl";

describe("equipment hint", () => {
  it("explains Other with example exercises", () => {
    renderWithIntl(<EquipmentHint equipment={Equipment.OTHER} />);

    expect(screen.getByRole("img", { name: "What counts as Other" })).toBeInTheDocument();
    expect(screen.getByRole("tooltip", { hidden: true })).toHaveTextContent("Trap Bar Deadlift");
  });

  it("renders nothing for self-explanatory equipment", () => {
    const { container } = renderWithIntl(<EquipmentHint equipment={Equipment.DUMBBELL} />);

    expect(container).toBeEmptyDOMElement();
  });
});
