import victory from "../../../public/images/solo-match/victory-sprites.webp";
import complete from "../../../public/workout-mascot/complete-sprites.webp";
import rest from "../../../public/workout-mascot/rest-sprites.webp";
import reward from "../../../public/workout-mascot/reward-sprites.webp";
import streak from "../../../public/workout-mascot/streak-sprites.webp";
import { imageUrl } from "./image-url";

export const victorySprite = imageUrl(victory);

export const workoutSprites = {
  rest: imageUrl(rest),
  complete: imageUrl(complete),
  reward: imageUrl(reward),
  streak: imageUrl(streak),
};
