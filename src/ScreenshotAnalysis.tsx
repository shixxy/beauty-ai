import { useEffect, useState } from "react";
import { Camera, Sparkles, Loader2, AlertCircle } from "lucide-react";
import { callBeautyAI, hasSupabase } from "./lib";

type Result = Record<string, unknown>;

const text = (v: unknown) =>
  typeof v === "string" ? v.trim() : "";

const list = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.filter((x): x is string => typeof x === "string")
    : [];

export default function ScreenshotAnalysis() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }

    const url = URL.createObjectURL(file);
    setPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [file]);

  function selectImage(newFile: File | undefined) {
    setError("");
    setResult(null);
    setFile(null);

    if (!newFile) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(newFile.type)) {
      setError("請上傳 JPG、PNG 或 WEBP 圖片。");
      return;
    }

    if (newFile.size > 3 * 1024 * 1024) {
      setError("圖片大小不可超過 3 MB。");
      return;
    }

    setFile(newFile);
  }

  async function analyzeScreenshot() {
    if (!file || loading) return;

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => {
          const value = String(reader.result ?? "");
          const data = value.split(",")[1];

          if (data) resolve(data);
          else reject(new Error("無法讀取圖片。"));
        };

        reader.onerror = () => reject(new Error("圖片讀取失敗。"));
        reader.readAsDataURL(file);
      });

      const data = await callBeautyAI("analyze_screenshot", {
        image: {
          mimeType: file.type,
          data: base64
        }
      });

      if (!data || typeof data.recognized !== "boolean") {
        throw new Error("AI 回傳的分析格式不正確。");
      }

      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "圖片分析失敗，請稍後再試。");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="section">
      <span className="eyebrow">AI IMAGE ANALYSIS</span>
      <h2>AI 商品截圖辨識</h2>

      <p className="muted">
        看不懂國外美妝商品資訊？
        上傳商品截圖，讓 AI 幫你翻譯並整理重點。
      </p>

      <div className="two-col">
        <article className="panel">
          <div className="panel-title">
            <Camera size={22} />
            <h3>上傳商品截圖</h3>
          </div>

          <p>支援 JPG、PNG、WEBP，最大 3 MB。</p>

          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={loading}
            onChange={e => selectImage(e.target.files?.[0])}
          />

          {preview && (
            <img
              src={preview}
              alt="商品截圖預覽"
              style={{
                width: "100%",
                maxHeight: 400,
                objectFit: "contain",
                borderRadius: 16,
                marginTop: 20
              }}
            />
          )}

          <p className="hint">
            圖片將傳送至 Gemini AI 進行分析，請勿上傳含有個人資料的截圖。
          </p>

          <button
            className="primary"
            disabled={!file || loading || !hasSupabase}
            onClick={analyzeScreenshot}
          >
            {loading
              ? <Loader2 className="spin" size={18} />
              : <Sparkles size={18} />}
            {loading ? "AI 正在辨識商品..." : "開始 AI 截圖辨識"}
          </button>

          {error && (
            <p className="error">
              <AlertCircle size={16} /> {error}
            </p>
          )}
        </article>

        <article className="panel ai-panel">
          <div className="panel-title">
            <Sparkles size={20} />
            <h3>AI 辨識結果</h3>
          </div>

          {!result && (
            <p className="muted">
              {loading
                ? "正在讀取圖片中的商品資訊及成分，請稍候。"
                : "上傳商品截圖後，分析結果將顯示於此。"}
            </p>
          )}

          {result && result.recognized === false && (
            <div>
              <h4>未能辨識商品</h4>
              <p>請嘗試上傳文字更清楚的商品截圖。</p>
              {list(result.missing_information).map((x, i) =>
                <p key={i}>{x}</p>
              )}
            </div>
          )}

          {result && result.recognized === true && (
            <div className="ai-result">
              <h3>{text(result.brand)}</h3>
              <h2>{text(result.translated_name) || text(result.name) || "未辨識商品名稱"}</h2>

              <p className="muted">{text(result.name)}</p>

              <h4>基本商品資訊</h4>
              <p>品牌：{text(result.brand) || "未提供"}</p>
              <p>商品分類：{text(result.category) || "未提供"}</p>
              <p>國家：{text(result.country) || "未提供"}</p>

              <h4>價格與規格</h4>
              <p>原始價格：{text(result.original_price) || "未提供"}</p>
              <p>幣別：{text(result.currency) || "未提供"}</p>
              <p>
                容量：
                {typeof result.size === "number"
                  ? `${result.size} ${text(result.size_unit)}`
                  : "未提供"}
              </p>

              <h4>中文商品介紹</h4>
              <p>{text(result.description) || "截圖未提供商品說明。"}</p>

              <h4>商品特色</h4>
              <ul>
                {list(result.features).map((x, i) =>
                  <li key={i}>{x}</li>
                )}
              </ul>

              <h4>辨識到的成分</h4>
              <div className="tag-row">
                {list(result.ingredients).map((x, i) =>
                  <span className="tag" key={i}>{x}</span>
                )}
              </div>

              <h4>AI 成分解析</h4>
              {Array.isArray(result.ingredient_explanations) &&
                result.ingredient_explanations.map((x, i) => {
                  if (!x || typeof x !== "object") return null;
                  return (
                    <div className="explain" key={i}>
                      <b>{text(x.name)}</b>
                      <p>{text(x.purpose)}</p>
                      <small>{text(x.caveat)}</small>
                    </div>
                  );
                })}

              <h4>使用提醒</h4>
              <ul>
                {list(result.usage_notes).map((x, i) =>
                  <li key={i}>{x}</li>
                )}
              </ul>

              <h4>尚缺少的商品資訊</h4>
              <ul>
                {list(result.missing_information).map((x, i) =>
                  <li key={i}>{x}</li>
                )}
              </ul>

              <p className="hint">
                {text(result.disclaimer) ||
                  "AI 辨識可能有誤差，請以實際商品標示為準。"}
              </p>
            </div>
          )}
        </article>
      </div>
    </section>
  );
}
