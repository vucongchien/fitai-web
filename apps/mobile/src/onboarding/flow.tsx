import { create } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import {
  BodySide,
  Equipment,
  InjurySeverity,
  JointRegion,
  MuscleGroup,
} from "@fitai/contracts/contracts/supporting/exercise/v1/message/taxonomy_pb";
import {
  InjuryInputSchema,
  type GetProfileResponse,
  type InjuryInput,
  type SaveHealthProfileRequest,
} from "@fitai/contracts/contracts/supporting/profile/v1/message/profile_messages_pb";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { Text, View } from "react-native";

import { useAuth, useClients } from "../auth/provider";
import { profileQuery } from "../profile/queries";
import { Choice, Choices } from "../ui/choice";
import { Action, Body, colors, ErrorMessage, Field, Screen, styles } from "../ui/primitives";
import {
  initialAnswers,
  initialMeasurements,
  onboardingSteps,
  profileConfirms,
  stepRequest,
  toggle,
  validateSlots,
} from "./model";

const titles = [
  "Choose your goals",
  "Weight & experience",
  "Body details",
  "Shape your week",
  "Your training setup",
  "Safety constraints",
  "Review & coach style",
];
const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const label = (value: string) =>
  value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^./, (letter) => letter.toUpperCase());
const options = (values: Record<string, string | number>) =>
  Object.entries(values).filter(
    (entry): entry is [string, number] => typeof entry[1] === "number" && entry[1] > 0,
  );

