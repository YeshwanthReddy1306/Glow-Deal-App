import { Tabs } from "expo-router";
import { Text } from "react-native";
import { colors } from "@/lib/theme";

// Text-only tabs, as in the approved mockup.
const label = (title: string) => ({ focused }: { focused: boolean }) => (
  <Text style={{ fontSize: 14, fontWeight: focused ? "700" : "400", color: focused ? colors.accent : colors.muted }}>{title}</Text>
);

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarIcon: () => null,
        tabBarIconStyle: { display: "none" },
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border, height: 64 },
        tabBarItemStyle: { justifyContent: "center" },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Search", tabBarLabel: label("Search") }} />
      <Tabs.Screen name="deals" options={{ title: "Deals", tabBarLabel: label("Deals") }} />
      <Tabs.Screen name="wishlist" options={{ title: "Wishlist", tabBarLabel: label("Wishlist") }} />
    </Tabs>
  );
}
