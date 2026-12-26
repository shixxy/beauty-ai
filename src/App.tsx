import OfficialPrice from "./OfficialPrice";
import CrossSourceCompare, {
  useExternalCompare
} from "./CrossSourceCompare";

import {
  useEffect,
  useMemo,
  useState
} from "react";

import {
  Search,
  Sparkles,
  Heart,
  Scale,
  ArrowLeft,
  Check,
  Droplets,
  Database,
  Globe,
  Loader2,
  AlertCircle,
  WandSparkles
} from "lucide-react";

import { demoProducts } from "./data";

import {
  callBeautyAI,
  hasSupabase,
  supabase
} from "./lib";

import type {
  Product,
  AIResult
} from "./types";

import ScreenshotAnalysis from "./ScreenshotAnalysis";
import UrlAnalysis from "./UrlAnalysis";

import {
  getProductSize,
  productPriceLabel,
  productPriceBasis,
  productUnitPriceLabel,
  isCatalogSnapshot,
  safeHttpsUrl,
  getVerifiedOfficialPrice
} from "./types";

import { ingredientProfile } from "./ingredientBenefits";

type Tab =
  | "home"
  | "scan"
  | "url"
  | "compare"
  | "recommend"
  | "saved";

const PAGE_SIZE = 18;

type SortOrder =
  | "default"
  | "price-asc"
  | "price-desc"
  | "brand-asc";

function recommendationTags(
  p: Product
): string[] {

  return Array.from(
    new Set([
      ...(p.recommendation_tags ?? []),
      ...(p.tags ?? [])
    ])
  );
}

function matchesGoal(
  p: Product,
  goal: string
): boolean {

  const aliases: Record<string, string[]> = {

    "控油": [
      "控油",
      "油性肌",
      "吸附油脂"
    ],

    "提亮": [
      "提亮",
      "亮采",
      "暗沉肌"
    ],

    "抗老": [
      "抗老",
      "緊緻保養"
    ],

    "毛孔保養": [
      "毛孔保養"
    ],

    "角質調理": [
      "角質調理",
      "去角質"
    ]
  };

  return recommendationTags(p).some(
    tag =>
      (aliases[goal] ?? [goal]).includes(tag)
  );
}

function brandKey(value: string): string {

  return value.trim().toLowerCase();
}

function sortCatalog(
  products: Product[],
  order: SortOrder
): Product[] {

  if (order === "default") {

    return products;
  }

  return [...products].sort((a, b) => {

    if (order === "brand-asc") {

      return (

        a.brand.localeCompare(
          b.brand,
          "en",
          { sensitivity: "base" }
        ) ||

        a.name.localeCompare(
          b.name,
          "en",
          { sensitivity: "base" }
        )
      );
    }

    const pa = getVerifiedOfficialPrice(a);
    const pb = getVerifiedOfficialPrice(b);

    if (pa === null && pb === null) return 0;
    if (pa === null) return 1;
    if (pb === null) return -1;

    return order === "price-asc"
      ? pa - pb
      : pb - pa;
  });
}


// =========================================
// BEAUTY AI 主程式
// =========================================

