"use client";

import type { DragEndEvent } from "@dnd-kit/core";
import { KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors } from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState, useSyncExternalStore, useTransition } from "react";

import type { AdhocExercise } from "@/features/workout/model/adhoc-types";
import { toAdhocExercise, toAdhocPrescription } from "@/features/workout/model/adhoc-types";
import type { AdhocConfig, ExerciseResult } from "@/features/workout/model/workout.types";
import { beginWorkoutSession } from "@/features/workout/server/workout-actions";
import { Equipment } from "@/shared/api/gen/contracts/supporting/exercise/v1/message/taxonomy_pb";
import { useToast } from "@/shared/ui/toast/toast-context";

const emptySubscribe = () => () => {};

interface UseAdhocWorkoutOptions {
  initialConfig?: AdhocConfig;
}

export function useAdhocWorkout(options: UseAdhocWorkoutOptions = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations("live");
  const { showToast } = useToast();

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const targetExerciseId = searchParams.get("exerciseId");
  const targetName = searchParams.get("name") || searchParams.get("exerciseName");
  const targetPrescription = searchParams.get("prescription");
  const hasUrlParam = Boolean(targetExerciseId || targetName);

  const config = options.initialConfig;

  const [userExerciseList, setUserExerciseList] = useState<AdhocExercise[] | null>(() => {
    if (hasUrlParam) {
      const matched: ExerciseResult = {
        id: targetExerciseId || `ex-${Date.now()}`,
        name: targetName || t("adhoc.toasts.selectedMovementFallback"),
        equipment: Equipment.UNSPECIFIED,
        isWeighted: true,
        prescription: targetPrescription || "3 × 10",
        rest: "90 sec",
        note: "",
      };
      return [toAdhocExercise(matched, String(Date.now()))];
    }
    return null;
  });

  const exerciseList =
    userExerciseList ?? config?.defaultExercises.map((ex) => toAdhocExercise(ex)) ?? [];

  const setExerciseList = useCallback(
    (updater: AdhocExercise[] | ((prev: AdhocExercise[]) => AdhocExercise[])) => {
      setUserExerciseList((current) => {
        const base = current ?? config?.defaultExercises.map((ex) => toAdhocExercise(ex)) ?? [];
        return typeof updater === "function" ? updater(base) : updater;
      });
    },
    [config?.defaultExercises],
  );

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [aiReasoning, setAiReasoning] = useState<string | null>(null);
  const [editingExercise, setEditingExercise] = useState<AdhocExercise | null>(null);
  const [customTargetRpe] = useState<number | null>(null);
  const targetRpe = customTargetRpe ?? config?.targetRpe ?? 6.5;

  const [sessionPending, startSessionTransition] = useTransition();

  // DND-Kit Sensors
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Dynamic Estimates
  const totalSets = exerciseList.reduce((acc, item) => acc + (item.sets || 3), 0);
  const estimatedDuration =
    exerciseList.length === 0 ? 0 : Math.max(15, Math.round(totalSets * 2.5));

  // Handlers với useCallback
  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setExerciseList((items) => {
        const oldIndex = items.findIndex((item) => item.id === active.id);
        const newIndex = items.findIndex((item) => item.id === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  }, []);

  const handleDeleteExercise = useCallback(
    (id: string) => {
      setExerciseList((prev) => {
        const index = prev.findIndex((item) => item.id === id);
        if (index === -1) {
          return prev;
        }

        const itemToDelete = prev[index]!;

        showToast({
          message: t("adhoc.toasts.removed", { name: itemToDelete.name }),
          type: "info",
          action: {
            label: t("adhoc.toasts.undo"),
            onClick: () => {
              setExerciseList((currentList) => {
                const restored = [...currentList];
                restored.splice(index, 0, itemToDelete);
                return restored;
              });
            },
          },
        });

        return prev.filter((item) => item.id !== id);
      });
    },
    [setExerciseList, showToast, t],
  );

  const handleAddExercise = useCallback((exercise: ExerciseResult) => {
    setExerciseList((prev) => [...prev, toAdhocExercise(exercise, String(Date.now()))]);
  }, []);

  const handleAiRecommend = useCallback(() => {
    setIsAiModalOpen(true);
  }, []);

  const handleApplyAiExercises = useCallback(
    (newExercises: AdhocExercise[], mode: "replace" | "append") => {
      const previousList = [...exerciseList];
      if (mode === "replace") {
        setExerciseList(newExercises);
      } else {
        setExerciseList((prev) => [...prev, ...newExercises]);
      }

      showToast({
        message:
          mode === "replace"
            ? t("adhoc.toasts.appliedReplace", { count: newExercises.length })
            : t("adhoc.toasts.appliedAppend", { count: newExercises.length }),
        type: "success",
        action: {
          label: t("adhoc.toasts.undo"),
          onClick: () => {
            setExerciseList(previousList);
          },
        },
      });
    },
    [exerciseList, setExerciseList, showToast, t],
  );

  const handleSaveEdit = useCallback(
    (updated: { sets: number; reps: number; rest: string; weightKg?: number }) => {
      if (!editingExercise) {
        return;
      }
      setExerciseList((prev) =>
        prev.map((item) =>
          item.id === editingExercise.id
            ? {
                ...item,
                ...updated,
                restSetSec: undefined,
                prescription:
                  (item.durationSeconds ?? 0) > 0
                    ? `${updated.sets} × ${item.durationSeconds}s`
                    : `${updated.sets} × ${updated.reps}`,
              }
            : item,
        ),
      );
      setEditingExercise(null);
    },
    [editingExercise],
  );

  const handleBeginSession = useCallback(() => {
    if (exerciseList.length === 0) {
      showToast({
        message: t("adhoc.toasts.selectAtLeastOne"),
        type: "error",
      });
      return;
    }

    const exerciseIds = exerciseList.map((ex) => ex.exerciseId || ex.id.split("__")[0] || ex.id);
    const prescription = toAdhocPrescription(exerciseList);
    startSessionTransition(async () => {
      try {
        const result = await beginWorkoutSession(exerciseIds, prescription);
        if (!result.ok) {
          showToast({ message: result.message, type: "error" });
          return;
        }
        router.push(`/workouts/live/${result.sessionId}`);
      } catch {
        showToast({ message: t("adhoc.toasts.startFailed"), type: "error" });
      }
    });
  }, [exerciseList, router, showToast, t]);

  return {
    mounted,
    exerciseList,
    isSearchOpen,
    setIsSearchOpen,
    isAiModalOpen,
    setIsAiModalOpen,
    aiReasoning,
    setAiReasoning,
    editingExercise,
    setEditingExercise,
    aiLoading: false,
    configLoading: false,
    sessionLoading: sessionPending,
    sensors,
    estimatedDuration,
    targetRpe,
    handleDragEnd,
    handleDeleteExercise,
    handleAddExercise,
    handleAiRecommend,
    handleApplyAiExercises,
    handleSaveEdit,
    handleBeginSession,
  };
}
