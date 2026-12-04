import { MascotSprite } from "@/shared/ui/mascot-sprite";

import styles from "./workout-mascot.module.css";

type MascotMoment = "rest" | "complete" | "reward" | "streak";

export function WorkoutMascot({ moment }: { moment: MascotMoment }) {
  return (
    <MascotSprite
      className={`${styles.scene} ${styles[moment]}`}
      src={`/workout-mascot/${moment}-sprites.webp`}
    >
      {moment === "rest" ? null : <span className={styles.accent} />}
    </MascotSprite>
  );
}
