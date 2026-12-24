import OfficialPrice, { getVerifiedOfficialPrice } from "./OfficialPrice";
import CrossSourceCompare, { useExternalCompare } from "./CrossSourceCompare";
import { useEffect, useMemo, useState } from "react";
import { Search, Sparkles, Heart, Scale, ArrowLeft, Check, Droplets, Database, Globe, Loader2, AlertCircle, WandSparkles } from "lucide-react";
import { demoProducts } from "./data";
import { callBeautyAI, hasSupabase, supabase } from "./lib";
import type { Product, AIResult } from "./types";
import ScreenshotAnalysis from "./ScreenshotAnalysis";
import UrlAnalysis from "./UrlAnalysis";
import {
  getProductSize, safeHttpsUrl
} from "./types";
function getUnitPrice(p: Product): number | null {
  const price = getVerifiedOfficialPrice(p);
  const size = getProductSize(p);
  return price !== null && size.value !== null && size.unit ? price / size.value : null;
}
function productUnitPriceLabel(p: Product): string {
  const price = getUnitPrice(p);
  const unit = getProductSize(p).unit;
  return price !== null && unit ? `NT$${price.toFixed(2)} / ${unit}（歷史售價）` : "單價資料不足";
}
function comparableUnitPrices(products: Product[]): boolean {
  return products.length >= 2 && products.every(p => p.category === products[0].category && getProductSize(p).unit === getProductSize(products[0]).unit && getUnitPrice(p) !== null);
}
function productPriceBasis(p: Product): string {
  return getVerifiedOfficialPrice(p) === null ? "未核對，請以官網為準" : "官網已核對歷史售價，非即時";
}
function aiProduct(p: Product) {
  return { ...p, price_twd: getVerifiedOfficialPrice(p), original_price: null,
    price_amount: null, price_currency: null, price_checked_at: null,
    official_price_twd: getVerifiedOfficialPrice(p),
