import { Tabs } from "expo-router";
import { Text } from "react-native";
import { colors } from "@/lib/theme";

// Text-only tabs, as in the approved mockup.
function TabLabel({ title, focused }: { title: string; focused: boolean }) {
  return <Text style={{ fontSize: 14, fontWeight: focused ? "700" : "400", color: focused ? colors.accent : colors.muted }}>{title}</Text>;
}
const label = (title: string) =>
  function Label({ focused }: { focused: boolean }) {
    return <TabLabel title={title} focused={focused} />;
  };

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