export default function App() {

  const externalItems =
    useExternalCompare();

  const [allProducts, setProducts] =
    useState<Product[]>(demoProducts);

  const products = allProducts;

  const [tab, setTab] =
    useState<Tab>("home");

  const [query, setQuery] =
    useState("");

  const [category, setCategory] =
    useState("全部");

  const [brandFilter, setBrandFilter] =
    useState("");

  const [sortOrder, setSortOrder] =
    useState<SortOrder>("default");

  const [visibleCount, setVisibleCount] =
    useState(PAGE_SIZE);

  const [selected, setSelected] =
    useState<Product | null>(null);

  const [compare, setCompare] =
    useState<string[]>([]);

  const [saved, setSaved] =
    useState<string[]>([]);

  const [skin, setSkin] =
    useState("不確定");

  const [special, setSpecial] =
    useState("無特殊需求");

  const [extra, setExtra] =
    useState("");

  const [recLoading, setRecLoading] =
    useState(false);

  const [recError, setRecError] =
    useState("");

  const [recResult, setRecResult] =
    useState<{

      intro: string;

      recommendations: {
        product_id: string;
        reason: string;
        caveat: string;
      }[];

      disclaimer: string;

    } | null>(null);

  const [goal, setGoal] =
    useState("保濕");

  const [budget, setBudget] =
    useState("不限");

  const [aiLoading, setAiLoading] =
    useState(false);

  const [aiError, setAiError] =
    useState("");

  const [status, setStatus] = useState(

    hasSupabase

      ? "已設定 Supabase 連線資訊"

      : "展示模式：尚未設定 Supabase"
  );

  const [importText, setImportText] =
    useState("");


// =========================================
// 載入 Supabase 商品資料
// =========================================

  useEffect(() => {

    if (!supabase) return;

    supabase

      .from("products")

      .select("*")

      .order("brand")

      .then(({ data, error }) => {

        if (error) {

          setStatus(
            "Supabase 讀取失敗，使用內建示範資料"
          );

          return;
        }

        if (data?.length) {

          setProducts(data as Product[]);

          const ids = new Set(
            (data as Product[]).map(
              p => p.id
            )
          );

          setCompare(
            old => old.filter(
              id => ids.has(id)
            )
          );

          setSaved(
            old => old.filter(
              id => ids.has(id)
            )
          );

          setStatus(
            `已從 Supabase 載入 ${data.length} 項商品`
          );
        }
      });

  }, []);


// =========================================
// 商品分類與篩選
// =========================================

  const categories = useMemo(() => {

    const preferred = [
      "化妝水",
      "精華液",
      "乳霜",
      "乳液",
      "保養棉片",
      "面膜",
      "潔面",
      "卸妝",
      "防曬",
      "唇部保養",
      "身體保養"
    ];

    const available = new Set(
      products.map(
        p => p.category
      ).filter(Boolean)
    );

    return [

      "全部",

      ...preferred.filter(
        c => available.delete(c)
      ),

      ...available
    ];

  }, [products]);

  const brands = useMemo(() => {

    const labels =
      new Map<string, string>();

    for (const p of products) {

      const key = brandKey(p.brand);

      if (key && !labels.has(key)) {

        labels.set(
          key,
          p.brand.trim()
        );
      }
    }

    return [...labels.entries()].sort(

      (a, b) => a[1].localeCompare(

        b[1],

        "en",

        { sensitivity: "base" }
      )
    );

  }, [products]);

  useEffect(() => {

    setVisibleCount(PAGE_SIZE);

  }, [
    category,
    query,
    brandFilter,
    sortOrder
  ]);

  useEffect(() => {

    if (

      brandFilter &&

      !brands.some(
        ([key]) => key === brandFilter
      )

    ) {

      setBrandFilter("");
    }

  }, [brands, brandFilter]);

  useEffect(() => {

    if (!categories.includes(category)) {

      setCategory("全部");
    }

  }, [categories, category]);

  const filtered = useMemo(

    () => sortCatalog(

      products.filter(p =>

        (
          category === "全部" ||
          p.category === category
        ) &&

        (
          !brandFilter ||
          brandKey(p.brand) === brandFilter
        ) &&

        `${p.brand} ${p.name} ${p.name_zh ?? ""} ${p.country} ${p.category} ${p.ingredients.join(" ")} ${recommendationTags(p).join(" ")}`

          .toLowerCase()

          .includes(
            query.trim().toLowerCase()
          )
      ),

      sortOrder
    ),

    [
      products,
      category,
      query,
      brandFilter,
      sortOrder
    ]
  );

  const filtersActive = Boolean(

    query ||

    category !== "全部" ||

    brandFilter ||

    sortOrder !== "default"
  );

  function clearCatalogFilters() {

    setQuery("");

    setCategory("全部");

    setBrandFilter("");

    setSortOrder("default");

    setVisibleCount(PAGE_SIZE);
  }


// =========================================
// 商品比較及個人化推薦
// =========================================

  const compared = products.filter(
    p => compare.includes(p.id)
  );

  const candidates = products.filter(p => {

    if (!matchesGoal(p, goal)) {

      return false;
    }

    const price =
      getVerifiedOfficialPrice(p);

    if (price === null) return false;

    if (budget === "不限") return true;

    return (

      (
        budget === "500 以下" &&
        price <= 500
      ) ||

      (
        budget === "500–1,000" &&
        price > 500 &&
        price <= 1000
      ) ||

      (
        budget === "1,000–2,000" &&
        price > 1000 &&
        price <= 2000
      ) ||

      (
        budget === "2,000 以上" &&
        price > 2000
      )
    );
  });

  useEffect(() => {

    setRecResult(null);

    setRecError("");

  }, [
    skin,
    goal,
    budget,
    special,
    extra
  ]);

  async function recommend() {

    setRecLoading(true);

    setRecError("");

    setRecResult(null);

    try {

      const result = await callBeautyAI(

        "recommend",

        {

          preferences: {

            skin,

            goal,

            budget,

            special,

            extra,

            instruction:

              "最多推薦三項候選商品。說明成分資料限制，不得推斷未列出的成分不存在。價格僅能使用已核對的 OLIVE YOUNG Global 台灣配送官網價格。若 price_twd 為 null，請標示官網價格待核對，不得自行估算、推測或捏造價格。已核對價格亦非即時報價，不包含運費及其他結帳優惠。"
          },

          products: candidates.map(p => ({

            id: p.id,

            brand: p.brand,

            name: p.name,

            name_zh: p.name_zh,

            category: p.category,

            ingredients: p.ingredients,

            tags: recommendationTags(p),

            description: p.description,

            size_text: getProductSize(p).label,

            price_twd:
              getVerifiedOfficialPrice(p),

            price_status:

              getVerifiedOfficialPrice(p) !== null

                ? "官網價格已核對，非即時"

                : "官網價格待核對"
          }))
        }
      );

      if (
        !Array.isArray(
          result?.recommendations
        )
      ) {

        throw new Error(
          "AI 回傳格式不正確"
        );
      }

      setRecResult({

        ...result,

        recommendations:

          result.recommendations.filter(

            (r: {
              product_id: string
            }) => candidates.some(

              p => p.id === r.product_id
            )
          )

          .slice(0, 3)
      });

    } catch (e) {

      setRecError(

        e instanceof Error

          ? e.message

          : "推薦暫時失敗"
      );

    } finally {

      setRecLoading(false);
    }
  }


// =========================================
// 收藏及商品操作
// =========================================

  const savedProducts = products.filter(

    p => saved.includes(p.id)
  );

  const toggle = (

    id: string,

    list: string[],

    setter: (v: string[]) => void,

    max?: number

  ) => {

    if (list.includes(id)) {

      setter(

        list.filter(x => x !== id)
      );

    } else if (
      !max || list.length < max
    ) {

      setter([
        ...list,
        id
      ]);

    } else {

      window.alert(
        `最多選擇 ${max} 項`
      );
    }
  };

  function openProduct(

    product: Product

  ) {

    setSelected(product);

    setAiError("");
  }

  async function importProduct() {

    if (!importText.trim()) return;

    setAiLoading(true);

    setAiError("");

    try {

      const result = await callBeautyAI(

        "structure_product",

        {
          raw_text: importText
        }
      );

      if (result.product) {

        const p = result.product as Product;

        if (supabase) {

          const { data, error } =

            await supabase

              .from("products")

              .insert({

                ...p,

                id: undefined
              })

              .select()

              .single();

          if (error) throw error;

          setProducts(
            old => [
              data as Product,
              ...old
            ]
          );

        } else {

          setProducts(
            old => [

              {
                ...p,
                id: `local-${Date.now()}`
              },

              ...old
            ]
          );
        }

        setImportText("");

        setStatus(
          "商品資訊已整理並新增"
        );
      }

    } catch (e) {

      setAiError(

        e instanceof Error

          ? e.message

          : "商品整理失敗"
      );

    } finally {

      setAiLoading(false);
    }
  }


// =========================================
// 網站主要畫面
// =========================================

  return (

    <div className="app-shell">

      <header className="topbar">

        <button

          className="brand"

          onClick={() => {

            setTab("home");
            setSelected(null);

          }}
        >

          <span className="brand-mark">

            <Sparkles size={19}/>

          </span>

          <span>

            <b>BEAUTY AI</b>

            <small>

              SMART BEAUTY · SMART CHOICE

            </small>

          </span>

        </button>

        <span className="connection">

          <i/> {status}

        </span>

      </header>

      <nav className="nav-tabs">

        {([

          "home",
          "scan",
          "url",
          "compare",
          "recommend",
          "saved"

        ] as Tab[]).map((t, i) =>

          <button

            key={t}

            className={

              tab === t && !selected

                ? "active"

                : ""
            }

            onClick={() => {

              setTab(t);

              setSelected(null);

            }}
          >

            {[

              "探索商品",
              "AI 截圖辨識",
              "AI 網址辨識",
              "商品比較",
              "AI 推薦",
              "我的收藏"

            ][i]}

            {t === "compare" &&

              (
                compared.length +
                externalItems.length
              ) > 0

                ? " " + (
                    compared.length +
                    externalItems.length
                  )

                : ""
            }

          </button>
        )}

      </nav>

      <main>

        {selected ? (

          <section className="detail-view">

            <button

              className="back-btn"

              onClick={() =>
                setSelected(null)
              }
            >

              <ArrowLeft size={16}/>

              返回商品列表

            </button>

            <div className="detail-hero">

              <div className="product-art large">

                <ProductArtwork

                  product={selected}

                  size={58}
                />

              </div>

              <div>

                <span className="eyebrow">

                  {selected.country} · {selected.category}

                </span>

                <h1>
                  {selected.name}
                </h1>

                <p className="price">

                  {productPriceLabel(selected)}

                </p>

                <p className="muted">

                  {productPriceBasis(selected)}

                </p>

                <OfficialPrice product={selected} />

                <p className="muted">

                  原始標價
                  {selected.original_price || "未提供"}

                  {" · "}

                  {getProductSize(selected).label}

                </p>

                {safeHttpsUrl(
                  selected.source_url
                ) && (

                  <a

                    href={safeHttpsUrl(
                      selected.source_url
                    )}

                    target="_blank"

                    rel="noopener noreferrer"
                  >

                    查看原始商品頁面

                  </a>
                )}

              </div>

            </div>

            <ProductDetailContent

              key={selected.id}

              product={selected}
            />

            <div className="action-row">

              <button

                className="secondary"

                onClick={() =>
                  toggle(
                    selected.id,
                    compare,
                    setCompare,
                    3
                  )
                }
              >

                <Scale size={16}/>

                {compare.includes(selected.id)

                  ? "移出比較"

                  : "加入比較"
                }

              </button>

              <button

                className="secondary"

                onClick={() =>
                  toggle(
                    selected.id,
                    saved,
                    setSaved
                  )
                }
              >

                <Heart size={16}/>

                {saved.includes(selected.id)

                  ? "取消收藏"

                  : "收藏商品"
                }

              </button>

            </div>

          </section>

        ) : (

          <>

            {tab === "home" && (

              <>

                <section className="hero">

                  <div>

                    <span className="eyebrow">

                      YOUR PERSONAL BEAUTY ASSISTANT

                    </span>

                    <h1>

                      讓每一次選購，
                      <em>更簡單。</em>

                    </h1>

                    <p>

                      跨國商品資訊一站整理，
                      從成分理解到價格比較，
                      找到適合自己的保養品。

                    </p>

                    <div

                      className="action-row"

                      style={{

                        display: "flex",

                        flexWrap: "wrap",

                        gap: 10,

                        marginTop: 20,

                        marginBottom: 20
                      }}
                    >

                      <button

                        className="primary"

                        onClick={() =>
                          setTab("scan")
                        }
                      >

                        <Sparkles size={18}/>

                        上傳商品截圖

                      </button>

                      <button

                        className="secondary"

                        onClick={() =>
                          setTab("url")
                        }
                      >

                        <Globe size={18}/>

                        貼上商品網址

                      </button>

                      <button

                        className="secondary"

                        onClick={() =>
                          setTab("recommend")
                        }
                      >

                        <Heart size={18}/>

                        尋找適合我的保養品

                      </button>

                    </div>

                    <div className="hero-foot">

                      <Globe size={15}/>

                      以 OLIVE YOUNG Global 為研究案例

                    </div>

                  </div>

                  <div className="hero-orb">

                    <Sparkles size={48}/>

                    <span>

                      BEAUTY<br/>INTELLIGENCE

                    </span>

                  </div>

                </section>


                {/* 商品探索 */}

                <section className="section">

                  <div className="section-heading">

                    <div>

                      <span className="eyebrow">
                        DISCOVER
                      </span>

                      <h2>
                        探索跨境美妝
                      </h2>

                    </div>

                    <span className="count">

                      {filtered.length} 項商品

                    </span>

                  </div>

                  <div className="searchbar">

                    <Search size={18}/>

                    <input

                      value={query}

                      aria-label="搜尋商品"

                      onChange={e =>
                        setQuery(e.target.value)
                      }

                      placeholder="搜尋品牌、商品名稱或成分..."
                    />

                  </div>

                  <div className="filters">

                    {categories.map(c =>

                      <button

                        key={c}

                        className={
                          category === c
                            ? "selected"
                            : ""
                        }

                        aria-pressed={
                          category === c
                        }

                        onClick={() =>
                          setCategory(c)
                        }
                      >

                        {c}

                      </button>
                    )}

                  </div>

                  <div style={{

                    display: "flex",

                    alignItems: "flex-end",

                    gap: 12,

                    flexWrap: "wrap",

                    margin: "0 0 12px"

                  }}>

                    <label style={{

                      display: "grid",

                      gap: 6,

                      flex: "1 1 200px",

                      minWidth: 0

                    }}>

                      <span style={{

                        fontSize: 13,

                        fontWeight: 600

                      }}>

                        品牌篩選

                      </span>

                      <select

                        value={brandFilter}

                        onChange={e =>
                          setBrandFilter(
                            e.target.value
                          )
                        }

                        style={{

                          width: "100%",

                          minHeight: 46,

                          padding: "10px 12px",

                          border: "1px solid #dce2d9",

                          borderRadius: 12,

                          background: "#fff",

                          color: "#354a3d",

                          font: "inherit"
                        }}
                      >

                        <option value="">
                          全部品牌
                        </option>

                        {brands.map(([key, label]) =>

                          <option

                            key={key}

                            value={key}
                          >

                            {label}

                          </option>
                        )}

                      </select>

                    </label>

                    <label style={{

                      display: "grid",

                      gap: 6,

                      flex: "1 1 200px",

                      minWidth: 0

                    }}>

                      <span style={{

                        fontSize: 13,

                        fontWeight: 600

                      }}>

                        商品排序

                      </span>

                      <select

                        value={sortOrder}

                        onChange={e =>

                          setSortOrder(
                            e.target.value as SortOrder
                          )
                        }

                        style={{

                          width: "100%",

                          minHeight: 46,

                          padding: "10px 12px",

                          border: "1px solid #dce2d9",

                          borderRadius: 12,

                          background: "#fff",

                          color: "#354a3d",

                          font: "inherit"
                        }}
                      >

                        <option value="default">
                          預設排序
                        </option>

                        <option value="price-asc">
                          參考價格：低到高
                        </option>

                        <option value="price-desc">
                          參考價格：高到低
                        </option>

                        <option value="brand-asc">
                          品牌名稱：A–Z
                        </option>

                      </select>

                    </label>

                    {filtersActive && (

                      <button

                        type="button"

                        className="secondary"

                        style={{ minHeight: 46 }}

                        onClick={clearCatalogFilters}
                      >

                        清除篩選

                      </button>
                    )}

                  </div>

                  {(
                    sortOrder === "price-asc" ||

                    sortOrder === "price-desc"
                  ) && (

                    <p

                      className="muted"

                      style={{

                        fontSize: 12,

                        margin: "0 0 16px"
                      }}
                    >

                      依已核對的官網台幣參考價格排序；
                      非即時售價，缺少價格的商品排在最後。

                    </p>
                  )}

                  {filtered.length === 0 && (

                    <Empty text="找不到符合條件的商品。"/>
                  )}

                  <div className="product-grid">

                    {filtered.slice(

                      0,

                      visibleCount

                    ).map(p =>

                      <ProductCard

                        key={p.id}

                        product={p}

                        isSaved={saved.includes(p.id)}

                        isCompared={
                          compare.includes(p.id)
                        }

                        onOpen={() =>
                          openProduct(p)
                        }

                        onSave={() =>
                          toggle(
                            p.id,
                            saved,
                            setSaved
                          )
                        }

                        onCompare={() =>
                          toggle(
                            p.id,
                            compare,
                            setCompare,
                            3
                          )
                        }
                      />
                    )}

                  </div>

                  {filtered.length > visibleCount && (

                    <div style={{

                      textAlign: "center",

                      marginTop: 20

                    }}>

                      <p className="muted">

                        已顯示

                        {Math.min(
                          visibleCount,
                          filtered.length
                        )}

                        {" / "}

                        {filtered.length} 項商品

                      </p>

                      <button

                        className="secondary"

                        onClick={() =>

                          setVisibleCount(
                            n => n + PAGE_SIZE
                          )
                        }
                      >

                        載入更多商品

                      </button>

                    </div>
                  )}

                </section>


                {/* 商品資訊整理 */}

                <section className="section import-panel">

                  <div className="panel-title">

                    <Database size={19}/>

                    <h2>
                      商品資訊整理
                    </h2>

                    <span className="tag">
                      Gemini AI
                    </span>

                  </div>

                  <p className="muted">

                    貼上商品頁面的文字、成分表或商品說明，
                    AI 將協助轉成統一欄位並存入商品資料庫。

                  </p>

                  <textarea

                    value={importText}

                    onChange={e =>
                      setImportText(e.target.value)
                    }

                    placeholder="貼上商品名稱、品牌、容量、價格、成分及商品介紹……"
                  />

                  <button

                    className="primary"

                    disabled={

                      !importText.trim() ||

                      aiLoading ||

                      !hasSupabase
                    }

                    onClick={importProduct}
                  >

                    {aiLoading

                      ? <Loader2
                          className="spin"
                          size={16}
                        />

                      : <Sparkles size={16}/>
                    }

                    AI 整理並新增商品

                  </button>

                  {!hasSupabase && (

                    <p className="hint">

                      目前為展示模式；
                      完成 Supabase 設定後可啟用。

                    </p>
                  )}

                  {aiError && (

                    <p className="error">

                      {aiError}

                    </p>
                  )}

                </section>

              </>
            )}


            {/* AI 截圖辨識 */}

            {tab === "scan" && (

              <ScreenshotAnalysis/>
            )}


            {/* AI 網址辨識 */}

            {tab === "url" && (

              <UrlAnalysis

                onScreenshot={() =>
                  setTab("scan")
                }
              />
            )}


            {/* BEAUTY AI V4 統一商品比較 */}

            {tab === "compare" && (

              <CrossSourceCompare

                key={JSON.stringify([

                  compared.map(p => [

                    p.id,

                    p.updated_at,

                    p.official_price_checked_at,

                    p.official_price_twd,

                    p.official_price_variant,

                    p.size_value,

                    p.size_unit
                  ]),

                  externalItems.map(
                    p => p.id
                  )
                ])}

                databaseProducts={compared}

                onRemoveDatabase={id =>

                  setCompare(

                    old => old.filter(
                      x => x !== id
                    )
                  )
                }
              />
            )}


            {/* AI 個人化推薦 */}

            {tab === "recommend" && (

              <section className="section">

                <span className="eyebrow">

                  PERSONALIZED MATCH

                </span>

                <h2>

                  找到適合你的保養品

                </h2>

                <p className="muted">

                  透過 Gemini AI，
                  依照膚質、需求及預算分析資料庫商品，
                  提供個人化選購建議。

                </p>

                <div

                  className="panel preference"

                  style={{

                    display: "grid",

                    gridTemplateColumns:
                      "repeat(auto-fit,minmax(220px,1fr))",

                    gap: 16
                  }}
                >

                  <label>

                    你的膚質

                    <select

                      disabled={recLoading}

                      value={skin}

                      onChange={e =>
                        setSkin(e.target.value)
                      }
                    >

                      {[

                        "不確定",
                        "乾性肌",
                        "油性肌",
                        "混合肌",
                        "敏感肌",
                        "中性肌"

                      ].map(x =>

                        <option key={x}>
                          {x}
                        </option>
                      )}

                    </select>

                  </label>

                  <label>

                    主要保養需求

                    <select

                      disabled={recLoading}

                      value={goal}

                      onChange={e =>
                        setGoal(e.target.value)
                      }
                    >

                      {[

                        "保濕",
                        "舒緩",
                        "提亮",
                        "控油",
                        "修護",
                        "抗老",
                        "防曬",
                        "毛孔保養",
                        "角質調理"

                      ].map(x =>

                        <option key={x}>
                          {x}
                        </option>
                      )}

                    </select>

                  </label>

                  <label>

                    單項商品預算

                    <select

                      disabled={recLoading}

                      value={budget}

                      onChange={e =>
                        setBudget(e.target.value)
                      }
                    >

                      [

                      {[

                        "不限",
                        "500 以下",
                        "500–1,000",
                        "1,000–2,000",
                        "2,000 以上"

                      ].map(x =>

                        <option key={x}>
                          {x}
                        </option>
                      )}

                    </select>

                  </label>

                  <label>

                    特殊需求

                    <select

                      disabled={recLoading}

                      value={special}

                      onChange={e =>
                        setSpecial(e.target.value)
                      }
                    >

                      {[

                        "無特殊需求",
                        "避免香精",
                        "避免酒精（乙醇）",
                        "容易敏感泛紅"

                      ].map(x =>

                        <option key={x}>
                          {x}
                        </option>
                      )}

                    </select>

                  </label>

                  <label style={{

                    gridColumn: "1 / -1"

                  }}>

                    其他保養需求

                    <textarea

                      disabled={recLoading}

                      value={extra}

                      maxLength={500}

                      onChange={e =>
                        setExtra(e.target.value)
                      }

                      placeholder="例如：兩頰容易乾燥，希望找到清爽、不黏膩的保養品。"

                      style={{

                        width: "100%",

                        minHeight: 90,

                        boxSizing: "border-box",

                        padding: 12,

                        border: "1px solid #d9dfd5",

                        borderRadius: 10,

                        font: "inherit"
                      }}
                    />

                  </label>

                  <button

                    style={{

                      gridColumn: "1 / -1"
                    }}

                    className="primary"

                    disabled={

                      recLoading ||

                      !hasSupabase ||

                      !candidates.length
                    }

                    onClick={recommend}
                  >

                    {recLoading

                      ? <Loader2
                          className="spin"
                          size={16}
                        />

                      : <Sparkles size={16}/>
                    }

                    {recLoading

                      ? "AI 正在分析…"

                      : "開始 AI 個人化推薦"
                    }

                  </button>

                </div>

                {candidates.length > 0 && (

                  <p className="muted">

                    符合需求及價格驗證條件：
                    {candidates.length} 項商品

                  </p>
                )}

                {!candidates.length && (

                  <Empty text="目前沒有同時符合保養需求、預算及官網價格驗證條件的商品，請調整需求或預算。"/>

                )}

                {recError && (

                  <p className="error">
                    {recError}
                  </p>
                )}

                {recResult && (

                  <>

                    <article className="panel ai-panel">

                      <div className="panel-title">

                        <Sparkles size={18}/>

                        <h3>

                          Gemini AI 推薦結果

                        </h3>

                      </div>

                      <p>
                        {recResult.intro}
                      </p>

                      <small>

                        {recResult.disclaimer}

                      </small>

                    </article>

                    {!recResult.recommendations.length && (

                      <Empty text="目前沒有合適的推薦商品。"/>
                    )}

                    <div className="product-grid">

                      {recResult.recommendations.map((r, i) => {

                        const p = candidates.find(

                          x => x.id === r.product_id
                        );

                        if (!p) return null;

                        return (

                          <div key={p.id + i}>

                            <ProductCard

                              product={p}

                              isSaved={
                                saved.includes(p.id)
                              }

                              isCompared={
                                compare.includes(p.id)
                              }

                              onOpen={() =>
                                openProduct(p)
                              }

                              onSave={() =>
                                toggle(
                                  p.id,
                                  saved,
                                  setSaved
                                )
                              }

                              onCompare={() =>
                                toggle(
                                  p.id,
                                  compare,
                                  setCompare,
                                  3
                                )
                              }
                            />

                            <article className="panel ai-panel">

                              <div className="panel-title">

                                <Sparkles size={18}/>

                                <h3>

                                  AI 推薦理由

                                </h3>

                              </div>

                              <p>

                                {r.reason}

                              </p>

                              <h4>

                                注意事項

                              </h4>

                              <p>

                                {r.caveat}

                              </p>

                            </article>

                          </div>

                        );
                      })}

                    </div>

                  </>
                )}

                <p className="muted">

                  推薦僅依現有商品資料分析，
                  無法確認未列出的成分是否存在。
                  價格非即時報價。

                </p>

              </section>
            )}


            {/* 我的收藏 */}

            {tab === "saved" && (

              <section className="section">

                <span className="eyebrow">

                  YOUR COLLECTION

                </span>

                <h2>

                  我的收藏

                </h2>

                {savedProducts.length === 0

                  ? <Empty text="目前還沒有收藏商品。"/>

                  : (

                    <div className="product-grid">

                      {savedProducts.map(p =>

                        <ProductCard

                          key={p.id}

                          product={p}

                          isSaved

                          isCompared={
                            compare.includes(p.id)
                          }

                          onOpen={() =>
                            openProduct(p)
                          }

                          onSave={() =>

                            toggle(
                              p.id,
                              saved,
                              setSaved
                            )
                          }

                          onCompare={() =>

                            toggle(
                              p.id,
                              compare,
                              setCompare,
                              3
                            )
                          }
                        />
                      )}

                    </div>
                  )
                }

              </section>
            )}

          </>
        )}

      </main>

      <footer>

        <b>
          BEAUTY AI
        </b>

        <span>

          DISCOVER · COMPARE · CHOOSE

        </span>

        <small>

          課堂專題原型 · 非 OLIVE YOUNG 官方網站 ·
          價格為參考估算，非即時報價。
          AI 分析僅供一般資訊參考。

        </small>

      </footer>

    </div>

  );
}


// =========================================
// 商品圖片
// =========================================

function ProductArtwork({

  product,

  size

}: {

  product: Product;

  size: number;

}) {

  const url = safeHttpsUrl(
    product.image_url
  );

  const [failedUrl, setFailedUrl] =
    useState("");

  return url && failedUrl !== url

    ? (

      <img

        src={url}

        alt={product.name}

        loading="lazy"

        referrerPolicy="no-referrer"

        onError={() =>
          setFailedUrl(url)
        }

        style={{

          width: "100%",

          height: "100%",

          maxHeight: 260,

          objectFit: "contain"
        }}
      />
    )

    : (

      <>

        <Droplets size={size}/>

        <span>
          {product.brand}
        </span>

      </>
    );
}


// =========================================
// 商品卡片
// =========================================

function ProductCard({

  product: p,

  isSaved,

  isCompared,

  onOpen,

  onSave,

  onCompare

}: {

  product: Product;

  isSaved: boolean;

  isCompared: boolean;

  onOpen: () => void;

  onSave: () => void;

  onCompare: () => void;

}) {

  return (

    <article className="product-card">

      <button

        className="product-art"

        onClick={onOpen}
      >

        <ProductArtwork

          product={p}

          size={36}
        />

      </button>

      <div className="card-content">

        <span className="eyebrow">

          {[

            p.brand,

            p.country,

            p.category

          ].filter(Boolean).join(" · ")}

        </span>

        <h3>
          {p.name}
        </h3>

        <b className="price">

          {productPriceLabel(p)}

        </b>

        <small>

          {productPriceBasis(p)}

        </small>

        <OfficialPrice

          product={p}

          compact
        />

        <small>

          {getProductSize(p).label}

          {" · "}

          {productUnitPriceLabel(p)}

        </small>

        <div className="tag-row">

          {recommendationTags(p)

            .slice(0, 2)

            .map(t =>

              <span

                className="tag"

                key={t}
              >

                {t}

              </span>
            )}

        </div>

        <button

          className="text-button"

          onClick={onOpen}
        >

          查看商品

          <ArrowLeft

            size={13}

            className="rotate"
          />

        </button>

        <div className="card-actions">

          <button onClick={onCompare}>

            {isCompared

              ? <Check size={15}/>

              : <Scale size={15}/>
            }

            {isCompared

              ? "已加入"

              : "比較"
            }

          </button>

          <button onClick={onSave}>

            <Heart

              size={15}

              fill={

                isSaved

                  ? "currentColor"

                  : "none"
              }
            />

            {isSaved

              ? "已收藏"

              : "收藏"
            }

          </button>

        </div>

      </div>

    </article>
  );
}


// =========================================
// 空白資料狀態
// =========================================

function Empty({

  text

}: {

  text: string;

}) {

  return (

    <div className="empty">

      <Search size={28}/>

      <p>
        {text}
      </p>

    </div>
  );
}


// =========================================
// 商品成分資料
// =========================================

type IngredientProduct = Product & {

  ingredient_source_url?: string | null;

  ingredient_scope?: string | null;
};

type IngredientGroup = {

  label: string;

  names: string[];
};

const INGREDIENT_GROUPS: IngredientGroup[] = [

  {
    label: "保濕",

    names: [

      "glycerin",
      "甘油",
      "hyaluronic acid",
      "玻尿酸",
      "sodium hyaluronate",
      "玻尿酸鈉",
      "hydrolyzed hyaluronic acid",
      "水解玻尿酸",
      "sodium hyaluronate crosspolymer",
      "sodium acetylated hyaluronate",
      "betaine",
      "甜菜鹼",
      "hydroxyethyl urea",
      "羥乙基尿素",
      "panthenol",
      "泛醇"
    ]
  },

  {
    label: "潤膚",

    names: [

      "squalane",
      "角鯊烷",
      "petrolatum",
      "凡士林",
      "dimethicone",
      "聚二甲基矽氧烷",
      "caprylic/capric triglyceride",
      "butyrospermum parkii (shea) butter",
      "shea butter",
      "乳木果油"
    ]
  },

  {
    label: "肌膚調理",

    names: [

      "allantoin",
      "尿囊素",
      "niacinamide",
      "菸鹼醯胺",
      "煙醯胺",
      "tocopherol",
      "生育酚",
      "cholesterol",
      "膽固醇",
      "ceramide",
      "ceramide np",
      "ceramide ap",
      "ceramide ns",
      "ceramide as",
      "ceramide ng",
      "ceramide eos",
      "ceramide eop"
    ]
  },

  {
    label: "植物萃取",

    names: [

      "houttuynia cordata extract",
      "houttuynia cordata flower/leaf/stem water",
      "centella asiatica extract",
      "camellia sinensis leaf extract",
      "artemisia princeps leaf extract",
      "glycyrrhiza glabra (licorice) root extract",
      "oryza sativa (rice) extract",
      "aloe barbadensis leaf extract",
      "魚腥草萃取",
      "積雪草萃取",
      "茶葉萃取"
    ]
  },

  {
    label: "酸類成分",

    names: [

      "glycolic acid",
      "甘醇酸",
      "lactic acid",
      "乳酸",
      "salicylic acid",
      "水楊酸",
      "gluconolactone",
      "葡萄糖酸內酯",
      "capryloyl salicylic acid",
      "辛醯水楊酸",
      "mandelic acid",
      "杏仁酸"
    ]
  },

  {
    label: "香料",

    names: [

      "fragrance",
      "parfum",
      "香料",
      "香精"
    ]
  },

  {
    label: "維生素 A 類",

    names: [

      "retinol",
      "視黃醇",
      "retinal",
      "視黃醛",
      "retinyl palmitate",
      "視黃醇棕櫚酸酯"
    ]
  }
];

function ingredientAliases(

  input: string

): string[] {

  const clean = (s: string) => s

    .normalize("NFKC")

    .trim()

    .replace(/\s+/g, " ")

    .toLowerCase();

  const aliases = [clean(input)];

  const fullWidth =
    input.indexOf("（");

  if (

    fullWidth > 0 &&

    input.endsWith("）")

  ) {

    aliases.push(

      clean(
        input.slice(0, fullWidth)
      ),

      clean(
        input.slice(fullWidth + 1, -1)
      )
    );

  } else {

    const ascii = input.match(

      /^(.+?[\u3400-\u9fff].*?)\s*\((.+)\)$/
    );

    if (ascii) {

      aliases.push(

        clean(ascii[1]),

        clean(ascii[2])
      );
    }
  }

  return [

    ...new Set(
      aliases.filter(Boolean)
    )
  ];
}

function ingredientGroup(

  name: string

): string | null {

  const aliases =
    ingredientAliases(name);

  return INGREDIENT_GROUPS.find(

    g => g.names.some(

      n => aliases.includes(n)
    )

  )?.label ?? null;
}

function ingredientDescription(

  product: IngredientProduct

): string {

  const raw =
    product.description ?? "";

  const scope =
    product.ingredient_scope?.trim() ?? "";

  const description =

    scope && raw.startsWith(scope)

      ? raw.slice(scope.length).trim()

      : raw;

  return description

    .replace(

      /美元價格為官網索引參考價[，,]台幣以固定示範匯率\s*32\s*估算[，,]非即時售價。?/g,

      ""
    )

    .replace(

      /台幣為固定示範匯率估算[，,]實際價格與規格以官網為準。?/g,

      ""
    )

    .trim();
}


// =========================================
// 商品詳細資訊與 AI 成分解析
// =========================================

function ProductDetailContent({

  product

}: {

  product: IngredientProduct;

}) {

  const [ai, setAi] =
    useState<AIResult | null>(null);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [showAll, setShowAll] =
    useState(false);

  const [filter, setFilter] =
    useState("全部");

  const [openIngredients, setOpenIngredients] =
    useState<string[]>([]);

  const [expandedNotes, setExpandedNotes] =
    useState(false);

  const ingredients = (

    Array.isArray(product.ingredients)

      ? product.ingredients

      : []

  ).filter(

    (x): x is string =>

      typeof x === "string" &&

      Boolean(x.trim())
  );

  const isTool =
    product.category === "美妝工具";

  const source = safeHttpsUrl(
    product.ingredient_source_url
  );

  const groups = [

    ...new Set(

      ingredients.flatMap(

        x => ingredientProfile(x).tags
      )
    )
  ];

  const filtered = filter === "全部"

    ? ingredients

    : ingredients.filter(

        x => ingredientProfile(x)

          .tags.includes(filter)
      );

  const visible = showAll

    ? filtered

    : filtered.slice(0, 8);

  const flagged = ingredients.filter(
    x =>

      ingredientProfile(x).tags.some(

        t => [

          "去角質",
          "香氣修飾",
          "維生素 A 類"

        ].includes(t)
      ) ||

      [

        "酸類成分",
        "香料",
        "維生素 A 類"

      ].includes(
        ingredientGroup(x) ?? ""
      )
  );

  const aliases = new Set(

    ingredients.flatMap(
      ingredientAliases
    )
  );

  const returned = Array.isArray(
    ai?.ingredient_explanations
  )

    ? ai.ingredient_explanations

    : [];

  const explanations = returned.filter(
    x =>

      typeof x?.name === "string" &&

      ingredientAliases(x.name).some(

        a => aliases.has(a)
      )
  );

  const hiddenCount =

    returned.length -

    explanations.length;

  async function analyze() {

    setLoading(true);

    setError("");

    setAi(null);

    setOpenIngredients([]);

    setExpandedNotes(false);

    try {

      const result = await callBeautyAI(

        "analyze_product",

        { product }
      );

      if (

        !result ||

        typeof result.summary !== "string"
      ) {

        throw new Error(

          "AI 回傳格式不正確，請重新分析。"
        );
      }

      setAi(result as AIResult);

    } catch (e) {

      setError(

        e instanceof Error

          ? e.message

          : "AI 分析暫時無法使用。"
      );

    } finally {

      setLoading(false);
    }
  }


  return (

    <div className="beauty-detail-content">

      <style>{`

        .beauty-detail-content {
          display:grid;
          gap:16px;
        }

        .beauty-detail-content .bd-info {
          display:grid;
          grid-template-columns:
            minmax(0,1fr) minmax(0,1.2fr);
          gap:24px;
        }

        .beauty-detail-content .bd-info>div {
          min-width:0;
        }

        .beauty-detail-content .bd-info>div+div {
          border-left:1px solid #e5e8df;
          padding-left:24px;
        }

        .beauty-detail-content .bd-title {
          display:flex;
          align-items:center;
          justify-content:space-between;
          gap:10px;
          flex-wrap:wrap;
          margin-bottom:10px;
        }

        .beauty-detail-content .bd-title h3,
        .beauty-detail-content .bd-title h4 {
          margin:0;
        }

        .beauty-detail-content .bd-status {
          font-size:11px;
          background:#e9efe4;
          color:#52674f;
          padding:5px 10px;
          border-radius:999px;
          font-weight:600;
        }

        .beauty-detail-content .bd-filters {
          display:flex;
          flex-wrap:wrap;
          gap:6px;
          margin:12px 0;
        }

        .beauty-detail-content .bd-filter {
          border:1px solid #dfe5db;
          background:#fff;
          color:#516852;
          border-radius:20px;
          padding:6px 10px;
          font:inherit;
          font-size:12px;
          cursor:pointer;
        }

        .beauty-detail-content .bd-filter[aria-pressed=true] {
          background:#627b66;
          color:#fff;
          border-color:#627b66;
        }

        .beauty-detail-content .bd-ingredients {
          display:grid;
          gap:10px;
        }

        .beauty-detail-content .bd-ingredient {
          display:grid;
          gap:9px;
          padding:14px;
          background:#f5f6f1;
          border-radius:12px;
          font-size:13px;
          color:#34483a;
        }

        .beauty-detail-content .bd-ingredient>strong {
          overflow-wrap:anywhere;
          min-width:0;
          line-height:1.5;
          font-size:14px;
        }

        .beauty-detail-content .bd-ingredient-tags {
          display:flex;
          flex-wrap:wrap;
          gap:6px;
        }

        .beauty-detail-content .bd-ingredient p {
          font-size:13px;
          line-height:1.8;
          color:#56665a;
          margin:0;
        }

        .beauty-detail-content .bd-group {
          font-size:12px;
          font-weight:500;
          color:#4e654e;
          background:#e1e9db;
          padding:5px 9px;
          border-radius:6px;
        }

        .beauty-detail-content .bd-group.bd-pending {
          background:#f0e7d5;
          color:#735d31;
        }

        .beauty-detail-content .bd-link {
          display:inline-flex;
          align-items:center;
          gap:6px;
          font-size:13px;
          font-weight:600;
          color:#4f6d51;
          text-decoration:underline;
          text-underline-offset:3px;
          overflow-wrap:anywhere;
          max-width:100%;
        }

        .beauty-detail-content .bd-source {
          border:1px solid #e1e6db;
          border-radius:10px;
          padding:12px;
          margin-top:16px;
          background:#f7f9f5;
        }

        .beauty-detail-content .bd-source p,
        .beauty-detail-content .bd-caution p {
          margin:6px 0 0;
          font-size:12px;
          line-height:1.7;
        }

        .beauty-detail-content .bd-caution {
          margin-top:12px;
          background:#fbf7ee;
          border:1px solid #eee3cd;
          padding:12px;
          border-radius:10px;
          color:#665735;
        }

        .beauty-detail-content .bd-caution p {
          color:#665735;
        }

        .beauty-detail-content .bd-header {
          display:flex;
          align-items:flex-start;
          justify-content:space-between;
          gap:16px;
        }

        .beauty-detail-content .bd-header .primary {
          width:auto;
          min-width:160px;
          flex-shrink:0;
        }

        .beauty-detail-content .bd-header p {
          margin:6px 0 0;
        }

        .beauty-detail-content .bd-ai-result {
          border-top:1px solid #dfe5db;
          margin-top:16px;
          padding-top:16px;
        }

        .beauty-detail-content .bd-ai-summary {
          background:#fff;
          border:1px solid #e1e6db;
          border-radius:12px;
          padding:12px 14px;
          margin-bottom:18px;
        }

        .beauty-detail-content .bd-ai-summary p {
          margin:8px 0 0;
        }

        .beauty-detail-content .bd-explains {
          display:grid;
          grid-template-columns:
            repeat(2,minmax(0,1fr));
          align-items:start;
          gap:10px;
        }

        .beauty-detail-content .bd-explain {
          background:#fff;
          border:1px solid #e0e6db;
          border-radius:10px;
          overflow:hidden;
          min-width:0;
        }

        .beauty-detail-content .bd-expand {
          display:flex;
          align-items:center;
          justify-content:space-between;
          gap:8px;
          padding:13px;
          width:100%;
          border:0;
          background:none;
          color:#34483a;
          cursor:pointer;
          text-align:left;
          font:inherit;
          font-weight:600;
        }

        .beauty-detail-content .bd-expand span:first-child {
          min-width:0;
          overflow-wrap:anywhere;
        }

        .beauty-detail-content .bd-expand-body {
          padding:0 13px 13px;
        }

        .beauty-detail-content .bd-expand-body p {
          margin:0 0 8px;
        }

        .beauty-detail-content .bd-expand-body small {
          font-size:12px;
          color:#68736b;
          line-height:1.6;
          display:block;
        }

        .beauty-detail-content .bd-footer {
          margin-top:16px;
          border-top:1px solid #dfe5db;
          padding-top:12px;
        }

        .beauty-detail-content .bd-footer p,
        .beauty-detail-content .bd-footer li {
          font-size:12px;
          color:#69766a;
          line-height:1.7;
        }

        .beauty-detail-content .bd-disclaimer {
          display:block;
          line-height:1.6;
          font-size:11px;
          color:#69766a;
          margin-top:14px;
        }

        @media(max-width:760px) {

          .beauty-detail-content .bd-info {
            grid-template-columns:1fr;
            gap:18px;
          }

          .beauty-detail-content .bd-info>div+div {
            border-left:0;
            border-top:1px solid #e5e8df;
            padding:18px 0 0;
          }

          .beauty-detail-content .bd-explains {
            grid-template-columns:1fr;
          }

          .beauty-detail-content .bd-header {
            flex-direction:column;
          }

          .beauty-detail-content .bd-header .primary {
            width:100%;
          }
        }

      `}</style>


      <article className="panel bd-info">

        <div>

          <h3>

            商品資訊

          </h3>

          <p>

            {ingredientDescription(product) ||

              "尚未提供商品介紹。"
            }

          </p>

          <div className="tag-row">

            {recommendationTags(product).map(t =>

              <span
                className="tag"
                key={t}
              >

                {t}

              </span>
            )}

          </div>

          <p className="muted">

            商品單位價格：

            {productUnitPriceLabel(product)}

          </p>

          {getVerifiedOfficialPrice(product) !== null

            ? (

              <p className="hint">

                單價依已核對的官網價格及規格計算，
                非即時報價。

              </p>
            )

            : isCatalogSnapshot(product) && (

              <p className="hint">

                尚未核對官網價格，
                暫不提供官網單價。

              </p>

            )
          }

          <div className="bd-source">

            <strong>

              成分資料來源與版本

            </strong>

            <p>

              {product.ingredient_scope?.trim() ||

                (

                  isTool

                    ? "本項為美妝工具，不適用化妝品配方成分。"

                    : "尚未提供成分來源或版本細節。"
                )
              }

            </p>

            {source ? (

              <p>

                <a

                  className="bd-link"

                  href={source}

                  target="_blank"

                  rel="noopener noreferrer"
                >

                  <Globe size={14}/>

                  查看成分來源頁面

                </a>

              </p>

            ) : !isTool && (

              <p className="muted">

                未提供可開啟的成分來源連結。

              </p>

            )}

          </div>

        </div>

        <div>

          <div className="bd-title">

            <h3>

              主要成分與功效

            </h3>

            <span className="bd-status">

              {isTool

                ? "不適用"

                : ingredients.length

                  ? `已整理 ${ingredients.length} 項 · 部分摘錄`

                  : "資料不足"
              }

            </span>

          </div>

          {isTool ? (

            <p>

              本項為美妝工具，
              材質請以原廠包裝為準。

            </p>

          ) : ingredients.length ? (

            <>

              <p className="hint">

                每項成分均顯示常見保養用途或配方功能，
                可依需求進行篩選。
                研究及配方用途不等同已證實的商品功效。

              </p>

              <div

                className="bd-filters"

                aria-label="成分功效分類"
              >

                {["全部", ...groups].map(g => (

                  <button

                    type="button"

                    key={g}

                    className="bd-filter"

                    aria-pressed={filter === g}

                    onClick={() => {

                      setFilter(g);

                      setShowAll(false);
                    }}
                  >

                    {g}

                  </button>

                ))}

              </div>

              <div className="bd-ingredients">

                {visible.map((x, i) => {

                  const profile =
                    ingredientProfile(x);

                  return (

                    <div

                      className="bd-ingredient"

                      key={`${x}-${i}`}
                    >

                      <strong>

                        {x}

                      </strong>

                      <div className="bd-ingredient-tags">

                        {profile.tags.map(tag => (

                          <span

                            key={tag}

                            className={`bd-group${
                              tag === "用途待核對" ||

                              tag.includes("研究") ||

                              tag.includes("配方用途")

                                ? " bd-pending"

                                : ""
                            }`}
                          >

                            {tag}

                          </span>

                        ))}

                      </div>

                      <p>

                        {profile.description}

                      </p>

                    </div>
                  );
                })}

              </div>

              {filtered.length > 8 && (

                <button

                  className="bd-filter"

                  style={{ marginTop: 8 }}

                  type="button"

                  onClick={() =>
                    setShowAll(v => !v)
                  }
                >

                  {showAll

                    ? "收合成分"

                    : `顯示全部 ${filtered.length} 項成分`
                  }

                </button>
              )}

              <p className="hint">

                一般成分用途參考：

                <a

                  className="bd-link"

                  href="https://cosmileeurope.eu/"

                  target="_blank"

                  rel="noopener noreferrer"
                >

                  COSMILE

                </a>

                {" · "}

                <a

                  className="bd-link"

                  href="https://single-market-economy.ec.europa.eu/sectors/cosmetics/cosmetic-ingredient-database_en"

                  target="_blank"

                  rel="noopener noreferrer"
                >

                  CosIng

                </a>

                。非逐項成分臨床驗證。

              </p>

              <div className="bd-caution">

                <strong>

                  配方注意事項

                </strong>

                {flagged.length > 0 && (

                  <p>

                    已列出的香料、酸類或維生素 A 類成分：

                    {flagged.join("、")}。

                    請查閱完整成分表及原廠使用標示；
                    實際用途取決於配方與濃度。

                  </p>
                )}

                <p>

                  目前僅為部分成分摘錄，
                  未列出不代表不含有，
                  也無法據此保證適合任何膚質。

                </p>

              </div>

            </>

          ) : (

            <p>

              尚未提供可核對的主要成分。

            </p>

          )}

        </div>

      </article>


      <article className="panel ai-panel">

        <div className="bd-header">

          <div>

            <div className="panel-title">

              <Sparkles size={18}/>

              <h3>

                Gemini AI 商品解析

              </h3>

            </div>

            <p className="muted">

              了解商品重點、成分用途與使用提醒。

            </p>

          </div>

          <button

            className="primary"

            disabled={

              loading ||

              !hasSupabase
            }

            onClick={analyze}
          >

            {loading ? (

              <>

                <Loader2

                  className="spin"

                  size={16}
                />

                分析中

              </>

            ) : (

              <>

                <WandSparkles size={16}/>

                {ai

                  ? "重新 AI 分析"

                  : "開始 AI 分析"
                }

              </>

            )}

          </button>

        </div>

        {!hasSupabase && (

          <p className="hint">

            設定 Supabase 與 Edge Function 後即可啟用 AI。

          </p>
        )}

        {error && (

          <p className="error" role="alert">

            <AlertCircle size={15}/>

            {error}

          </p>
        )}

        {loading && (

          <p role="status" className="muted">

            正在整理商品資訊，請稍候。

          </p>
        )}

        {ai && (

          <div className="bd-ai-result">

            <div className="bd-ai-summary">

              <h4 style={{ margin: 0 }}>

                商品摘要

              </h4>

              <p>

                {ai.summary}

              </p>

            </div>

            {!isTool && (

              <>

                <div className="bd-title">

                  <h4>

                    成分解析（{explanations.length} 項）

                  </h4>

                  {explanations.length > 0 && (

                    <button

                      className="bd-filter"

                      type="button"

                      onClick={() =>

                        setOpenIngredients(

                          openIngredients.length ===
                          explanations.length

                            ? []

                            : explanations.map(

                                (x, i) =>
                                  `${x.name}-${i}`
                              )
                        )
                      }
                    >

                      {openIngredients.length ===
                        explanations.length

                          ? "全部收合"

                          : "全部展開"
                      }

                    </button>

                  )}

                </div>

                {explanations.length > 0 ? (

                  <div className="bd-explains">

                    {explanations.map((x, i) => {

                      const id =
                        `${x.name}-${i}`;

                      const expanded =
                        openIngredients.includes(id);

                      return (

                        <div

                          className="bd-explain"

                          key={id}
                        >

                          <button

                            className="bd-expand"

                            type="button"

                            aria-expanded={expanded}

                            onClick={() =>

                              setOpenIngredients(

                                old => expanded

                                  ? old.filter(
                                      v => v !== id
                                    )

                                  : [...old, id]
                              )
                            }
                          >

                            <span>
                              {x.name}
                            </span>

                            <span aria-hidden="true">

                              {expanded ? "−" : "+"}

                            </span>

                          </button>

                          {expanded && (

                            <div className="bd-expand-body">

                              <p>

                                {x.purpose}

                              </p>

                              {x.caveat && (

                                <small>

                                  注意事項：{x.caveat}

                                </small>

                              )}

                            </div>
                          )}

                        </div>
                      );
                    })}

                  </div>

                ) : (

                  <p className="hint">

                    目前未取得能與商品成分資料對應的解析。

                  </p>

                )}

                {hiddenCount > 0 && (

                  <p className="hint">

                    另有 {hiddenCount} 項 AI 回傳成分名稱
                    無法直接與已列出資料核對，暫不顯示。

                  </p>

                )}

              </>

            )}

            <div className="bd-footer">

              <button

                type="button"

                className="bd-expand"

                aria-expanded={expandedNotes}

                onClick={() =>

                  setExpandedNotes(v => !v)
                }
              >

                <span>

                  使用提醒與可能符合的需求

                </span>

                <span aria-hidden="true">

                  {expandedNotes ? "−" : "+"}

                </span>

              </button>

              {expandedNotes && (

                <div className="bd-expand-body">

                  {Array.isArray(ai.suitability) &&

                    ai.suitability.length > 0 && (

                      <>

                        <h4>

                          可能符合的需求

                        </h4>

                        <div className="tag-row">

                          {ai.suitability.map((x, i) => (

                            <span

                              className="tag"

                              key={i}
                            >

                              {x}

                            </span>

                          ))}

                        </div>

                      </>
                    )}

                  {Array.isArray(ai.usage_notes) &&

                    ai.usage_notes.length > 0 ? (

                      <ul>

                        {ai.usage_notes.map((x, i) => (

                          <li key={i}>

                            {x}

                          </li>

                        ))}

                      </ul>

                    ) : (

                      <p>

                        請依商品原廠標示使用。

                      </p>

                    )}

                </div>
              )}

            </div>

            <small className="bd-disclaimer">

              {ai.disclaimer ||

                "AI 分析僅供選購參考，非醫療建議。"
              }

              成分為部分資料，請以實品標示為準。

            </small>

          </div>

        )}

      </article>

    </div>
  );
}
