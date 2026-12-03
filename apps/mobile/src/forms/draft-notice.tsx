import { Alert } from "react-native";

import { Action, Body } from "../ui/primitives";

export function DraftNotice({
  loading,
  uncertain,
  onDiscard,
}: {
  loading: boolean;
  uncertain: boolean;
  onDiscard: () => Promise<void>;
}) {
  if (loading) return <Body>Restoring your saved draft…</Body>;
  return (
    <>
      <Body>
        {uncertain
          ? "A previous request may already be saved. Review your latest records before discarding this draft or entering another copy."
          : "Changes are kept on this device for your account. Drafts are removed when you sign out."}
      </Body>
      <Action
        title="Discard local form draft"
        variant="secondary"
        onPress={() =>
          Alert.alert(
            "Discard this local draft?",
            uncertain
              ? "Confirm you have checked the latest server records. This only removes local values; it does not undo a saved record."
              : "Only the unsent values on this device will be removed.",
            [
              { text: "Keep draft", style: "cancel" },
              {
                text: uncertain ? "I checked my records, discard" : "Discard draft",
                style: "destructive",
                onPress: () => {
                  void onDiscard();
                },
              },
            ],
          )
        }
      />
    </>
  );
}
