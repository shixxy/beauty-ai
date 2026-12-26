import { ExternalCompareButton } from "./CrossSourceCompare";import { useEffect, useState } from "react";
import {
  Camera,
  Sparkles,
  Loader2,
  AlertCircle,
  Scale,
  Check
} from "lucide-react";
import { callBeautyAI, hasSupabase } from "./lib";

type Result = Record<string, unknown>;

const text = (v: unknown): string =>
  typeof v === "string" ? v.trim() : "";

const list = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.filter((x): x is string => typeof x === "string")
    : [];

function isRecord(v: unknown): v is Result {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

const records = (v: unknown): Result[] =>
  Array.isArray(v) ? v.filter(isRecord) : [];

function TextList({ value }: { value: unknown }) {
  const items = list(value);

  if (!items.length) {
    return <p className="muted">未提供相關資訊。</p>;
  }

  return (
    <ul>
      {items.map((x, i) => <li key={i}>{x}</li>)}
    </ul>
  );
}

function productName(p: Result) {
  return text(p.translated_name) ||
    text(p.name) ||
    "未完整辨識的商品";
}

function productPrice(p: Result) {
  const mainPrice =
    text(p.original_price) ||
    (typeof p.price_amount === "number"
      ? `${text(p.currency) || "幣別未提供"} ${p.price_amount}`
      : "");

  const priceKind = text(p.price_kind);
  const promotionPrice = text(p.promotion_price);
  const promotionNote = text(p.promotion_note);

  return (
    <>
      {priceKind === "sale" ? (
        <span style={{ display: "block" }}>
          商品原價：截圖未顯示
        </span>
      ) : (
        <span style={{ display: "block" }}>
          {priceKind === "original"
            ? "商品原價："
            : priceKind === "listed"
              ? "截圖標示價格："
              : ""}
          {mainPrice || "一般售價未能確認"}
        </span>
      )}

      {(promotionPrice ||
        (priceKind === "sale" && mainPrice)) && (
        <span
          style={{
            display: "block",
            marginTop: 8,
            color: "#56745E",
            fontWeight: 600
          }}
        >
          活動優惠價：
          {promotionPrice || mainPrice}
        </span>
      )}

      {promotionNote && (
        <span
          style={{
            display: "block",
            marginTop: 8,
            fontSize: "0.9em",
            fontWeight: 400
          }}
        >
          {promotionNote}
        </span>
      )}

      {(promotionPrice ||
        promotionNote ||
        priceKind === "sale") && (
        <span
          className="muted"
          style={{
            display: "block",
            marginTop: 8,
            fontSize: "0.8em",
            fontWeight: 400
          }}
        >
          優惠資訊依截圖顯示，實際金額以結帳頁面為準。
        </span>
      )}
    </>
  );
}

function productSize(p: Result) {
  const size = p.size;
  const unit = text(p.size_unit);

  const hasSize =
    typeof size === "number" &&
    Number.isFinite(size) &&
    size > 0 &&
    !!unit;

  const details = [
    ...new Set(
      list(p.size_details)
        .map(item => item.trim())
        .filter(Boolean)
    )
  ];

  return (
    <>
      {hasSize && (
        <span style={{ display: "block" }}>
          {size} {unit}
        </span>
      )}

      {details.map((item, i) => (
        <span
          key={i}
          style={{
            display: "block",
            marginTop: 8
          }}
        >
          {item}
        </span>
      ))}

      {!hasSize && details.length === 0 && (
        <span>
          截圖未提供明確容量或規格。
        </span>
      )}
    </>
  );
}

export default function ScreenshotAnalysis() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  const [selected, setSelected] = useState<number[]>([]);
  const [compareLoading, setCompareLoading] = useState(false);
  const [compareError, setCompareError] = useState("");
  const [compareResult, setCompareResult] = useState<Result | null>(null);

  const products = records(result?.products);

  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }

    const url = URL.createObjectURL(file);
    setPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [file]);

  function resetResults() {
    setResult(null);
    setSelected([]);
    setCompareResult(null);
    setCompareError("");
  }

  function selectImage(newFile: File | undefined) {
    setError("");
    resetResults();
    setFile(null);

    if (!newFile) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(newFile.type)) {
      setError("請上傳 JPG、PNG 或 WEBP 圖片。");
      return;
    }

    if (newFile.size > 3 * 1024 * 1024) {
      setError("圖片不可超過 3 MB。");
      return;
    }

    setFile(newFile);
  }

  async function analyzeScreenshot() {
    if (!file || loading || compareLoading) return;

    setLoading(true);
    setError("");
    resetResults();

    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => {
          const value = String(reader.result ?? "");
          const data = value.split(",")[1];

          if (data) resolve(data);
          else reject(new Error("無法讀取圖片。"));
        };

        reader.onerror = () =>
          reject(new Error("圖片讀取失敗。"));

        reader.readAsDataURL(file);
      });

      const data = await callBeautyAI(
        "analyze_screenshot_multi",
        {
          image: {
            mimeType: file.type,
            data: base64
          }
        }
      );

      if (
        !isRecord(data) ||
        typeof data.recognized !== "boolean" ||
        !Array.isArray(data.products) ||
        (data.recognized && !records(data.products).length)
      ) {
        throw new Error("AI 回傳的分析格式不正確。");
      }

      setResult(data);

    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "圖片分析失敗，請稍後再試。"
      );
    } finally {
      setLoading(false);
    }
  }

  function toggleProduct(index: number) {
    if (compareLoading) return;

    setCompareResult(null);
    setCompareError("");

    if (selected.includes(index)) {
      setSelected(old => old.filter(x => x !== index));
      return;
    }

    if (selected.length >= 3) {
      setCompareError("最多只能選擇 3 項商品。");
      return;
    }

    setSelected(old => [...old, index]);
  }

  async function compareProducts() {
    if (
      selected.length < 2 ||
      selected.length > 3 ||
      compareLoading ||
      loading
    ) return;

    setCompareLoading(true);
    setCompareError("");
    setCompareResult(null);

    try {
      const candidates = selected
        .map(i => products[i])
        .filter(isRecord);

      if (candidates.length !== selected.length) {
        throw new Error("請重新選取要比較的商品。");
      }

      const data = await callBeautyAI(
        "compare_screenshot_products",
        { products: candidates }
      );

      if (!isRecord(data) || !text(data.summary)) {
        throw new Error("AI 回傳的比較格式不正確。");
      }

      setCompareResult(data);

    } catch (e) {
      setCompareError(
        e instanceof Error
          ? e.message
          : "商品比較失敗，請稍後再試。"
      );
    } finally {
      setCompareLoading(false);
    }
  }

  return (
    <section className="section">

      <span className="eyebrow">
        AI IMAGE ANALYSIS
      </span>

      <h2>AI 商品截圖辨識</h2>

      <p className="muted">
        上傳單一商品、多款商品比較圖或跨境電商截圖，
        讓 AI 自動辨識、翻譯及整理商品資訊。
      </p>

      <div className="two-col">

        <article className="panel">

          <div className="panel-title">
            <Camera size={22} />
            <h3>上傳商品截圖</h3>
          </div>

          <p>
            支援 JPG、PNG、WEBP，最大 3 MB，
            每張圖片最多辨識 8 項商品。
          </p>

          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={loading || compareLoading}
            onChange={e => selectImage(e.target.files?.[0])}
          />

          {preview && (
            <img
              src={preview}
              alt="商品截圖預覽"
              style={{
                width: "100%",
                maxHeight: 450,
                objectFit: "contain",
                borderRadius: 16,
                marginTop: 20
              }}
            />
          )}

          <p className="hint">
            圖片將傳送至 Gemini AI 進行分析，
            請勿上傳含有個人資料的截圖。
          </p>

          <button
            className="primary"
            disabled={
              !file ||
              loading ||
              compareLoading ||
              !hasSupabase
            }
            onClick={analyzeScreenshot}
          >
            {loading
              ? <Loader2 className="spin" size={18} />
              : <Sparkles size={18} />}

            {loading
              ? "AI 正在辨識商品..."
              : "開始 AI 截圖辨識"}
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
            <h3>AI 辨識摘要</h3>
          </div>

          {!result && (
            <p className="muted">
              {loading
                ? "AI 正在分辨圖片中的不同商品及文字資訊，請稍候。"
                : "上傳圖片後，AI 將自動辨識並整理商品資訊。"}
            </p>
          )}

          {result?.recognized === false && (
            <div>
              <h3>未能辨識商品</h3>

              <p>請嘗試上傳更清晰的商品圖片。</p>

              <TextList value={result.missing_information} />
            </div>
          )}

          {result?.recognized === true && (
            <>
              <h2>成功辨識 {products.length} 項商品</h2>

              <p>{text(result.summary)}</p>

              <h4>辨識到的商品</h4>

              <ul>
                {products.map((p, i) => (
                  <li key={i}>
                    {text(p.brand)} · {productName(p)}
                  </li>
                ))}
              </ul>

              <h4>接下來可以做什麼？</h4>

              <p>
                查看下方各項商品的詳細資訊。
                若想了解商品差異，可選擇 2 至 3 項進行 AI 比較。
              </p>

              {!!list(result.missing_information).length && (
                <>
                  <h4>圖片資訊限制</h4>
                  <TextList value={result.missing_information} />
                </>
              )}
            </>
          )}

          {result && (
            <p className="hint">
              {text(result.disclaimer)}
            </p>
          )}

        </article>

      </div>

      {result?.recognized === true && (
        <section className="section">

          <div className="section-heading">
            <div>
              <span className="eyebrow">
                RECOGNIZED PRODUCTS
              </span>
              <h2>辨識商品清單</h2>
            </div>

            <span className="count">
              {products.length} 項商品
            </span>
          </div>

          <div className="compare-grid">

            {products.map((p, i) => {

              const isSelected = selected.includes(i);

              return (
                <article className="panel" key={i}>

                  <span className="eyebrow">
                    {text(p.brand) || "品牌未提供"}
                  </span>

                  <h3>{productName(p)}</h3>

                  <p className="muted">
                    {text(p.name)}
                  </p>

                  <div className="tag-row">
                    <span className="tag">
                      {text(p.category) || "分類未提供"}
                    </span>

                    {text(p.country) && (
                      <span className="tag">
                        {text(p.country)}
                      </span>
                    )}
                  </div>

                  <h4>商品價格</h4>
                  <p className="price">
                    {productPrice(p)}
                  </p>

                  <h4>容量與規格</h4>
                  <p>{productSize(p)}</p>

                  <h4>商品介紹</h4>
                  <p>
                    {text(p.description) || "圖片未提供商品介紹。"}
                  </p>

                  <h4>商品特色</h4>
                  <TextList value={p.features} />

                  <h4>可辨識成分</h4>

                  {list(p.ingredients).length ? (
                    <div className="tag-row">
                      {list(p.ingredients).map((x, j) => (
                        <span className="tag" key={j}>
                          {x}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="muted">
                      未提供完整成分資料。
                    </p>
                  )}

                  <details style={{ marginTop: 16 }}>
                    <summary style={{ cursor: "pointer" }}>
                      成分解析與使用提醒
                    </summary>

                    {records(p.ingredient_explanations).map((x, j) => (
                      <div className="explain" key={j}>
                        <b>{text(x.name)}</b>
                        <p>{text(x.purpose)}</p>
                        <small>{text(x.caveat)}</small>
                      </div>
                    ))}

                    <h4>使用提醒</h4>
                    <TextList value={p.usage_notes} />
                  </details>

                  <h4>尚缺少的資訊</h4>
                  <TextList value={p.missing_information} />

<ExternalCompareButton
  product={p}
  source="screenshot"
/>
                  <button
                    className={isSelected ? "primary" : "secondary"}
                    disabled={compareLoading}
                    onClick={() => toggleProduct(i)}
                  >
                    {isSelected
                      ? <Check size={16} />
                      : <Scale size={16} />}

                    {isSelected
                      ? "已加入比較"
                      : "加入比較"}
                  </button>

                </article>
              );
            })}

          </div>

          {products.length >= 2 && (

            <article
              className="panel ai-panel"
              style={{ marginTop: 24 }}
            >

              <div className="panel-title">
                <Scale size={22} />
                <h3>AI 截圖商品比較</h3>
              </div>

              <p>
                已選擇 {selected.length} / 3 項商品，
                請至少選擇 2 項。
              </p>

              <div className="tag-row">
                {selected.map(i => (
                  <span className="tag" key={i}>
                    {text(products[i]?.brand)} ·{" "}
                    {productName(products[i])}
                  </span>
                ))}
              </div>

              <button
                className="primary"
                disabled={
                  selected.length < 2 ||
                  compareLoading ||
                  loading ||
                  !hasSupabase
                }
                onClick={compareProducts}
              >
                {compareLoading
                  ? <Loader2 className="spin" size={18} />
                  : <Sparkles size={18} />}

                {compareLoading
                  ? "AI 正在比較商品..."
                  : "開始 AI 商品比較"}
              </button>

              {compareError && (
                <p className="error">{compareError}</p>
              )}

              {compareResult && (
                <div className="ai-result">

                  <h3>AI 商品比較結果</h3>

                  <h4>整體比較摘要</h4>
                  <p>{text(compareResult.summary)}</p>

                  <h4>主要成分與保養需求差異</h4>
                  <p>
                    {text(compareResult.ingredient_comparison)}
                  </p>

                  <h4>價格與容量分析</h4>
                  <p>
                    {text(compareResult.price_comparison)}
                  </p>

                  <h4>個別商品優勢與限制</h4>

                  <div className="compare-grid">

                    {records(compareResult.products).map((p, i) => (
                      <article className="panel" key={i}>

                        <h3>{text(p.name)}</h3>

                        <h4>商品優勢</h4>
                        <TextList value={p.strengths} />

                        <h4>商品限制</h4>
                        <TextList value={p.limitations} />

                      </article>
                    ))}

                  </div>

                  <h4>不同需求的選購建議</h4>

                  {records(compareResult.recommendations).map((r, i) => (
                    <div className="explain" key={i}>

                      <b>{text(r.scenario)}</b>

                      <h4>{text(r.product_name)}</h4>

                      <p>{text(r.reason)}</p>

                    </div>
                  ))}

                  <h4>AI 綜合選購建議</h4>

                  <p>{text(compareResult.conclusion)}</p>

                  <p className="hint">
                    {text(compareResult.disclaimer)}
                  </p>

                </div>
              )}

            </article>
          )}

        </section>
      )}

    </section>
  );
}
