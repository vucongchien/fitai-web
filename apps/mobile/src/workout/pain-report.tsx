import {
  BodySide,
  InjurySeverity,
  JointRegion,
} from "@fitai/contracts/contracts/supporting/exercise/v1/message/taxonomy_pb";
import { useState } from "react";
import { Modal } from "react-native";

import { BODY_SIDE_OPTIONS, JOINT_REGION_OPTIONS } from "../../../../src/shared/lib/taxonomy";
import type { InjuryDraft } from "../profile/injury-report";
import { Choice, Choices } from "../ui/choice";
import { Action, Body, ErrorMessage, Field, Screen } from "../ui/primitives";

export function PainReport({
  pending,
  error,
  onCancel,
  onStop,
}: {
  pending: boolean;
  error: string;
  onCancel(): void;
  onStop(draft?: InjuryDraft): void;
}) {
  const [region, setRegion] = useState(JointRegion.UNSPECIFIED);
  const [side, setSide] = useState(BodySide.BOTH);
  const [notes, setNotes] = useState("");
  return (
    <Modal animationType="slide" onRequestClose={() => !pending && onCancel()}>
      <Screen title="Report pain">
        <Body>
          Stop this workout and record pain as the reason. Your recorded sets will be kept.
        </Body>
        {error ? <ErrorMessage>{error}</ErrorMessage> : null}
        <Action
          title={
            pending ? "Stopping workout…" : region ? "Stop and save injury" : "Report pain and stop"
          }
          variant="danger"
          disabled={pending}
          onPress={() =>
            onStop(
              region
                ? {
                    region,
                    side,
                    severity: InjurySeverity.MODERATE,
                    notes: notes.trim() || "Reported during a workout",
                  }
                : undefined,
            )
          }
        />
        <Action title="Cancel" variant="secondary" disabled={pending} onPress={onCancel} />
        <Choices title="Where does it hurt? (optional)">
          {JOINT_REGION_OPTIONS.map(({ value, label }) => (
            <Choice
              key={value}
              label={label}
              selected={region === value}
              onPress={() => {
                if (!pending) setRegion(region === value ? JointRegion.UNSPECIFIED : value);
              }}
            />
          ))}
        </Choices>
        {region !== JointRegion.UNSPECIFIED ? (
          <>
            <Choices title="Side">
              {BODY_SIDE_OPTIONS.map(({ value, label }) => (
                <Choice
                  key={value}
                  label={label}
                  role="radio"
                  selected={side === value}
                  onPress={() => {
                    if (!pending) setSide(value);
                  }}
                />
              ))}
            </Choices>
            <Field
              label="Injury notes (optional)"
              multiline
              maxLength={300}
              value={notes}
              editable={!pending}
              onChangeText={setNotes}
            />
          </>
        ) : null}
      </Screen>
    </Modal>
  );
}
