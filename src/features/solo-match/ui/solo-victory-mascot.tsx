import { Sparkle } from "lucide-react";

import { MascotSprite } from "@/shared/ui/mascot-sprite";

import styles from "./challenge-result-view.module.css";

export function SoloVictoryMascot() {
  return (
    <MascotSprite className={styles.victoryMascot} src="/images/solo-match/victory-sprites.webp">
      <span className={styles.accent}>
        <Sparkle size={20} />
      </span>
    </MascotSprite>
  );
}
