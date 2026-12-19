import type { NotificationArtworkKind } from "@/features/notification/model/notification-routing";

import icon from "../../../public/icons/icon-192.png";
import achievement from "../../../public/images/notification-mascots/achievement.webp";
import coach from "../../../public/images/notification-mascots/coach.webp";
import comment from "../../../public/images/notification-mascots/comment.webp";
import duel from "../../../public/images/notification-mascots/duel.webp";
import follow from "../../../public/images/notification-mascots/follow.webp";
import meal from "../../../public/images/notification-mascots/meal.webp";
import plan from "../../../public/images/notification-mascots/plan.webp";
import pr from "../../../public/images/notification-mascots/pr.webp";
import workout from "../../../public/images/notification-mascots/workout.webp";
import { imageUrl } from "./image-url";

export const notificationMascots = {
  achievement: imageUrl(achievement),
  coach: imageUrl(coach),
  comment: imageUrl(comment),
  duel: imageUrl(duel),
  follow: imageUrl(follow),
  general: imageUrl(icon),
  meal: imageUrl(meal),
  plan: imageUrl(plan),
  pr: imageUrl(pr),
  workout: imageUrl(workout),
} satisfies Record<NotificationArtworkKind, string>;
