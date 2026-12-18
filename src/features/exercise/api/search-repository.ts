import { createClient } from "@connectrpc/connect";

import {
  EMPTY_PAGE,
  EXERCISE_PAGE_SIZE,
  toExerciseSummary,
} from "@/features/exercise/domain/exercise";
import type {
  ExerciseFilters,
  ExercisePage,
  ExerciseSummary,
} from "@/features/exercise/domain/exercise";
import { ExerciseService } from "@/shared/api/gen/contracts/supporting/exercise/v1/service/exercise_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAccessToken } from "@/shared/auth/session";

export interface PageRequest {
  offset?: number;
  limit?: number;
}

export interface ExerciseSearchRepository {
  /** One page of matches; callers read `total` to know whether more pages exist. */
  search(filters: ExerciseFilters, page?: PageRequest): Promise<ExercisePage>;
  getById(id: string): Promise<ExerciseSummary | null>;
}

export const exerciseSearchRepository: ExerciseSearchRepository = {
  async search(filters, { offset = 0, limit = EXERCISE_PAGE_SIZE } = {}) {
    if (!process.env.FITAI_RPC_URL) {
      return EMPTY_PAGE;
    }
    try {
      const accessToken = await getAccessToken();
      const client = createClient(ExerciseService, createServerTransport(accessToken));
      const res = await client.searchExercises({
        keyword: filters.q,
        primaryMuscles: filters.muscles,
        equipment: filters.equipment,
        categories: filters.categories,
        levels: filters.levels,
        hasAiSupported: filters.aiOnly ? true : undefined,
        limit,
        offset,
      });
      return { items: res.exercises.map(toExerciseSummary), total: res.totalCount };
    } catch (error) {
      console.warn("[exerciseSearchRepository.search] gRPC error:", error);
      return EMPTY_PAGE;
    }
  },

  async getById(id: string) {
    if (!process.env.FITAI_RPC_URL) {
      return null;
    }
    try {
      const accessToken = await getAccessToken();
      const client = createClient(ExerciseService, createServerTransport(accessToken));
      const res = await client.getExercise({ id });
      return res.exercise ? toExerciseSummary(res.exercise) : null;
    } catch (error) {
      console.warn("[exerciseSearchRepository.getById] gRPC error:", error);
      return null;
    }
  },
};
