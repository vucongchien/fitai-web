import { useState } from "react";

import { CredentialFlow } from "../auth/credential-flow";
import { useAuth } from "../auth/provider";

export default function AccountScreen() {
  const { generation } = useAuth();
  const [revision, setRevision] = useState(0);
  return (
    <CredentialFlow
      key={`${generation}:${revision}`}
      mode="register"
      onRestart={() => setRevision((value) => value + 1)}
    />
  );
}
