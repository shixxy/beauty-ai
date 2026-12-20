import CrossSourceCompare, { useExternalCompare } from "./CrossSourceCompare";
import { useEffect, useMemo, useState } from "react";
import { Search, Sparkles, Heart, Scale, ArrowLeft, Check, Droplets, Database, Globe, Loader2, AlertCircle, WandSparkles } from "lucide-react";
import { demoProducts } from "./data";
import { callBeautyAI, hasSupabase, supabase } from "./lib";
import type { Product, AIResult } from "./types";
import ScreenshotAnalysis from "./ScreenshotAnalysis";
import UrlAnalysis from "./UrlAnalysis";
import {
  getProductSize, productPriceLabel, productPriceBasis, productUnitPriceLabel,
  getUnitPrice, comparableUnitPrices, isCatalogSnapshot, safeHttpsUrl
} from "./types";
type Tab = "home" | "scan" | "url" | "compare" | "recommend" | "saved";
const PAGE_SIZE = 18;

export default function App() {
  const externalItems = useExternalCompare();  const [products,setProducts] = useState<Product[]>(demoProducts);
  const [tab,setTab] = useState<Tab>("home");
  const [query,setQuery] = useState("");
  const [category,setCategory] = useState("全部");
  const [visibleCount,setVisibleCount] = useState(PAGE_SIZE);
  const [selected,setSelected] = useState<Product|null>(null);
  const [compare,setCompare] = useState<string[]>([]);
  const [saved,setSaved] = useState<string[]>([]);
  const [skin,setSkin] = useState("不確定");
  const [special,setSpecial] = useState("無特殊需求");
  const [extra,setExtra] = useState("");
  const [recLoading,setRecLoading] = useState(false);
  const [recError,setRecError] = useState("");
  const [recResult,setRecResult] = useState<{
    intro:string;
    recommendations:{
      product_id:string;
      reason:string;
      caveat:string
    }[];
    disclaimer:string
  }|null>(null);

  const [goal,setGoal] = useState("保濕");
  const [budget,setBudget] = useState("不限");
  const [ai,setAi] = useState<AIResult|null>(null);
  const [aiLoading,setAiLoading] = useState(false);
  const [aiError,setAiError] = useState("");
  const [status,setStatus] = useState(
    hasSupabase
      ? "已設定 Supabase 連線資訊"
      : "展示模式：尚未設定 Supabase"
  );
  const [importText,setImportText] = useState("");

  useEffect(()=>{
    if (!supabase) return;
    supabase.from("products").select("*").order("brand").then(({data,error})=>{
      if (error) {
        setStatus("Supabase 讀取失敗，使用內建示範資料");
        return;
      }

      if (data?.length) {
        setProducts(data as Product[]);
        const ids = new Set((data as Product[]).map(p=>p.id));
        setCompare(old=>old.filter(id=>ids.has(id)));
        setSaved(old=>old.filter(id=>ids.has(id)));
        setStatus(`已從 Supabase 載入 ${data.length} 項商品`);
      }
    });
  },[]);

  const categories = useMemo(()=>{
    const preferred=["化妝水","精華液","乳霜","乳液","保養棉片","面膜","潔面","卸妝","防曬","唇部保養","身體保養"];
    const available = new Set(products.map(p=>p.category).filter(Boolean));
    return ["全部", ...preferred.filter(c=>available.delete(c)), ...available];
  },[products]);
  useEffect(()=>{ setVisibleCount(PAGE_SIZE); },[category,query]);
  useEffect(()=>{ if (!categories.includes(category)) setCategory("全部"); },[categories,category]);

  const filtered = useMemo(()=>products.filter(p=>
    (category==="全部" || p.category===category) &&
    `${p.brand} ${p.name} ${p.name_zh ?? ""} ${p.country} ${p.category} ${p.ingredients.join(" ")} ${p.tags.join(" ")}`.toLowerCase().includes(query.trim().toLowerCase())
  ),[products,category,query]);

  const compared = products.filter(p=>compare.includes(p.id));
  const useUnitAwareCompare = externalItems.length>0 ||
    compared.some(p=>getProductSize(p).unit!=="ml");
  const canRankUnitPrice = comparableUnitPrices(compared);
  const cheapest = canRankUnitPrice
    ? compared.reduce((a,b)=>(getUnitPrice(a) ?? Infinity)<=(getUnitPrice(b) ?? Infinity)?a:b)
    : null;

  const candidates = products.filter(p=>
    p.price_twd>0 && (
      budget==="不限" ||
      (budget==="500 以下" && p.price_twd<=500) ||
      (budget==="500–1,000" && p.price_twd>500 && p.price_twd<=1000) ||
      (budget==="1,000–2,000" && p.price_twd>1000 && p.price_twd<=2000) ||
      (budget==="2,000 以上" && p.price_twd>2000)
    )
  );

  useEffect(()=>{
    setRecResult(null);
    setRecError("");
  },[skin,goal,budget,special,extra]);

  async function recommend() {
    setRecLoading(true);
    setRecError("");
    setRecResult(null);

    try {
      const result = await callBeautyAI("recommend", {
        preferences:{
          skin,
          goal,
          budget,
          special,
          extra,
          instruction:"最多推薦三項候選商品。說明成分資料限制，不得推斷未列出的成分不存在。"
        },
        products:candidates
      });

      if (!Array.isArray(result?.recommendations)) {
        throw new Error("AI 回傳格式不正確");
      }

      setRecResult({
        ...result,
        recommendations:result.recommendations
          .filter((r:{product_id:string})=>
            candidates.some(p=>p.id===r.product_id)
          )
          .slice(0,3)
      });

    } catch(e) {
      setRecError(
        e instanceof Error ? e.message : "推薦暫時失敗"
      );
    } finally {
      setRecLoading(false);
    }
  }

  const savedProducts = products.filter(p=>saved.includes(p.id));

  const toggle = (
    id:string,
    list:string[],
    setter:(v:string[])=>void,
    max?:number
  ) => {
    if (list.includes(id)) {
      setter(list.filter(x=>x!==id));
    } else if (!max || list.length<max) {
      setter([...list,id]);
    } else {
      window.alert(`最多選擇 ${max} 項`);
    }
  };

  function openProduct(product:Product) {
    setSelected(product);
    setAi(null);
    setAiError("");
  }

  async function analyze(product:Product) {
    setSelected(product);
    setAi(null);
    setAiError("");
    setAiLoading(true);

    try {
      const result = await callBeautyAI(
        "analyze_product",
        { product }
      );

      setAi(result as AIResult);

    } catch(e) {
      setAiError(
        e instanceof Error
          ? e.message
          : "AI 分析暫時無法使用。"
      );
    } finally {
      setAiLoading(false);
    }
  }

  async function importProduct() {
    if (!importText.trim()) return;

    setAiLoading(true);
    setAiError("");
    setAi(null);

    try {
      const result = await callBeautyAI(
        "structure_product",
        { raw_text: importText }
      );

      if (result.product) {
        const p = result.product as Product;

        if (supabase) {
          const {data,error} = await supabase
            .from("products")
            .insert({...p,id:undefined})
            .select()
            .single();

          if (error) throw error;

          setProducts(old=>[data as Product,...old]);

        } else {
          setProducts(old=>[
            {...p,id:`local-${Date.now()}`},
            ...old
          ]);
        }

        setImportText("");
        setStatus("商品資訊已整理並新增");
      }

    } catch(e) {
      setAiError(
        e instanceof Error ? e.message : "商品整理失敗"
      );
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <div className="app-shell">

      <header className="topbar">
        <button className="brand" onClick={()=>{
          setTab("home");
          setSelected(null);
        }}>
          <span className="brand-mark">
            <Sparkles size={19}/>
          </span>
          <span>
            <b>BEAUTY AI</b>
            <small>SMART BEAUTY · SMART CHOICE</small>
          </span>
        </button>

        <span className="connection">
          <i/> {status}
        </span>
      </header>

      <nav className="nav-tabs">
  {(["home","scan","url","compare","recommend","saved"] as Tab[]).map((t,i)=>
    <button
      key={t}
      className={tab===t&&!selected?"active":""}
      onClick={()=>{
        setTab(t);
        setSelected(null);
      }}
    >
      {["探索商品","AI 截圖辨識","AI 網址辨識","商品比較","AI 推薦","我的收藏"][i]}

      {t==="compare" && (compared.length+externalItems.length)>0
        ? " " + (compared.length+externalItems.length)
        : ""}
    </button>
  )}
</nav>

      <main>
        {selected ? (

          <section className="detail-view">

            <button className="back-btn" onClick={()=>setSelected(null)}>
              <ArrowLeft size={16}/> 返回商品列表
            </button>

            <div className="detail-hero">
              <div className="product-art large">
                <ProductArtwork product={selected} size={58}/>
              </div>

              <div>
                <span className="eyebrow">
                  {selected.country} · {selected.category}
                </span>
                <h1>{selected.name}</h1>
                <p className="price">{productPriceLabel(selected)}</p>
                <p className="muted">{productPriceBasis(selected)}</p>
                <p className="muted">
                  原始標價 {selected.original_price || "未提供"}
                  {" · "}
                  {getProductSize(selected).label}
                </p>
                {safeHttpsUrl(selected.source_url) && (
                  <a href={safeHttpsUrl(selected.source_url)} target="_blank" rel="noopener noreferrer">
                    查看原始商品頁面
                  </a>
                )}
              </div>
            </div>

            <div className="two-col">

              <article className="panel">
                <h3>商品資訊</h3>
                <p>{selected.description}</p>

                <div className="tag-row">
                  {selected.tags.map(t=>
                    <span className="tag" key={t}>{t}</span>
                  )}
                </div>

                <h3>主要成分</h3>

                <div className="ingredient-list">
                  {selected.ingredients.length ? selected.ingredients.map(x=>
                    <span key={x}>{x}</span>
                  ) : <p className="muted">尚未提供可核對的主要成分。</p>}
                </div>

                <p className="muted">商品單位價格：{productUnitPriceLabel(selected)}</p>
                {isCatalogSnapshot(selected) && <p className="hint">台幣為固定示範匯率估算，實際價格與規格請以官網為準。</p>}
              </article>

              <article className="panel ai-panel">
                <div className="panel-title">
                  <Sparkles size={18}/>
                  <h3>Gemini AI 商品解析</h3>
                </div>

                <p className="muted">
                  呼叫 Gemini 分析此商品的成分用途、商品摘要及使用注意事項。
                </p>

                <button className="primary"
                  disabled={aiLoading||!hasSupabase}
                  onClick={()=>analyze(selected)}>
                  {aiLoading
                    ? <><Loader2 className="spin" size={16}/> 分析中</>
                    : <><WandSparkles size={16}/> 開始 AI 分析</>}
                </button>

                {!hasSupabase&&
                  <p className="hint">
                    設定 Supabase 與 Edge Function 後即可啟用真實 AI。
                  </p>
                }

                {aiError&&
                  <p className="error">
                    <AlertCircle size={15}/>{aiError}
                  </p>
                }

                {ai&&
                  <div className="ai-result">
                    <h4>商品摘要</h4>
                    <p>{ai.summary}</p>

                    <h4>成分解析</h4>

                    {ai.ingredient_explanations?.map(x=>
                      <div className="explain" key={x.name}>
                        <b>{x.name}</b>
                        <p>{x.purpose}</p>
                        {x.caveat&&<small>{x.caveat}</small>}
                      </div>
                    )}

                    <h4>使用提醒</h4>
                    <ul>
                      {ai.usage_notes?.map(x=>
                        <li key={x}>{x}</li>
                      )}
                    </ul>

                    <small>{ai.disclaimer}</small>
                  </div>
                }
              </article>
            </div>

            <div className="action-row">

              <button className="secondary"
                onClick={()=>toggle(selected.id,compare,setCompare,3)}>
                <Scale size={16}/>
                {compare.includes(selected.id)?"移出比較":"加入比較"}
              </button>

              <button className="secondary"
                onClick={()=>toggle(selected.id,saved,setSaved)}>
                <Heart size={16}/>
                {saved.includes(selected.id)?"取消收藏":"收藏商品"}
              </button>

            </div>
          </section>

        ) : (

          <>

            {tab==="home"&&
              <>
                <section className="hero">
                  <div>
                    <span className="eyebrow">
                      YOUR PERSONAL BEAUTY ASSISTANT
                    </span>
                    <h1>讓每一次選購，<em>更簡單。</em></h1>
                    <p>
                      跨國商品資訊一站整理，從成分理解到價格比較，找到適合自己的保養品。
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
    onClick={()=>setTab("scan")}
  >
    <Sparkles size={18}/>
    上傳商品截圖
  </button>

  <button
    className="secondary"
    onClick={()=>setTab("url")}
  >
    <Globe size={18}/>
    貼上商品網址
  </button>

  <button
    className="secondary"
    onClick={()=>setTab("recommend")}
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
                    <span>BEAUTY<br/>INTELLIGENCE</span>
                  </div>
                </section>

                <section className="section">
                  <div className="section-heading">
                    <div>
                      <span className="eyebrow">DISCOVER</span>
                      <h2>探索跨境美妝</h2>
                    </div>
                    <span className="count">{filtered.length} 項商品</span>
                  </div>

                  <div className="searchbar">
                    <Search size={18}/>
                    <input value={query}
                      onChange={e=>setQuery(e.target.value)}
                      placeholder="搜尋品牌、商品名稱或成分..."/>
                  </div>

                  <div className="filters">
                    {categories.map(c=>
                      <button key={c}
                        className={category===c?"selected":""}
                        onClick={()=>setCategory(c)}>
                        {c}
                      </button>
                    )}
                  </div>

                  {filtered.length===0 && <Empty text="找不到符合條件的商品。"/>}
                  <div className="product-grid">
                    {filtered.slice(0,visibleCount).map(p=>
                      <ProductCard
                        key={p.id}
                        product={p}
                        isSaved={saved.includes(p.id)}
                        isCompared={compare.includes(p.id)}
                        onOpen={()=>openProduct(p)}
                        onSave={()=>toggle(p.id,saved,setSaved)}
                        onCompare={()=>toggle(p.id,compare,setCompare,3)}
                      />
                    )}
                  </div>
                  {filtered.length>visibleCount && (
                    <div style={{textAlign:"center",marginTop:20}}>
                      <p className="muted">已顯示 {Math.min(visibleCount,filtered.length)} / {filtered.length} 項商品</p>
                      <button className="secondary" onClick={()=>setVisibleCount(n=>n+PAGE_SIZE)}>載入更多商品</button>
                    </div>
                  )}
                </section>

                <section className="section import-panel">

                  <div className="panel-title">
                    <Database size={19}/>
                    <h2>商品資訊整理</h2>
                    <span className="tag">Gemini AI</span>
                  </div>

                  <p className="muted">
                    貼上商品頁面的文字、成分表或商品說明，AI 將協助轉成統一欄位並存入商品資料庫。
                  </p>

                  <textarea
                    value={importText}
                    onChange={e=>setImportText(e.target.value)}
                    placeholder="貼上商品名稱、品牌、容量、價格、成分及商品介紹……"
                  />

                  <button className="primary"
                    disabled={!importText.trim()||aiLoading||!hasSupabase}
                    onClick={importProduct}>
                    {aiLoading
                      ? <Loader2 className="spin" size={16}/>
                      : <Sparkles size={16}/>}
                    AI 整理並新增商品
                  </button>

                  {!hasSupabase&&
                    <p className="hint">
                      目前為展示模式；完成 Supabase 設定後可啟用。
                    </p>
                  }

                  {aiError&&<p className="error">{aiError}</p>}

                </section>
              </>
            }

            {tab==="scan" && <ScreenshotAnalysis />}


{tab==="url" && <UrlAnalysis onScreenshot={()=>setTab("scan")} />}
{tab==="compare" && useUnitAwareCompare && (
  <CrossSourceCompare
    key={JSON.stringify([
      compared.map(p=>p.id),
      externalItems.map(p=>p.id)
    ])}
    databaseProducts={compared}
    onRemoveDatabase={id=>
      setCompare(old=>old.filter(x=>x!==id))
    }
  />
)}

{tab==="compare"&&!useUnitAwareCompare&&              <section className="section">

                <span className="eyebrow">COMPARE</span>
                <h2>商品比較</h2>
                <p className="muted">
                  最多選擇 3 項商品，比較規格、價格與單位價格。不同類別或計價單位不直接排名。
                </p>

                {compared.length===0
                  ? <Empty text="尚未加入比較商品，請先到商品探索選擇商品。"/>
                  : <div className="compare-grid">

                      {compared.map(p=>
                        <article className="panel" key={p.id}>

                          <button className="remove"
                            onClick={()=>setCompare(old=>old.filter(x=>x!==p.id))}>
                            ×
                          </button>

                          <span className="eyebrow">
                            {p.brand} · {p.country}
                          </span>

                          <h3>{p.name}</h3>
                          <p className="price">{productPriceLabel(p)}</p>
                          <p className="muted">{productPriceBasis(p)}</p>

                          <dl>
                            <dt>容量與規格</dt>
                            <dd>{getProductSize(p).label}</dd>

                            <dt>單位價格</dt>
                            <dd>{productUnitPriceLabel(p)}</dd>

                            <dt>類別</dt>
                            <dd>{p.category}</dd>

                            <dt>成分</dt>
                            <dd>{p.ingredients.join("、") || "資料不足"}</dd>
                          </dl>
                        </article>
                      )}

                    </div>
                }

                {cheapest && (
                  <div className="callout">
                    <Sparkles size={18}/>
                    <p>相同類別及單位中，<b>{cheapest.brand} · {cheapest.name}</b> 的參考單價最低。價格僅供比較，不代表品質或適用性。</p>
                  </div>
                )}
                {compared.length>1 && !cheapest && (
                  <p className="hint">商品類別、規格單位或價格來源不同，或資料不足，不直接判定哪一款單價最低。</p>
                )}

                <SmartCompare
                  key={JSON.stringify(compared)}
                  products={compared}
                />

              </section>
            }

            {tab==="recommend"&&
              <section className="section">

                <span className="eyebrow">PERSONALIZED MATCH</span>
                <h2>找到適合你的保養品</h2>

                <p className="muted">
                  透過 Gemini AI，依照膚質、需求及預算分析資料庫商品，提供個人化選購建議。
                </p>

                <div className="panel preference"
                  style={{
                    display:"grid",
                    gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",
                    gap:16
                  }}>

                  <label>
                    你的膚質
                    <select disabled={recLoading}
                      value={skin}
                      onChange={e=>setSkin(e.target.value)}>
                      {["不確定","乾性肌","油性肌","混合肌","敏感肌","中性肌"].map(x=>
                        <option key={x}>{x}</option>
                      )}
                    </select>
                  </label>

                  <label>
                    主要保養需求
                    <select disabled={recLoading}
                      value={goal}
                      onChange={e=>setGoal(e.target.value)}>
                      {["保濕","舒緩","提亮","控油","修護","抗老","防曬"].map(x=>
                        <option key={x}>{x}</option>
                      )}
                    </select>
                  </label>

                  <label>
                    單項商品預算
                    <select disabled={recLoading}
                      value={budget}
                      onChange={e=>setBudget(e.target.value)}>
                      {["不限","500 以下","500–1,000","1,000–2,000","2,000 以上"].map(x=>
                        <option key={x}>{x}</option>
                      )}
                    </select>
                  </label>

                  <label>
                    特殊需求
                    <select disabled={recLoading}
                      value={special}
                      onChange={e=>setSpecial(e.target.value)}>
                      {["無特殊需求","避免香精","避免酒精（乙醇）","容易敏感泛紅"].map(x=>
                        <option key={x}>{x}</option>
                      )}
                    </select>
                  </label>

                  <label style={{gridColumn:"1 / -1"}}>
                    其他保養需求
                    <textarea
                      disabled={recLoading}
                      value={extra}
                      maxLength={500}
                      onChange={e=>setExtra(e.target.value)}
                      placeholder="例如：兩頰容易乾燥，希望找到清爽、不黏膩的保養品。"
                      style={{
                        width:"100%",
                        minHeight:90,
                        boxSizing:"border-box",
                        padding:12,
                        border:"1px solid #d9dfd5",
                        borderRadius:10,
                        font:"inherit"
                      }}
                    />
                  </label>

                  <button
                    style={{gridColumn:"1 / -1"}}
                    className="primary"
                    disabled={recLoading||!hasSupabase||!candidates.length}
                    onClick={recommend}
                  >
                    {recLoading
                      ? <Loader2 className="spin" size={16}/>
                      : <Sparkles size={16}/>}

                    {recLoading
                      ? "AI 正在分析…"
                      : "開始 AI 個人化推薦"}
                  </button>
                </div>

                {!candidates.length&&
                  <Empty text="目前沒有符合預算的商品，請調整預算。"/>
                }

                {recError&&<p className="error">{recError}</p>}

                {recResult&&
                  <>

                    <article className="panel ai-panel">
                      <div className="panel-title">
                        <Sparkles size={18}/>
                        <h3>Gemini AI 推薦結果</h3>
                      </div>

                      <p>{recResult.intro}</p>
                      <small>{recResult.disclaimer}</small>
                    </article>

                    {!recResult.recommendations.length&&
                      <Empty text="目前沒有合適的推薦商品。"/>
                    }

                    <div className="product-grid">
                      {recResult.recommendations.map((r,i)=>{

                        const p = candidates.find(x=>x.id===r.product_id);

                        if(!p) return null;

                        return (
                          <div key={p.id+i}>

                            <ProductCard
                              product={p}
                              isSaved={saved.includes(p.id)}
                              isCompared={compare.includes(p.id)}
                              onOpen={()=>openProduct(p)}
                              onSave={()=>toggle(p.id,saved,setSaved)}
                              onCompare={()=>toggle(p.id,compare,setCompare,3)}
                            />

                            <article className="panel ai-panel">
                              <div className="panel-title">
                                <Sparkles size={18}/>
                                <h3>AI 推薦理由</h3>
                              </div>

                              <p>{r.reason}</p>
                              <h4>注意事項</h4>
                              <p>{r.caveat}</p>
                            </article>

                          </div>
                        );
                      })}
                    </div>
                  </>
                }

                <p className="muted">
                  推薦僅依現有商品資料分析，無法確認未列出的成分是否存在。價格非即時報價。
                </p>
              </section>
            }

            {tab==="saved"&&
              <section className="section">
                <span className="eyebrow">YOUR COLLECTION</span>
                <h2>我的收藏</h2>

                {savedProducts.length===0
                  ? <Empty text="目前還沒有收藏商品。"/>
                  : <div className="product-grid">
                      {savedProducts.map(p=>
                        <ProductCard
                          key={p.id}
                          product={p}
                          isSaved
                          isCompared={compare.includes(p.id)}
                          onOpen={()=>openProduct(p)}
                          onSave={()=>toggle(p.id,saved,setSaved)}
                          onCompare={()=>toggle(p.id,compare,setCompare,3)}
                        />
                      )}
                    </div>
                }
              </section>
            }

          </>
        )}
      </main>

      <footer>
        <b>BEAUTY AI</b>
        <span>DISCOVER · COMPARE · CHOOSE</span>
        <small>
          課堂專題原型 · 非 OLIVE YOUNG 官方網站 · 價格為參考估算，非即時報價。AI 分析僅供一般資訊參考。
        </small>
      </footer>

    </div>
  );
}

function ProductArtwork({product,size}:{product:Product;size:number}) {
  const url=safeHttpsUrl(product.image_url);
  const [failedUrl,setFailedUrl]=useState("");
  return url && failedUrl!==url
    ? <img src={url} alt={product.name} loading="lazy" referrerPolicy="no-referrer" onError={()=>setFailedUrl(url)}
        style={{width:"100%",height:"100%",maxHeight:260,objectFit:"contain"}}/>
    : <><Droplets size={size}/><span>{product.brand}</span></>;
}

function ProductCard({
  product:p,
  isSaved,
  isCompared,
  onOpen,
  onSave,
  onCompare
}:{
  product:Product;
  isSaved:boolean;
  isCompared:boolean;
  onOpen:()=>void;
  onSave:()=>void;
  onCompare:()=>void
}) {
  return (
    <article className="product-card">

      <button className="product-art" onClick={onOpen}>
        <ProductArtwork product={p} size={36}/>
      </button>

      <div className="card-content">

        <span className="eyebrow">
          {p.country} · {p.category}
        </span>

        <h3>{p.name}</h3>

        <b className="price">{productPriceLabel(p)}</b>
        <small>{productPriceBasis(p)}</small>
        <small>{getProductSize(p).label} · {productUnitPriceLabel(p)}</small>

        <div className="tag-row">
          {p.tags.slice(0,2).map(t=>
            <span className="tag" key={t}>{t}</span>
          )}
        </div>

        <button className="text-button" onClick={onOpen}>
          查看商品
          <ArrowLeft size={13} className="rotate"/>
        </button>

        <div className="card-actions">

          <button onClick={onCompare}>
            {isCompared
              ? <Check size={15}/>
              : <Scale size={15}/>}
            {isCompared?"已加入":"比較"}
          </button>

          <button onClick={onSave}>
            <Heart
              size={15}
              fill={isSaved?"currentColor":"none"}
            />
            {isSaved?"已收藏":"收藏"}
          </button>

        </div>
      </div>
    </article>
  );
}

function Empty({text}:{text:string}) {
  return (
    <div className="empty">
      <Search size={28}/>
      <p>{text}</p>
    </div>
  );
}

type ComparisonItem = {
  product_id:string;
  strengths:string[];
  limitations:string[];
  suitable_for:string[];
  usage_notes:string[];
};

type ComparisonResult = {
  overview:string;
  ingredient_comparison:string;
  skin_comparison:string;
  price_comparison:string;
  products:ComparisonItem[];
  recommendations:{
    scenario:string;
    product_id:string;
    reason:string
  }[];
  conclusion:string;
  disclaimer:string;
};

function isTextList(value:unknown):value is string[] {
  return Array.isArray(value) &&
    value.every(x=>typeof x==="string");
}

function validateComparison(
  value:unknown,
  products:Product[]
):ComparisonResult {
  if (!value || typeof value!=="object") {
    throw new Error("AI 回傳格式不正確，請重新分析。");
  }

  const r=value as Partial<ComparisonResult>;

  const textFields=[
    r.overview,
    r.ingredient_comparison,
    r.skin_comparison,
    r.price_comparison,
    r.conclusion,
    r.disclaimer
  ];

  if (
    !textFields.every(v=>typeof v==="string" && v.trim()) ||
    !Array.isArray(r.products) ||
    !Array.isArray(r.recommendations)
  ) {
    throw new Error("AI 回傳格式不完整，請重新分析。");
  }

  const ids=new Set(products.map(p=>p.id));

  if (
    r.products.length!==products.length ||
    new Set(r.products.map(p=>p?.product_id)).size!==products.length ||
    !r.products.every(p=>
      p &&
      ids.has(p.product_id) &&
      isTextList(p.strengths) &&
      isTextList(p.limitations) &&
      isTextList(p.suitable_for) &&
      isTextList(p.usage_notes)
    ) ||
    !r.recommendations.every(p=>
      p &&
      ids.has(p.product_id) &&
      typeof p.scenario==="string" &&
      typeof p.reason==="string"
    )
  ) {
    throw new Error("AI 未正確對應選取商品，請重新分析。");
  }

  return r as ComparisonResult;
}

function SmartCompare({products}:{products:Product[]}) {

  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");
  const [result,setResult]=useState<ComparisonResult|null>(null);
  const [need,setNeed]=useState("");

  const name=(id:string)=>{
    const p=products.find(p=>p.id===id);
    return p ? p.brand+" · "+p.name : "";
  };

  async function runComparison() {
    if (loading || products.length<2 || products.length>3) return;

    setLoading(true);
    setResult(null);
    setError("");

    try {
      const data=await callBeautyAI("compare_products",{
        products: products.map(p=>({
          ...p, spec: getProductSize(p).label,
          unit_price_twd: getUnitPrice(p),
          unit_price_unit: getProductSize(p).unit,
          price_basis: productPriceBasis(p)
        })),
        preferences:{
          ...(need.trim() ? {goal:need.trim()} : {}),
          instruction:"所有台幣價格均為參考估算；僅同類別、同規格單位且同價格來源的商品可比較單價，不得把資料不足或不同單位直接排名。"
        }
      });

      setResult(validateComparison(data,products));

    } catch(e) {
      setError(
        e instanceof Error
          ? e.message
          : "智慧比較暫時失敗，請稍後再試。"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <article className="panel ai-panel" style={{marginTop:24}}>

      <div className="panel-title">
        <Sparkles size={18}/>
        <h3>Gemini AI 智慧商品比較</h3>
      </div>

      <p className="muted">
        選擇 2 至 3 項商品，讓 AI 分析成分、價格及保養需求的差異。
      </p>

      <label>
        你的選購需求（選填）
        <textarea
          value={need}
          disabled={loading}
          maxLength={500}
          onChange={e=>{
            setNeed(e.target.value);
            setResult(null);
            setError("");
          }}
          placeholder="例如：希望保濕、質地清爽，預算 500 元以內。"
          style={{
            width:"100%",
            minHeight:80,
            boxSizing:"border-box",
            padding:12,
            border:"1px solid #d9dfd5",
            borderRadius:10,
            font:"inherit",
            marginTop:8
          }}
        />
      </label>

      <button
        className="primary"
        disabled={
          loading ||
          !hasSupabase ||
          products.length<2 ||
          products.length>3
        }
        onClick={runComparison}
      >
        {loading
          ? <Loader2 className="spin" size={16}/>
          : <WandSparkles size={16}/>}

        {loading
          ? "AI 比較分析中…"
          : "開始 AI 智慧比較"}
      </button>

      {products.length<2&&
        <p className="hint">
          請先到探索商品，至少加入兩項商品進行比較。
        </p>
      }

      {!hasSupabase&&
        <p className="hint">尚未設定 AI 後端。</p>
      }

      {error&&<p className="error" role="alert">{error}</p>}

      {result&&
        <div className="ai-result">

          <h4>整體商品比較摘要</h4>
          <p>{result.overview}</p>

          <h4>主要成分差異</h4>
          <p>{result.ingredient_comparison}</p>

          <h4>膚質與保養需求分析</h4>
          <p>{result.skin_comparison}</p>

          <h4>價格與容量分析</h4>
          <p>{result.price_comparison}</p>

          <h4>個別商品優勢與限制</h4>

          <div className="compare-grid">
            {result.products.map(p=>
              <article className="panel" key={p.product_id}>

                <h3>{name(p.product_id)}</h3>

                <CompareList
                  title="商品優勢"
                  items={p.strengths}
                />

                <CompareList
                  title="商品限制"
                  items={p.limitations}
                />

                <CompareList
                  title="可能符合的需求"
                  items={p.suitable_for}
                />

                <CompareList
                  title="使用提醒"
                  items={p.usage_notes}
                />

              </article>
            )}
          </div>

          <h4>不同情境的選購建議</h4>

          {result.recommendations.length===0&&
            <p>沒有明確符合的商品。</p>
          }

          {result.recommendations.map((r,i)=>
            <div className="explain" key={r.product_id+"-"+i}>
              <b>{r.scenario} · {name(r.product_id)}</b>
              <p>{r.reason}</p>
            </div>
          )}

          <h4>AI 綜合選購建議</h4>
          <p>{result.conclusion}</p>

          <small>{result.disclaimer}</small>

          <p className="muted">
            價格為示範資料，成分清單不完整，AI 結果需以實際商品標示為準。
          </p>

        </div>
      }

    </article>
  );
}

function CompareList({
  title,
  items
}:{
  title:string;
  items:string[]
}) {
  return (
    <div>
      <h4>{title}</h4>
      {items.length
        ? <ul>{items.map((x,i)=><li key={i}>{x}</li>)}</ul>
        : <p>資料不足</p>}
    </div>
  );
}
