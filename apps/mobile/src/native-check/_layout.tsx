import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

export default function NativeCheckLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ title: "FITAI native test" }} />
    </>
  );
}
