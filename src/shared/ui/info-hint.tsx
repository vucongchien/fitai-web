import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";

/** A (!) icon that shows its bubble on hover, or while the surrounding control has focus. */
export function InfoHint({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="info-hint">
      <CircleAlert aria-label={label} role="img" size={16} />
      <span className="info-hint__bubble" role="tooltip">
        {children}
      </span>
    </span>
  );
}
