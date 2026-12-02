import { NativeTabs } from "expo-router/unstable-native-tabs";

import { colors, fonts } from "../../ui/primitives";

export default function TabLayout() {
  return (
    <NativeTabs
      backgroundColor={colors.surface}
      tintColor={colors.blue}
      indicatorColor={colors.blueSoft}
      iconColor={{ default: colors.muted, selected: colors.ink }}
      labelStyle={{
        default: { fontFamily: fonts.body, fontSize: 11, color: colors.muted },
        selected: { fontFamily: fonts.body, fontSize: 11, fontWeight: "600", color: colors.ink },
      }}
      labelVisibilityMode="labeled"
      backBehavior="initialRoute"
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon src={require("../../../assets/icons/home.png")} />
        <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="nutrition">
        <NativeTabs.Trigger.Icon src={require("../../../assets/icons/nutrition.png")} />
        <NativeTabs.Trigger.Label>Nutrition</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="roadmap">
        <NativeTabs.Trigger.Icon src={require("../../../assets/icons/workout.png")} />
        <NativeTabs.Trigger.Label>Workout</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="community">
        <NativeTabs.Trigger.Icon src={require("../../../assets/icons/community.png")} />
        <NativeTabs.Trigger.Label>Community</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Icon src={require("../../../assets/icons/profile.png")} />
        <NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
