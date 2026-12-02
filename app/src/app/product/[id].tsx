import { useEffect, useMemo, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import {
  buyUrl, getProduct, getVariantPrices, myWishlist, setAlert, setWishlist, timeAgo, variantLabel,
  type Product, type StorePrice,
} from "@/lib/api";
import { enablePushAlerts } from "@/lib/device";
import { colors, font } from "@/lib/theme";
import { Button, Card, Empty, Loading, Screen } from "@/components/ui";

const NOT_YET: Record<string, string> = {
  scrape: "Price not available right now",
  flipkart_api: "Live price coming soon",
  amazon_api: "Live price coming soon",
};

export default function ProductScreen() {
  const { id, variant } = useLocalSearchParams<{ id: string; variant?: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [variantId, setVariantId] = useState<string | undefined>(variant);
  const [prices, setPrices] = useState<StorePrice[] | null>(null);
  const [saved, setSaved] = useState(false);
  const [target, setTarget] = useState<number | null>(null);
  const [alertOpen, setAlertOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getProduct(id)
      .then((p) => {
        setProduct(p);
        setVariantId((v) => v ?? p.variants[0]?.id);
      })
      .catch(() => setError("Couldn't load this product."));
  }, [id]);

  // Prices + wishlist state for the selected size/shade. State is only set in the async callbacks.
  useEffect(() => {
    if (!variantId) return;
    let live = true;
    Promise.all([getVariantPrices(variantId), myWishlist()])
      .then(([rows, wish]) => {
        if (!live) return;
        setPrices(rows);
        const w = wish.find((x) => x.variant_id === variantId);
        setSaved(!!w);
        setTarget(w?.target_price ?? null);
      })
      .catch(() => live && setPrices([]));
    return () => {
      live = false;
    };
  }, [variantId]);

  const current = product?.variants.find((v) => v.id === variantId);
  const best = useMemo(() => prices?.find((p) => p.price != null && p.in_stock), [prices]);
  const hasShades = !!product?.variants.some((v) => v.shade_name);

  async function toggleSave() {
    if (!variantId) return;
    const next = !saved;
    setSaved(next);
    try {
      await setWishlist(variantId, next);
    } catch {
      setSaved(!next);
    }
  }

  if (error) return <Screen><Empty title={error} /></Screen>;
  if (!product || !current) return <Screen><Loading /></Screen>;

  return (
    <Screen>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable onPress={toggleSave} accessibilityRole="button" accessibilityLabel={saved ? "Remove from wishlist" : "Add to wishlist"} hitSlop={12}>
              <Text style={{ fontSize: 15, fontWeight: "600", color: colors.accent }}>{saved ? "♥ Saved" : "♡ Save"}</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 4, gap: 18, paddingBottom: 40 }}>
        <View style={{ height: 200, borderRadius: 20, backgroundColor: colors.placeholder }} />

        <View style={{ gap: 6 }}>
          <Text style={{ fontSize: font.tiny, fontWeight: "600", color: colors.muted, textTransform: "uppercase", letterSpacing: 0.5 }}>{product.brand}</Text>
          <Text style={{ fontSize: 22, fontWeight: "600", color: colors.text, lineHeight: 28 }}>{product.name}</Text>
          <Text style={{ fontSize: 14, color: colors.muted }}>
            {variantLabel(current)}{current.mrp ? ` · MRP ₹${Math.round(current.mrp)}` : ""}
          </Text>
        </View>

        {product.variants.length > 1 ? (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 14, color: colors.muted }}>
              {hasShades ? "Shade" : "Size"}: <Text style={{ color: colors.text, fontWeight: "600" }}>{hasShades ? current.shade_name : variantLabel(current)}</Text>
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
              {product.variants.map((v) => {
                const on = v.id === variantId;
                return hasShades && v.shade_hex ? (
                  <Pressable
                    key={v.id}
                    onPress={() => { if (v.id !== variantId) { setPrices(null); setVariantId(v.id); } }}
                    accessibilityRole="button"
                    accessibilityLabel={`Shade ${v.shade_name}`}
                    accessibilityState={{ selected: on }}
                    style={{ width: 44, height: 44, borderRadius: 22, padding: 3, borderWidth: 2, borderColor: on ? colors.text : colors.border, backgroundColor: colors.card }}
                  >
                    <View style={{ flex: 1, borderRadius: 20, backgroundColor: v.shade_hex }} />
                  </Pressable>
                ) : (
                  <Pressable
                    key={v.id}
                    onPress={() => { if (v.id !== variantId) { setPrices(null); setVariantId(v.id); } }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: on ? colors.accent : colors.border, backgroundColor: colors.card }}
                  >
                    <Text style={{ color: on ? colors.accent : colors.text, fontWeight: on ? "600" : "400" }}>{variantLabel(v)}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={{ fontSize: font.tiny, color: colors.muted }}>Prices below are for this exact {hasShades ? "shade" : "size"}.</Text>
          </View>
        ) : null}

        {prices === null ? (
          <Loading />
        ) : (
          <>
            {best ? (
              <View style={{ padding: 16, borderRadius: 16, backgroundColor: colors.dealBg, gap: 4 }}>
                <Text style={{ fontSize: font.small, fontWeight: "600", color: colors.dealDark }}>Best price right now</Text>
                <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
                  <Text style={{ fontSize: 28, fontWeight: "700", color: colors.text }}>₹{Math.round(best.price!)}</Text>
                  <Text style={{ fontSize: 15, color: colors.text }}>on {best.store_name}</Text>
                </View>
                <Text style={{ fontSize: font.small, color: "#4A5A51" }}>
                  {current.mrp && current.mrp > best.price! ? `You save ₹${Math.round(current.mrp - best.price!)} vs MRP · ` : ""}
                  {timeAgo(best.checked_at)}
                </Text>
              </View>
            ) : (
              <Card>
                <Text style={{ fontSize: 14, color: colors.muted }}>No in-stock price found for this {hasShades ? "shade" : "size"} yet.</Text>
              </Card>
            )}

            <View style={{ gap: 10 }}>
              <Text style={{ fontSize: 17, fontWeight: "600", color: colors.text }}>Prices across stores</Text>
              {prices.map((p) => {
                const isBest = p.listing_id === best?.listing_id;
                const has = p.price != null;
                return (
                  <Card key={p.listing_id} highlight={isBest} style={{ flexDirection: "row", alignItems: "center", gap: 12, opacity: has ? 1 : 0.65 }}>
                    <View style={{ flex: 1, gap: 3 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <Text style={{ fontSize: font.body, fontWeight: "600", color: colors.text }}>{p.store_name}</Text>
                        {isBest ? (
                          <Text style={{ fontSize: 11, fontWeight: "700", color: "#FFFFFF", backgroundColor: colors.deal, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: "hidden" }}>BEST</Text>
                        ) : null}
                      </View>
                      <Text style={{ fontSize: font.tiny, color: colors.muted }}>
                        {has ? (p.in_stock === false ? "Out of stock" : timeAgo(p.checked_at)) : NOT_YET[p.source_type] ?? "Price not available"}
                      </Text>
                    </View>
                    <Text style={{ fontSize: 17, fontWeight: "700", color: colors.text }}>{has ? `₹${Math.round(p.price!)}` : "—"}</Text>
                    <Button small label="Buy" variant={isBest ? "solid" : "outline"} onPress={() => WebBrowser.openBrowserAsync(buyUrl(p))} />
                  </Card>
                );
              })}
            </View>

            <Button label={target ? `Alert set at ₹${Math.round(target)} · change` : "Alert me when the price drops"} onPress={() => setAlertOpen(true)} />
            <Text style={{ fontSize: font.tiny, color: colors.muted, textAlign: "center", lineHeight: 18 }}>
              Prices refresh through the day and may change at checkout.{"\n"}We may earn a small commission when you buy.
            </Text>
          </>
        )}
      </ScrollView>

      <AlertSheet
        key={alertOpen ? "open" : "closed"}
        open={alertOpen}
        suggested={best?.price ? Math.floor(best.price * 0.9) : current.mrp ? Math.floor(current.mrp * 0.8) : null}
        existing={target}
        onClose={() => setAlertOpen(false)}
        onSave={async (value) => {
          if (!variantId) return;
          await setAlert(variantId, value);
          setTarget(value);
          if (value != null) setSaved(true);
          setAlertOpen(false);
          if (value != null) {
            const ok = await enablePushAlerts();
            if (!ok) Alert.alert("Alert saved", "Turn on notifications for Glowdeal so we can tell you when the price drops. Until then you'll see it in your Wishlist.");
          }
        }}
      />
    </Screen>
  );
}

function AlertSheet({ open, suggested, existing, onClose, onSave }: {
  open: boolean; suggested: number | null; existing: number | null;
  onClose: () => void; onSave: (v: number | null) => Promise<void>;
}) {
  // Remounted each time it opens (see key above), so the initial value is always fresh.
  const [text, setText] = useState(String(existing ?? suggested ?? ""));
  const value = Number(text.replace(/[^0-9]/g, ""));

  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(46,42,43,0.35)" }} accessibilityLabel="Close" />
      <View style={{ backgroundColor: colors.bg, padding: 20, gap: 14, borderTopLeftRadius: 20, borderTopRightRadius: 20 }}>
        <Text style={{ fontSize: 18, fontWeight: "600", color: colors.text }}>Tell me when it drops to</Text>
        <TextInput
          value={text}
          onChangeText={setText}
          keyboardType="number-pad"
          accessibilityLabel="Target price in rupees"
          style={{ height: 52, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 16, fontSize: 18, backgroundColor: colors.card, color: colors.text }}
        />
        <Button label="Save alert" onPress={() => (value > 0 ? onSave(value) : undefined)} />
        {existing != null ? <Button label="Remove alert" variant="outline" onPress={() => onSave(null)} /> : null}
      </View>
    </Modal>
  );
}