export function OnboardingFlow({ profile }: { profile: GetProfileResponse | null }) {
  const clients = useClients();
  const { accountSignal, sessionKey } = useAuth();
  const cache = useQueryClient();
  const [position, setPosition] = useState(0);
  const [answers, setAnswers] = useState(() => initialAnswers(profile));
  const [numbers, setNumbers] = useState(() => initialMeasurements(profile));
  const [day, setDay] = useState("mon");
  const [start, setStart] = useState("17:30");
  const [end, setEnd] = useState("19:00");
  const [pending, setPending] = useState(false);
  const [uncertain, setUncertain] = useState<SaveHealthProfileRequest>();
  const [error, setError] = useState("");
  const [finished, setFinished] = useState<readonly string[]>();
  const busy = useRef(false);
  const step = onboardingSteps[position];
  const injury =
    answers.injuries[0] ??
    create(InjuryInputSchema, { side: BodySide.BOTH, severity: InjurySeverity.MILD });
  const timeZone = answers.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;

  function editInjury(patch: Partial<InjuryInput>) {
    setAnswers((value) => ({
      ...value,
      injuries: [create(InjuryInputSchema, { ...injury, ...patch })],
    }));
    setError("");
  }

  function addSlot() {
    try {
      const slots = [...answers.preferredWorkoutTimes, `${day}:${start.trim()}-${end.trim()}`];
      validateSlots(slots);
      setAnswers({ ...answers, preferredWorkoutTimes: slots });
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Check the time range.");
    }
  }

  function accepted(missing: readonly string[], finish: boolean) {
    void cache.invalidateQueries({ queryKey: profileQuery(clients, sessionKey).queryKey });
    setUncertain(undefined);
    if (finish) {
      setFinished(missing);
      if (!missing.length) {
        void clients.coaching
          .startRoadmapGeneration({}, { signal: accountSignal })
          .catch((cause: unknown) => {
            if (!accountSignal?.aborted && ConnectError.from(cause).code !== Code.AlreadyExists)
              setError(
                "Your profile is saved. Check plan status from home to confirm preparation has started.",
              );
          })
          .finally(() => {
            if (!accountSignal?.aborted)
              void cache.invalidateQueries({ queryKey: [sessionKey, "generation"] });
          });
      }
    } else setPosition((value) => Math.min(value + 1, onboardingSteps.length - 1));
  }

  async function save(skip = false) {
    if (busy.current || uncertain || accountSignal?.aborted) return;
    busy.current = true;
    setPending(true);
    setError("");
    try {
      const finish = position === onboardingSteps.length - 1;
      const request = stepRequest(
        step,
        skip ? initialAnswers(null) : answers,
        skip ? initialMeasurements(null) : numbers,
        timeZone,
        finish,
      );
      try {
        const result = await clients.profile.saveHealthProfile(request, { signal: accountSignal });
        if (!accountSignal?.aborted) accepted(result.missingFields, finish);
      } catch (cause) {
        if (accountSignal?.aborted) return;
        const code = ConnectError.from(cause).code;
        if (
          [
            Code.InvalidArgument,
            Code.PermissionDenied,
            Code.Unauthenticated,
            Code.FailedPrecondition,
            Code.Unimplemented,
          ].includes(code)
        ) {
          setError(
            code === Code.InvalidArgument
              ? "Your answers were rejected. Check this step's values and try again."
              : "Your profile could not be saved. Check your account and try again later.",
          );
        } else {
          setUncertain(request);
          setError(
            "Your answers could not be confirmed. Check the saved profile before trying another save.",
          );
        }
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Check your answers.");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  async function checkSaved() {
    if (!uncertain || busy.current || accountSignal?.aborted) return;
    busy.current = true;
    setPending(true);
    try {
      const saved = await clients.profile.getProfile({}, { signal: accountSignal });
      if (accountSignal?.aborted) return;
      cache.setQueryData(profileQuery(clients, sessionKey).queryKey, saved);
      if (profileConfirms(saved, uncertain)) {
        setError("");
        accepted(saved.missingFields, uncertain.finishOnboarding);
      } else
        setError(
          "The saved profile differs from this step. Reload it to review before choosing what to enter again.",
        );
    } catch {
      if (!accountSignal?.aborted)
        setError(
          "The saved profile is unavailable. Keep your answers here and check again when connected.",
        );
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  async function reloadSaved() {
    if (busy.current || accountSignal?.aborted) return;
    busy.current = true;
    setPending(true);
    try {
      const saved = await clients.profile
        .getProfile({}, { signal: accountSignal })
        .catch((cause: unknown) => {
          if (ConnectError.from(cause).code === Code.NotFound) return null;
          throw cause;
        });
      if (accountSignal?.aborted) return;
      cache.setQueryData(profileQuery(clients, sessionKey).queryKey, saved);
      router.replace({ pathname: "/onboarding", params: { reload: String(Date.now()) } });
    } catch {
      if (!accountSignal?.aborted)
        setError("Your saved answers could not be reloaded. Your current draft is still here.");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  if (finished)
    return (
      <Screen title={finished.length ? "Your answers are saved" : "Your profile is ready"}>
        <Body>
          {finished.length
            ? `Add these details later to start your coach plan: ${finished.map(label).join(", ")}.`
            : "Your training and nutrition plans can now be prepared from your profile."}
        </Body>
        {error ? <ErrorMessage>{error}</ErrorMessage> : null}
        <Action title="Continue to home" onPress={() => router.replace("/")} />
      </Screen>
    );

  return (
    <Screen
      key={step}
      title={titles[position]}
      beforeTitle={
        <View
          accessibilityRole="progressbar"
          accessibilityValue={{
            min: 1,
            max: onboardingSteps.length,
            now: position + 1,
            text: `Step ${position + 1} of ${onboardingSteps.length}`,
          }}
          style={{ gap: 12 }}
        >
          <Text style={styles.body}>
            Step {position + 1} of {onboardingSteps.length}
          </Text>
          <View style={{ height: 4, borderRadius: 2, backgroundColor: colors.border }}>
            <View
              style={{
                height: 4,
                borderRadius: 2,
                backgroundColor: colors.blue,
                width: `${((position + 1) / onboardingSteps.length) * 100}%`,
              }}
            />
          </View>
        </View>
      }
    >
      <Body>
        Save each step to continue on another device. You can skip details and add them later.
      </Body>
      <View
        pointerEvents={pending || uncertain ? "none" : "auto"}
        accessibilityElementsHidden={pending || !!uncertain}
        importantForAccessibility={pending || uncertain ? "no-hide-descendants" : "auto"}
        style={{ gap: 20 }}
      >
        {step === "goals" ? (
          <Choices title="What would you like to work on?">
            {["BUILD_MUSCLE", "FAT_LOSS", "STRENGTH", "ENDURANCE"].map((value) => (
              <Choice
                key={value}
                label={label(value)}
                selected={answers.goals.includes(value)}
                onPress={() => setAnswers({ ...answers, goals: toggle(answers.goals, value) })}
              />
            ))}
          </Choices>
        ) : null}
        {step === "training" ? (
          <>
            <Field
              label="Current weight (kg)"
              keyboardType="decimal-pad"
              value={numbers.weightKg}
              onChangeText={(value) => {
                setNumbers({ ...numbers, weightKg: value });
                setError("");
              }}
            />
            <Choices title="Training experience">
              {["BEGINNER", "INTERMEDIATE", "ADVANCED"].map((value) => (
                <Choice
                  role="radio"
                  key={value}
                  label={label(value)}
                  selected={answers.experienceLevel === value}
                  onPress={() => setAnswers({ ...answers, experienceLevel: value })}
                />
              ))}
            </Choices>
          </>
        ) : null}
        {step === "body" ? (
          <>
            {(
              [
                ["heightCm", "Height (cm)"],
                ["targetWeightKg", "Target weight (kg, optional)"],
                ["bodyFatPercent", "Body fat (%, optional)"],
                ["targetBodyFatPercent", "Target body fat (%, optional)"],
              ] as const
            ).map(([name, title]) => (
              <Field
                key={name}
                label={title}
                keyboardType="decimal-pad"
                value={numbers[name]}
                onChangeText={(value) => {
                  setNumbers({ ...numbers, [name]: value });
                  setError("");
                }}
              />
            ))}
            <Field
              label="Birth date (YYYY-MM-DD)"
              autoCorrect={false}
              value={answers.dateOfBirth}
              onChangeText={(value) => {
                setAnswers({ ...answers, dateOfBirth: value });
                setError("");
              }}
            />
            <Choices title="Gender">
              {["FEMALE", "MALE", "OTHER"].map((value) => (
                <Choice
                  role="radio"
                  key={value}
                  label={label(value)}
                  selected={answers.gender === value}
                  onPress={() => setAnswers({ ...answers, gender: value })}
                />
              ))}
            </Choices>
          </>
        ) : null}
        {step === "week" ? (
          <>
            <Body>
              Times use {timeZone}. Up to six training sessions are planned each week; extra slots
              are used for active recovery.
            </Body>
            {answers.preferredWorkoutTimes.length ? (
              answers.preferredWorkoutTimes.map((slot) => (
                <Action
                  key={slot}
                  variant="secondary"
                  title={`Remove ${slot}`}
                  onPress={() =>
                    setAnswers({
                      ...answers,
                      preferredWorkoutTimes: answers.preferredWorkoutTimes.filter(
                        (value) => value !== slot,
                      ),
                    })
                  }
                />
              ))
            ) : (
              <Body>No weekly time slots chosen.</Body>
            )}
            <Choices title="Day">
              {days.map((value) => (
                <Choice
                  key={value}
                  role="radio"
                  label={label(value)}
                  selected={day === value}
                  onPress={() => setDay(value)}
                />
              ))}
            </Choices>
            <Field
              label="Starts (HH:mm)"
              value={start}
              onChangeText={setStart}
              keyboardType="numbers-and-punctuation"
              autoCorrect={false}
            />
            <Field
              label="Ends (HH:mm)"
              value={end}
              onChangeText={setEnd}
              keyboardType="numbers-and-punctuation"
              autoCorrect={false}
            />
            <Action variant="secondary" title="Add time slot" onPress={addSlot} />
          </>
        ) : null}
        {step === "setup" ? (
          <>
            <Choices title="Available equipment">
              {options(Equipment).map(([name, value]) => (
                <Choice
                  key={value}
                  label={label(name)}
                  selected={answers.availableEquipment.includes(value)}
                  onPress={() =>
                    setAnswers({
                      ...answers,
                      availableEquipment: toggle(answers.availableEquipment, value),
                    })
                  }
                />
              ))}
            </Choices>
            <Choices title="Muscles to focus on (optional)">
              {options(MuscleGroup).map(([name, value]) => (
                <Choice
                  key={value}
                  label={label(name)}
                  selected={answers.preferredMuscleGroups.includes(value)}
                  onPress={() =>
                    setAnswers({
                      ...answers,
                      preferredMuscleGroups: toggle(answers.preferredMuscleGroups, value),
                    })
                  }
                />
              ))}
            </Choices>
          </>
        ) : null}
        {step === "safety" ? (
          <>
            <Body>
              Tell your coach about pain or an injury that affects training. Existing active
              injuries stay on your profile until marked recovered.
            </Body>
            {profile?.injuries
              .filter((value) => !value.isRecovered)
              .map((value) => (
                <Body key={value.injuryId}>
                  Saved: {label(JointRegion[value.region] ?? "Painful area")} · {value.notes}
                </Body>
              ))}
            <Choice
              role="radio"
              label="No additional injury to report"
              selected={!answers.injuries.length}
              onPress={() => setAnswers({ ...answers, injuries: [] })}
            />
            <Choice
              role="radio"
              label="Report a painful area"
              selected={!!answers.injuries.length}
              onPress={() => editInjury({})}
            />
            {answers.injuries.length ? (
              <>
                <Choices title="Painful area">
                  {options(JointRegion).map(([name, value]) => (
                    <Choice
                      key={value}
                      role="radio"
                      label={label(name)}
                      selected={injury.region === value}
                      onPress={() => editInjury({ region: value })}
                    />
                  ))}
                </Choices>
                <Choices title="Side">
                  {options(BodySide).map(([name, value]) => (
                    <Choice
                      key={value}
                      role="radio"
                      label={label(name)}
                      selected={injury.side === value}
                      onPress={() => editInjury({ side: value })}
                    />
                  ))}
                </Choices>
                <Choices title="Severity">
                  {options(InjurySeverity).map(([name, value]) => (
                    <Choice
                      key={value}
                      role="radio"
                      label={label(name)}
                      selected={injury.severity === value}
                      onPress={() => editInjury({ severity: value })}
                    />
                  ))}
                </Choices>
                <Field
                  label="Notes (optional)"
                  value={injury.notes}
                  onChangeText={(notes) => editInjury({ notes })}
                  multiline
                  maxLength={1000}
                />
              </>
            ) : null}
          </>
        ) : null}
        {step === "coach" ? (
          <>
            <Choices title="How should your coach guide you?">
              {["MOTIVATIONAL", "STRICT", "SCIENTIFIC"].map((value) => (
                <Choice
                  key={value}
                  role="radio"
                  label={label(value)}
                  selected={answers.coachStyle === value}
                  onPress={() => setAnswers({ ...answers, coachStyle: value })}
                />
              ))}
            </Choices>
            <Body>Goals: {answers.goals.map(label).join(", ") || "Not chosen"}</Body>
            <Body>Weekly slots: {answers.preferredWorkoutTimes.length || "Not chosen"}</Body>
            <Body>You can review your saved profile and any remaining details from home.</Body>
          </>
        ) : null}
      </View>
      {error ? <ErrorMessage>{error}</ErrorMessage> : null}
      {uncertain ? (
        <>
          <Action
            title={pending ? "Checking…" : "Check saved answers"}
            disabled={pending}
            onPress={() => {
              void checkSaved();
            }}
          />
          <Action
            title="Discard this draft & reload saved answers"
            variant="secondary"
            disabled={pending}
            onPress={() => {
              void reloadSaved();
            }}
          />
        </>
      ) : (
        <>
          <Action
            title={
              pending
                ? "Saving…"
                : position === onboardingSteps.length - 1
                  ? "Finish setup"
                  : "Save & continue"
            }
            disabled={pending}
            onPress={() => {
              void save();
            }}
          />
          <Action
            title={
              position === onboardingSteps.length - 1
                ? "Finish without a coach style"
                : "Skip this step"
            }
            variant="secondary"
            disabled={pending}
            onPress={() => {
              void save(true);
            }}
          />
          {position > 0 ? (
            <Action
              title="Previous step"
              variant="secondary"
              disabled={pending}
              onPress={() => {
                setPosition((value) => value - 1);
                setError("");
              }}
            />
          ) : null}
        </>
      )}
    </Screen>
  );
}
