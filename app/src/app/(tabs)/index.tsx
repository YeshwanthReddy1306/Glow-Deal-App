import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { bestDeals, timeAgo, type Deal } from "@/lib/api";
import { colors, font } from "@/lib/theme";
import { Chip, Empty, Loading, Screen } from "@/components/ui";
import { ProductRow } from "@/components/ProductRow";

const POPULAR = ["Niacinamide serum", "Lipstick", "Sunscreen", "Kajal", "Face wash", "Hair oil"];

export default function Home() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [deals, setDeals] = useState<Deal[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setDeals(await bestDeals(5));
    } catch {
      setDeals([]);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 28, paddingHorizontal: 20, paddingBottom: 32, gap: 22 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
      >
        <View style={{ gap: 6 }}>
          <Text style={{ fontSize: 15, fontWeight: "700", color: colors.accent, letterSpacing: 0.3 }}>Glowdeal</Text>
          <Text style={{ fontSize: font.h1, fontWeight: "600", color: colors.text, lineHeight: 34 }}>
            Find the best price{"\n"}in one search.
          </Text>
        </View>

        <Pressable
          accessibilityRole="search"
          onPress={() => router.push("/search")}
          style={{ height: 52, justifyContent: "center", paddingHorizontal: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14 }}
        >
          <Text style={{ fontSize: font.body, color: colors.muted }}>Search face wash, serum, lipstick…</Text>
        </Pressable>

        <View style={{ gap: 10 }}>
          <Text style={{ fontSize: font.small, fontWeight: "600", color: colors.muted }}>Popular searches</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginRight: -20 }}>
            {POPULAR.map((q) => (
              <Chip key={q} label={q} onPress={() => router.push({ pathname: "/search", params: { q } })} />
            ))}
          </ScrollView>
        </View>

        <View style={{ gap: 12 }}>
          <Text style={{ fontSize: font.h2, fontWeight: "600", color: colors.text }}>Best deals right now</Text>
          {deals === null ? (
            <Loading />
          ) : deals.length === 0 ? (
            <Empty title="No deals yet" body="Prices are being checked. Pull down to refresh in a few minutes." />
          ) : (
            deals.map((d) => (
              <ProductRow
                key={d.variant_id}
                productId={d.product_id}
                variantId={d.variant_id}
                brand={d.brand}
                name={`${d.name}, ${d.variant_label}`}
                price={d.price}
                strike={d.mrp}
                sub={`${d.discount_pct}% below MRP on ${d.store_name} · ${timeAgo(d.checked_at)}`}
                subTone="deal"
              />
            ))
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}
