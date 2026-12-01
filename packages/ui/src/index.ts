"use client";

export {
  ArrowRight2,
  Building,
  CalendarTick,
  Category,
  ColorSwatch,
  Eye,
  EyeSlash,
  Global,
  Home2,
  Location,
  Lock1,
  Logout,
  MagicStar,
  MessageText,
  Moon,
  Notification,
  People,
  ProfileCircle,
  ScanBarcode,
  Setting2,
  ShieldTick,
  Sun1,
  TickCircle,
  TrendUp,
  UserAdd,
  Verify,
  Wallet3,
  Warning2,
} from "iconsax-reactjs";

export const DEFAULT_BRAND_PRIMARY = "#0071E3";

export type AppearanceMode = "light" | "tinted" | "dark";
export type DensityMode = "comfortable" | "compact";

export interface AppleColorPreset {
  id: string;
  name: string;
  hex: string;
  description: string;
}

export const APPLE_COLOR_PRESETS: readonly AppleColorPreset[] = [
  { id: "apple-blue", name: "Apple Blue", hex: "#0071E3", description: "Signature crisp Cupertino blue" },
  { id: "titanium-indigo", name: "Titanium Indigo", hex: "#5E5CE6", description: "Refined macOS / iOS indigo" },
  { id: "serendib-teal", name: "Serendib Teal", hex: "#0F766E", description: "Calm Sri Lankan emerald-teal" },
  { id: "forest-emerald", name: "Emerald", hex: "#248A3D", description: "Fresh academic green" },
  { id: "sunset-coral", name: "Coral", hex: "#FF3B30", description: "Vibrant Apple coral red" },
  { id: "warm-amber", name: "Warm Amber", hex: "#C96A00", description: "Editorial gold accent" },
  { id: "space-graphite", name: "Space Graphite", hex: "#1D1D1F", description: "Pro monochrome titanium" },
] as const;

export function hexToRgbTriplet(hex: string): string {
  const clean = hex.replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return "0, 113, 227";
  }
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}
