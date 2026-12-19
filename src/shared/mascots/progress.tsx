import nutritionComplete from "../../../public/images/progress-mascot/nutrition-complete.webp";
import nutritionInProgress from "../../../public/images/progress-mascot/nutrition-in-progress.webp";
import nutritionReady from "../../../public/images/progress-mascot/nutrition-ready.webp";
import workoutComplete from "../../../public/images/progress-mascot/workout-complete.webp";
import workoutInProgress from "../../../public/images/progress-mascot/workout-in-progress.webp";
import workoutReady from "../../../public/images/progress-mascot/workout-ready.webp";
import { imageUrl } from "./image-url";

export const progressMascots = {
  nutrition: {
    ready: imageUrl(nutritionReady),
    "in-progress": imageUrl(nutritionInProgress),
    complete: imageUrl(nutritionComplete),
  },
  workout: {
    ready: imageUrl(workoutReady),
    "in-progress": imageUrl(workoutInProgress),
    complete: imageUrl(workoutComplete),
  },
};

export function ProgressMascotPreload({ kind }: { kind: keyof typeof progressMascots }) {
  return Object.values(progressMascots[kind]).map((src) => (
    <link key={src} rel="preload" as="image" href={src} fetchPriority="low" />
  ));
}
