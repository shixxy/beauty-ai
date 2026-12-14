export type Product = {
  id: string; brand: string; name: string; country: string; category: string;
  price_twd: number; original_price: string; volume_ml: number;
  ingredients: string[]; tags: string[]; description: string; image_url?: string | null;
  source_url?: string | null; updated_at?: string;
};
export type AIResult = {
  translated_name?: string;
  summary: string;
  ingredient_explanations: { name: string; purpose: string; caveat?: string }[];
  usage_notes: string[];
  suitability: string[];
  disclaimer: string;
};