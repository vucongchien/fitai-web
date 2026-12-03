import { useState } from "react";

import { useAuth } from "../auth/provider";
import { Injuries } from "../profile/injuries";
export default function InjuryScreen() {
  const { sessionKey } = useAuth();
  const [revision, setRevision] = useState(0);
  return (
    <Injuries
      key={`${sessionKey}:${revision}`}
      onReloaded={() => setRevision((value) => value + 1)}
    />
  );
}
