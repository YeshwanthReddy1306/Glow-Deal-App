import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { supabase } from "./supabase";

// A random id created once per install. It is the only key to this phone's wishlist and alerts,
// so it never leaves the phone except in requests to our own database.
const KEY = "glowdeal.installId";
let cached: string | null = null;

function uuidv4(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c?.randomUUID) return c.randomUUID();
  const b = new Uint8Array(16);
  if (c?.getRandomValues) c.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export async function getInstallId(): Promise<string> {
  if (cached) return cached;
  let id = await AsyncStorage.getItem(KEY);
  if (!id) {
    id = uuidv4();
    await AsyncStorage.setItem(KEY, id);
  }
  cached = id;
  return id;
}

/**
 * Asks for notification permission and saves this phone's Expo push token, so price alerts can reach it.
 * Returns false if the user says no, or if we're in a context that can't receive push (emulator, Expo Go).
 */
export async function enablePushAlerts(): Promise<boolean> {
  if (!Device.isDevice) return false;
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("price-alerts", {
      name: "Price alerts",
      // eslint-disable-next-line import/namespace -- re-exported enum the import plugin can't see
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  const status = current.granted ? "granted" : (await Notifications.requestPermissionsAsync()).status;
  if (status !== "granted") return false;

  const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
  if (!projectId) return false; // set after `eas init`; see README
  try {
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await supabase.rpc("register_device", { p_install: await getInstallId(), p_push_token: token });
    return true;
  } catch {
    return false;
  }
}
