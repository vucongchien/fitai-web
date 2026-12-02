import Image from "next/image";

import styles from "./workout-mascot.module.css";

type MascotMoment = "rest" | "complete" | "reward";

export function WorkoutMascot({ moment }: { moment: MascotMoment }) {
  const size = moment === "rest" ? 192 : 320;

  return (
    <span aria-hidden="true" className={`${styles.scene} ${styles[moment]}`}>
      {moment !== "rest" ? <span className={styles.accent} /> : null}
      <Image
        alt=""
        className={styles.sprite}
        height={size}
        loading="eager"
        src={`/workout-mascot/${moment}.webp`}
        unoptimized
        width={size}
      />
    </span>
  );
}
