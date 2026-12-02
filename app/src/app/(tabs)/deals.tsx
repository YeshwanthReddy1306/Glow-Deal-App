import { useCallback, useState } from "react";
import { FlatList, RefreshControl, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { bestDeals, timeAgo, type Deal } from "@/lib/api";
import { colors } from "@/lib/theme";
import { Empty, Loading, Screen } from "@/components/ui";
import { ProductRow } from "@/components/ProductRow";

export default function Deals() {
  const insets = useSafeAreaInsets();
  const [deals, setDeals] = useState<Deal[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setDeals(await bestDeals(50));
    } catch {
      setDeals([]);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <Screen>
      <FlatList
        data={deals ?? []}
        keyExtractor={(d) => d.variant_id}
        contentContainerStyle={{ paddingTop: insets.top + 28, paddingHorizontal: 20, paddingBottom: 32, gap: 10 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
        ListHeaderComponent={
          <View style={{ gap: 4, marginBottom: 8 }}>
            <Text style={{ fontSize: 26, fontWeight: "600", color: colors.text }}>Deals</Text>
            <Text style={{ fontSize: 14, color: colors.muted }}>Biggest discounts below MRP, across all stores.</Text>
          </View>
        }
        ListEmptyComponent={deals === null ? <Loading /> : <Empty title="No deals yet" body="Pull down to refresh." />}
        renderItem={({ item: d }) => (
          <ProductRow
            productId={d.product_id}
            variantId={d.variant_id}
            brand={d.brand}
            name={`${d.name}, ${d.variant_label}`}
            price={d.price}
            strike={d.mrp}
            sub={`${d.discount_pct}% off on ${d.store_name} · ${timeAgo(d.checked_at)}`}
            subTone="deal"
          />
        )}
      />
    </Screen>
  );
}
