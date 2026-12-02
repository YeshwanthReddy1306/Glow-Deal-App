import { useEffect, useRef, useState } from "react";
import { FlatList, Text, TextInput, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { searchProducts, type SearchResult } from "@/lib/api";
import { colors, font } from "@/lib/theme";
import { Chip, Empty, Loading, Screen } from "@/components/ui";
import { ProductRow } from "@/components/ProductRow";

const CATEGORIES = [
  { id: undefined, label: "All" },
  { id: "skincare", label: "Skincare" },
  { id: "makeup", label: "Makeup" },
  { id: "haircare", label: "Haircare" },
] as const;

export default function Search() {
  const { q: initial = "" } = useLocalSearchParams<{ q?: string }>();
  const [q, setQ] = useState(initial);
  const [cat, setCat] = useState<string | undefined>(undefined);
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const reqId = useRef(0);

  useEffect(() => {
    const id = ++reqId.current;
    const t = setTimeout(async () => {
      try {
        const r = await searchProducts(q.trim(), cat);
        if (id === reqId.current) setResults(r);
      } catch {
        if (id === reqId.current) setResults([]);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [q, cat]);

  return (
    <Screen>
      <View style={{ paddingHorizontal: 20, paddingTop: 8, gap: 14 }}>
        <TextInput
          value={q}
          onChangeText={setQ}
          autoFocus={!initial}
          placeholder="Search face wash, serum, lipstick…"
          placeholderTextColor={colors.muted}
          returnKeyType="search"
          accessibilityLabel="Search products"
          style={{ height: 48, paddingHorizontal: 16, borderWidth: 1, borderColor: colors.border, borderRadius: 14, backgroundColor: colors.card, fontSize: font.body, color: colors.text }}
        />
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          {CATEGORIES.map((c) => (
            <Chip key={c.label} label={c.label} active={cat === c.id} onPress={() => setCat(c.id)} />
          ))}
        </View>
        {results ? (
          <Text style={{ fontSize: font.small, color: colors.muted }}>
            {results.length} product{results.length === 1 ? "" : "s"}
          </Text>
        ) : null}
      </View>
      <FlatList
        data={results ?? []}
        keyExtractor={(r) => r.product_id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 20, paddingTop: 10, gap: 10 }}
        ListEmptyComponent={
          results === null ? <Loading /> : <Empty title="No matches" body="Try a brand or a product type, like “sunscreen”." />
        }
        renderItem={({ item: r }) => (
          <ProductRow
            productId={r.product_id}
            brand={r.brand}
            name={r.name}
            price={r.from_price}
            sub={r.from_price != null ? `from ₹${Math.round(r.from_price)} · ${r.store_count} store${r.store_count === 1 ? "" : "s"} in stock` : r.subcategory}
          />
        )}
      />
    </Screen>
  );
}
