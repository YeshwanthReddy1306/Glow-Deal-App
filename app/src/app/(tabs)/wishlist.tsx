import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { myWishlist, type WishItem } from "@/lib/api";
import { colors, font } from "@/lib/theme";
import { Card, Empty, ImageBox, Loading, Price, Screen } from "@/components/ui";

export default function Wishlist() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [items, setItems] = useState<WishItem[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems(await myWishlist());
    } catch {
      setItems([]);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <Screen>
      <FlatList
        data={items ?? []}
        keyExtractor={(w) => w.variant_id}
        contentContainerStyle={{ paddingTop: insets.top + 28, paddingHorizontal: 20, paddingBottom: 32, gap: 12 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
        ListHeaderComponent={
          <View style={{ gap: 4, marginBottom: 6 }}>
            <Text style={{ fontSize: 26, fontWeight: "600", color: colors.text }}>Wishlist</Text>
            <Text style={{ fontSize: 14, color: colors.muted }}>{"We'll tell you when these get cheaper."}</Text>
          </View>
        }
        ListEmptyComponent={
          items === null ? <Loading /> : <Empty title="Nothing saved yet" body="Tap the heart on any product to save it here." />
        }
        renderItem={({ item: w }) => {
          const hit = w.target_price != null && w.best_price != null && w.best_price <= w.target_price;
          return (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: "/product/[id]", params: { id: w.product_id, variant: w.variant_id } })}
            >
              <Card highlight={hit} style={{ gap: 12 }}>
                <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
                  <ImageBox />
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={{ fontSize: font.body, fontWeight: "500", color: colors.text }}>
                      {w.brand} {w.name}, {w.variant_label}
                    </Text>
                    <View style={{ flexDirection: "row", gap: 6, alignItems: "baseline" }}>
                      <Price value={w.best_price} />
                      {w.best_store ? <Text style={{ fontSize: font.small, color: colors.muted }}>on {w.best_store}</Text> : null}
                    </View>
                  </View>
                </View>
                <View style={{ padding: 10, borderRadius: 10, backgroundColor: hit ? colors.dealBg : colors.bg }}>
                  <Text style={{ fontSize: font.small, fontWeight: hit ? "600" : "400", color: hit ? colors.dealDark : colors.muted }}>
                    {w.target_price == null
                      ? "No alert set · tap to add one"
                      : hit
                        ? `Price is at or below your alert of ₹${Math.round(w.target_price)}`
                        : `Alert set at ₹${Math.round(w.target_price)}${w.best_price != null ? ` · ₹${Math.round(w.best_price - w.target_price)} to go` : ""}`}
                  </Text>
                </View>
              </Card>
            </Pressable>
          );
        }}
      />
    </Screen>
  );
}
