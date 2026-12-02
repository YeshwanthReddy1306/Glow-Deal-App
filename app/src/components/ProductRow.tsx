import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { colors, font } from "@/lib/theme";
import { Card, ImageBox, Price } from "./ui";

type Props = {
  productId: string;
  variantId?: string;
  brand: string;
  name: string;
  price: number | null;
  strike?: number | null;
  sub?: string;
  subTone?: "muted" | "deal";
};

export function ProductRow({ productId, variantId, brand, name, price, strike, sub, subTone = "muted" }: Props) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${brand} ${name}`}
      onPress={() =>
        router.push({ pathname: "/product/[id]", params: variantId ? { id: productId, variant: variantId } : { id: productId } })
      }
    >
      <Card style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
        <ImageBox />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ fontSize: font.tiny, fontWeight: "600", color: colors.muted, textTransform: "uppercase", letterSpacing: 0.5 }}>
            {brand}
          </Text>
          <Text style={{ fontSize: font.body, fontWeight: "500", color: colors.text, lineHeight: 20 }}>{name}</Text>
          <View style={{ flexDirection: "row", gap: 8, alignItems: "baseline" }}>
            {price == null ? (
              <Text style={{ fontSize: font.small, color: colors.muted }}>No live price yet</Text>
            ) : (
              <Price value={price} />
            )}
            {strike != null && price != null && strike > price ? (
              <Text style={{ fontSize: font.small, color: colors.muted, textDecorationLine: "line-through" }}>₹{Math.round(strike)}</Text>
            ) : null}
          </View>
          {sub ? (
            <Text style={{ fontSize: font.small, fontWeight: subTone === "deal" ? "600" : "400", color: subTone === "deal" ? colors.deal : colors.muted }}>
              {sub}
            </Text>
          ) : null}
        </View>
      </Card>
    </Pressable>
  );
}
