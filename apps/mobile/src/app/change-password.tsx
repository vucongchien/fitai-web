import { PasswordForm } from "../auth/password-form";
import { useAuth } from "../auth/provider";
import { Screen } from "../ui/primitives";

export default function ChangePassword() {
  const { sessionKey } = useAuth();
  return (
    <Screen title="Change password">
      <PasswordForm key={sessionKey} />
    </Screen>
  );
}
