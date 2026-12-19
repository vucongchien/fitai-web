import { Sparkle } from "lucide-react";

import { victorySprite } from "@/shared/mascots/sprites";
import { MascotSprite } from "@/shared/ui/mascot-sprite";

import styles from "./challenge-result-view.module.css";

export function SoloVictoryMascot() {
  return (
    <MascotSprite className={styles.victoryMascot} src={victorySprite}>
      <span className={styles.accent}>
        <Sparkle size={20} />
      </span>
    </MascotSprite>
  );
}
