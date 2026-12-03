import type { ReactNode } from "react";
import { FlatList, View, type FlatListProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PageHeading, styles } from "./primitives";

export function ListScreen<Item>({
  title,
  description,
  children,
  ...props
}: Omit<FlatListProps<Item>, "ListHeaderComponent" | "contentContainerStyle"> & {
  title?: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <SafeAreaView style={styles.safe} edges={["left", "right", "bottom"]}>
      <FlatList
        {...props}
        keyboardShouldPersistTaps={props.keyboardShouldPersistTaps ?? "handled"}
        keyboardDismissMode={props.keyboardDismissMode ?? "on-drag"}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.section}>
            {title ? <PageHeading title={title} description={description} /> : null}
            {children}
          </View>
        }
      />
    </SafeAreaView>
  );
}
