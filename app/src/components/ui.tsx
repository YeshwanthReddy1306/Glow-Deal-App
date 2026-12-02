import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { Link, type Href } from "expo-router";
import { colors, font, radius } from "@/lib/theme";

export function Screen({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[{ flex: 1, backgroundColor: colors.bg }, style]}>{children}</View>;
}

export function Chip({ label, href, active, onPress }: { label: string; href?: Href; active?: boolean; onPress?: () => void }) {
  const body = (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={[s.chip, active && { borderColor: colors.accent }]}
    >
      <Text style={[s.chipText, active && { color: colors.accent, fontWeight: "600" }]}>{label}</Text>
    </Pressable>
  );
  return href ? (
    <Link href={href} asChild>
      {body}
    </Link>
  ) : (
    body
  );
}

export function Card({ children, highlight, style }: { children: React.ReactNode; highlight?: boolean; style?: ViewStyle }) {
  return <View style={[s.card, highlight && { borderColor: colors.deal }, style]}>{children}</View>;
}

export function ImageBox({ size = 64 }: { size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: 12, backgroundColor: colors.placeholder }} />;
}

export function Price({ value, size = 17 }: { value: number | null; size?: number }) {
  return <Text style={{ fontSize: size, fontWeight: "700", color: colors.text }}>{value == null ? "—" : `₹${Math.round(value)}`}</Text>;
}

export function Loading() {
  return (
    <View style={{ padding: 40, alignItems: "center" }}>
      <ActivityIndicator color={colors.accent} />
    </View>
  );
}

export function Empty({ title, body }: { title: string; body?: string }) {
  return (
    <View style={{ padding: 32, alignItems: "center", gap: 6 }}>
      <Text style={{ fontSize: font.body, fontWeight: "600", color: colors.text, textAlign: "center" }}>{title}</Text>
      {body ? <Text style={{ fontSize: font.small, color: colors.muted, textAlign: "center" }}>{body}</Text> : null}
    </View>
  );
}

export function Button({ label, onPress, variant = "solid", small }: { label: string; onPress: () => void; variant?: "solid" | "outline"; small?: boolean }) {
  const solid = variant === "solid";
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        s.button,
        small && { height: 40, paddingHorizontal: 14, borderRadius: 10 },
        { backgroundColor: solid ? colors.accent : colors.card, opacity: pressed ? 0.8 : 1 },
      ]}
    >
      <Text style={{ color: solid ? "#FFFFFF" : colors.accent, fontWeight: "600", fontSize: small ? font.small : 16 }}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  chip: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.chip,
  },
  chipText: { fontSize: 14, color: colors.text },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: 14,
  },
  button: {
    height: 52,
    borderRadius: radius.button,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.accent,
  },
});
