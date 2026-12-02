"use client";

import { DndContext, closestCenter } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import {
  ArrowRight,
  Dumbbell,
  GripVertical,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";

import { useAdhocWorkout } from "@/features/workout/model/use-adhoc-workout";
import type { AdhocConfig } from "@/features/workout/model/workout.types";
import { AdhocAiGeneratorModal } from "@/features/workout/ui/adhoc-ai-generator-modal";
import { AdhocEstimates } from "@/features/workout/ui/adhoc-estimates";
import { AdhocHero } from "@/features/workout/ui/adhoc-hero";
import { AdhocToolsRow } from "@/features/workout/ui/adhoc-tools-row";
import { ExerciseEditModal } from "@/features/workout/ui/exercise-edit-modal";
import { ExerciseSearchSheet } from "@/features/workout/ui/exercise-search-sheet";
import { SortableAdhocItem } from "@/features/workout/ui/sortable-adhoc-item";
import { buttonVariants } from "@/shared/ui/button";

interface AdhocWorkoutBuilderProps {
  initialConfig?: AdhocConfig;
}

export function AdhocWorkoutBuilder({ initialConfig }: AdhocWorkoutBuilderProps = {}) {
  const t = useTranslations("live");
  const {
    mounted,
    exerciseList,
    isSearchOpen,
    setIsSearchOpen,
    isAiModalOpen,
    setIsAiModalOpen,
    editingExercise,
    setEditingExercise,
    aiLoading,
    sessionLoading,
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
  } = useAdhocWorkout({ initialConfig });

  // `SortableContext` re-derives its internal ordering whenever `items` changes
  // Identity, so a fresh array on every render defeats its own memoisation.
  const sortableIds = useMemo(() => exerciseList.map((item) => item.id), [exerciseList]);

  return (
    <>
      <AdhocHero />

      <div className="flex flex-col gap-6">
        <section className="adhoc-exercise-section">
          <div className="content-section__header">
            <h2>{t("adhoc.builder.sectionTitle")}</h2>
            <p>{t("adhoc.builder.sectionSubtitle", { count: exerciseList.length })}</p>
          </div>

          {exerciseList.length === 0 ? (
            <div className="adhoc-empty-state">
              <div className="adhoc-empty-state__icon">
                <Dumbbell size={28} />
              </div>
              <h3>{t("adhoc.builder.emptyTitle")}</h3>
              <p>{t("adhoc.builder.emptyDescription")}</p>
              <div className="adhoc-empty-state__actions">
                <button
                  type="button"
                  onClick={() => setIsSearchOpen(true)}
                  className="adhoc-empty-btn adhoc-empty-btn--secondary"
                >
                  <Plus size={16} />
                  {t("adhoc.builder.addMovement")}
                </button>
                <button
                  type="button"
                  onClick={handleAiRecommend}
                  className="adhoc-empty-btn adhoc-empty-btn--primary"
                >
                  <Sparkles size={16} />
                  {t("adhoc.builder.aiRecommend")}
                </button>
              </div>
            </div>
          ) : mounted ? (
            <DndContext
              collisionDetection={closestCenter}
              id="adhoc-workout-dnd-context"
              onDragEnd={handleDragEnd}
              sensors={sensors}
            >
              <SortableContext items={sortableIds} strategy={verticalListSortingStrategy}>
                <ul className="adhoc-list-container">
                  {exerciseList.map((exercise, index) => (
                    <SortableAdhocItem
                      exercise={exercise}
                      index={index}
                      key={exercise.id}
                      onDelete={() => handleDeleteExercise(exercise.id)}
                      onEdit={() => setEditingExercise(exercise)}
                    />
                  ))}
                </ul>
              </SortableContext>
            </DndContext>
          ) : (
            <ul className="adhoc-list-container">
              {exerciseList.map((exercise, index) => (
                <li className="adhoc-exercise-row" key={exercise.id}>
                  <div className="adhoc-row-inner">
                    <span
                      aria-label={t("adhoc.builder.holdToReorder")}
                      className="drag-grip-handle"
                    >
                      <GripVertical size={16} />
                    </span>
                    <span className="data-value">{String(index + 1).padStart(2, "0")}</span>
                    <div className="adhoc-row-info">
                      <strong>{exercise.name}</strong>
                      <span>
                        {exercise.prescription || `${exercise.sets} × ${exercise.reps}`} ·{" "}
                        {t("adhoc.builder.restSuffix", { rest: exercise.rest })}
                      </span>
                    </div>
                    <div className="adhoc-row-actions">
                      <button className="adhoc-action-btn" type="button">
                        <Pencil size={15} />
                      </button>
                      <button className="adhoc-action-btn adhoc-action-btn--danger" type="button">
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {exerciseList.length > 0 && (
            <AdhocToolsRow
              aiLoading={aiLoading}
              onAiRecommend={handleAiRecommend}
              onOpenSearch={() => setIsSearchOpen(true)}
            />
          )}

          <AdhocEstimates
            estimatedDuration={estimatedDuration}
            exerciseCount={exerciseList.length}
            targetRpe={targetRpe}
          />
        </section>

        <aside className="prep-aside">
          <section className="prep-note prep-note--safe">
            <ShieldCheck aria-hidden="true" size={22} />
            <div>
              <h2>{t("adhoc.builder.flexibilityTitle")}</h2>
              <p>{t("adhoc.builder.flexibilityBody")}</p>
            </div>
          </section>
        </aside>
      </div>

      <div className="pt-2">
        <button
          className={buttonVariants({ size: "large", variant: "primary", className: "w-full" })}
          disabled={sessionLoading || exerciseList.length === 0}
          onClick={handleBeginSession}
          title={exerciseList.length === 0 ? t("adhoc.builder.addAtLeastOneTitle") : undefined}
          type="button"
        >
          {sessionLoading ? t("adhoc.builder.starting") : t("adhoc.builder.beginSession")}
          <ArrowRight aria-hidden="true" size={18} />
        </button>
      </div>

      {editingExercise && (
        <ExerciseEditModal
          exercise={editingExercise}
          onClose={() => setEditingExercise(null)}
          onSave={handleSaveEdit}
        />
      )}

      <ExerciseSearchSheet
        isOpen={isSearchOpen}
        onAddExercise={handleAddExercise}
        onClose={() => setIsSearchOpen(false)}
      />

      <AdhocAiGeneratorModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        onApplyExercises={handleApplyAiExercises}
        currentExerciseCount={exerciseList.length}
      />
    </>
  );
}
