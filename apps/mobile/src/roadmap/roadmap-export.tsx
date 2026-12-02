import type { Roadmap } from "@fitai/contracts/contracts/core/coaching/v1/message/coaching_messages_pb";
import { useRef, useState } from "react";

import {
  buildRoadmapPrintHtml,
  DEFAULT_ROADMAP_PRINT_OPTIONS,
  type RoadmapPrintOptions,
} from "../../../../src/features/roadmap/model/print-plan-html";
import { adaptRoadmapPageData } from "../../../../src/features/roadmap/model/roadmap-page.mapper";
import { useAuth } from "../auth/provider";
import { Choice, Choices } from "../ui/choice";
import { Action, ErrorMessage } from "../ui/primitives";

const scopes = [
  ["all", "All weeks"],
  ["current", "Current week"],
  ["custom", "Choose weeks"],
] as const;
const languages = [
  ["en", "English"],
  ["vi", "Tiếng Việt"],
] as const;
const layouts = [
  ["compact", "Compact"],
  ["detailed", "Detailed"],
] as const;
const contents = [
  ["includeExercises", "Exercises"],
  ["includeNotes", "Exercise notes"],
  ["includeReasoning", "Coach explanations"],
  ["includeRestDays", "Rest days"],
  ["includeCheckboxes", "Completion checkboxes"],
] as const;

export function RoadmapExport({ roadmap }: { roadmap: Roadmap }) {
  const { accountSignal } = useAuth();
  const busy = useRef(false);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [options, setOptions] = useState<RoadmapPrintOptions>(DEFAULT_ROADMAP_PRINT_OPTIONS);
  const weeks = roadmap.weekPlans.map((week) => week.weekNumber);
  const selectedWeeks = options.selectedWeeks.filter((week) => weeks.includes(week));

  function change<K extends keyof RoadmapPrintOptions>(key: K, value: RoadmapPrintOptions[K]) {
    if (!busy.current) setOptions((previous) => ({ ...previous, [key]: value }));
  }

  async function exportPdf() {
    if (busy.current || !accountSignal || accountSignal.aborted) return;
    if (options.scope === "custom" && !selectedWeeks.length) return;
    busy.current = true;
    setPending(true);
    setError("");
    try {
      const html = buildRoadmapPrintHtml(adaptRoadmapPageData(roadmap), {
        ...options,
        selectedWeeks,
      });
      const [print, share] = await Promise.all([import("expo-print"), import("expo-sharing")]);
      if (accountSignal.aborted) return;
      if (await share.isAvailableAsync()) {
        const file = await print.printToFileAsync({ html });
        if (!accountSignal.aborted)
          await share.shareAsync(file.uri, {
            mimeType: "application/pdf",
            dialogTitle: "Export workout plan",
          });
      } else if (!accountSignal.aborted) {
        await print.printAsync({ html });
      }
    } catch {
      if (!accountSignal.aborted) setError("Could not export your plan. Try again.");
    } finally {
      busy.current = false;
      if (!accountSignal.aborted) setPending(false);
    }
  }

  if (!weeks.length) return null;
  return (
    <>
      <Action
        title={open ? "Hide PDF export options" : "Export plan as PDF"}
        variant="secondary"
        disabled={pending}
        onPress={() => setOpen(!open)}
      />
      {open ? (
        <>
          <Choices title="Period">
            {scopes.map(([value, label]) => (
              <Choice
                key={value}
                label={label}
                role="radio"
                selected={options.scope === value}
                onPress={() => change("scope", value)}
              />
            ))}
          </Choices>
          {options.scope === "custom" ? (
            <Choices title="Weeks to export">
              {weeks.map((week) => (
                <Choice
                  key={week}
                  label={`Week ${week}`}
                  selected={selectedWeeks.includes(week)}
                  onPress={() =>
                    change(
                      "selectedWeeks",
                      selectedWeeks.includes(week)
                        ? selectedWeeks.filter((value) => value !== week)
                        : [...selectedWeeks, week],
                    )
                  }
                />
              ))}
            </Choices>
          ) : null}
          <Choices title="PDF language">
            {languages.map(([value, label]) => (
              <Choice
                key={value}
                label={label}
                role="radio"
                selected={options.language === value}
                onPress={() => change("language", value)}
              />
            ))}
          </Choices>
          <Choices title="Layout">
            {layouts.map(([value, label]) => (
              <Choice
                key={value}
                label={label}
                role="radio"
                selected={options.layout === value}
                onPress={() => change("layout", value)}
              />
            ))}
          </Choices>
          <Choices title="Include">
            {contents.map(([key, label]) => (
              <Choice
                key={key}
                label={label}
                selected={options[key]}
                onPress={() => change(key, !options[key])}
              />
            ))}
          </Choices>
          {error ? <ErrorMessage>{error}</ErrorMessage> : null}
          <Action
            title={pending ? "Preparing PDF…" : "Share or save PDF"}
            disabled={pending || (options.scope === "custom" && !selectedWeeks.length)}
            onPress={() => {
              void exportPdf();
            }}
          />
        </>
      ) : null}
    </>
  );
}
