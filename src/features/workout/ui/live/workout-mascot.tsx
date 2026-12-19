import { workoutSprites } from "@/shared/mascots/sprites";
import { MascotSprite } from "@/shared/ui/mascot-sprite";

import styles from "./workout-mascot.module.css";

type MascotMoment = keyof typeof workoutSprites;

export function WorkoutMascot({ moment }: { moment: MascotMoment }) {
  return (
    <MascotSprite className={`${styles.scene} ${styles[moment]}`} src={workoutSprites[moment]}>
      {moment === "rest" ? null : <span className={styles.accent} />}
    </MascotSprite>
  );
}
