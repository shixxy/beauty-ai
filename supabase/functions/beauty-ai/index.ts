import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { GoogleGenerativeAI } from "npm:@google/generative-ai";

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status=200) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, "Content-Type": "application/json" }
});

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const key = Deno.env.get("GEMINI_API_KEY");
  if (!key) return json({ error: "尚未設定 GEMINI_API_KEY。請在 Supabase Edge Function secrets 設定。" }, 503);
  try {
    const body = await req.json();
    const modelName = Deno.env.get("GEMINI_MODEL") ?? "gemini-2.0-flash";
    const genAI = new GoogleGenerativeAI(key);
    const model = genAI.getGenerativeModel({ model: modelName });
    let prompt = "";
    if (body.action === "analyze_product") {
      prompt = `你是美妝商品資訊整理助手。只根據提供的資料分析，不得捏造濃度、功效、適用膚質或安全性結論。若資料不足請明確寫出。將結果以繁體中文 JSON 回傳，格式：{"summary":"簡短摘要","ingredient_explanations":[{"name":"成分名","purpose":"一般化妝品配方中的常見用途","caveat":"必要時提供限制"}],"usage_notes":["使用提醒"],"suitability":["可能符合的需求"],"disclaimer":"非醫療建議；請以完整成分表及產品標示為準"}。商品資料：${JSON.stringify(body.product)}`;
    } else if (body.action === "structure_product") {
      prompt = `將以下原始商品文字整理成繁體中文 JSON，不得猜測未提供的數字；缺漏欄位使用空字串或空陣列。格式：{"product":{"brand":"品牌","name":"商品名","country":"國家","category":"分類","price_twd":0,"original_price":"原幣別價格","volume_ml":0,"ingredients":[],"tags":[],"description":"摘要","source_url":null}}。price_twd 若原文無台幣價格請填 0，不要自行匯率換算。原文：${String(body.raw_text ?? "").slice(0,12000)}`;
    } else if (body.action === "recommend") {
      prompt = `根據候選商品及使用者需求，僅以提供的商品資料提出比較建議。不得做醫療診斷或保證效果。以繁體中文 JSON 回傳 {"intro":"說明","recommendations":[{"product_id":"商品 id","reason":"推薦理由","caveat":"注意事項"}],"disclaimer":"選購參考，請依個人膚況及產品標示判斷"}。需求：${JSON.stringify(body.preferences)}；候選商品：${JSON.stringify(body.products)}`;
    } else return json({ error: "Unsupported action" }, 400);

    const result = await model.generateContent({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.2 }
    });
    const text = result.response.text();
    return json(JSON.parse(text));
  } catch (error) {
    console.error(error);
    return json({ error: error instanceof Error ? error.message : "AI request failed" }, 500);
  }
});