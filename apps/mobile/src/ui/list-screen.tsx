import type { ReactNode } from "react";
import { FlatList, Text, View, type FlatListProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { styles } from "./primitives";

export function ListScreen<Item>({
  title,
  children,
  ...props
}: Omit<FlatListProps<Item>, "ListHeaderComponent" | "contentContainerStyle"> & {
  title?: string;
  children?: ReactNode;
}) {
  return (
    <SafeAreaView style={styles.safe} edges={["left", "right", "bottom"]}>
      <FlatList
        {...props}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.section}>
            {title ? (
              <Text accessibilityRole="header" style={styles.title}>
                {title}
              </Text>
            ) : null}
            {children}
          </View>
        }
      />
    </SafeAreaView>
  );
}
