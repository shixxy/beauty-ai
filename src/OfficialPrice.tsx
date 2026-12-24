
import type { Product } from "./types";

type OfficialPriceData = Product & {
  source_name?: string | null;
  source_product_id?: string | null;
  official_price_twd?: number | string | null;
  official_price_usd?: number | string | null;
  official_price_status?: string | null;
  official_price_checked_at?: string | null;
  official_price_region?: string | null;
  official_price_source_url?: string | null;
  official_price_variant?: string | null;
  official_price_note?: string | null;
};

function validPrice(value: unknown): number | null {
  if (
    typeof value !== "number" &&
    typeof value !== "string"
  ) return null;

  const price = Number(value);

  return Number.isFinite(price) && price > 0
    ? price
    : null;
}

function safeOfficialUrl(
  value: unknown,
  productId?: string | null
): string {
  if (typeof value !== "string") return "";

  try {
    const url = new URL(value);
    const code = url.searchParams.get("prdtNo");

    if (
      url.origin === "https://global.oliveyoung.com" &&
      url.pathname === "/product/detail" &&
      !url.username &&
      !url.password &&
      code &&
      /^GA[0-9]{9}$/.test(code) &&
      (!productId || code === productId)
    ) {
      return (
        "https://global.oliveyoung.com/product/detail?prdtNo=" +
        encodeURIComponent(code)
      );
    }
  } catch {
    return "";
  }

  return "";
}

export function getOfficialUrl(product: Product): string {
  const p = product as OfficialPriceData;

  if (p.source_name !== "OLIVE YOUNG Global") {
    return "";
  }

  return (
    safeOfficialUrl(
      p.source_url,
      p.source_product_id
    ) ||
    safeOfficialUrl(
      p.official_price_source_url,
      p.source_product_id
    ) ||
    (
      p.source_product_id &&
      /^GA[0-9]{9}$/.test(p.source_product_id)
        ? "https://global.oliveyoung.com/product/detail?prdtNo=" +
          encodeURIComponent(p.source_product_id)
        : ""
    )
  );
}

export function getVerifiedOfficialPrice(
  product: Product
): number | null {
  const p = product as OfficialPriceData;

  const twd = validPrice(p.official_price_twd);

  const checked = p.official_price_checked_at
    ? new Date(p.official_price_checked_at).getTime()
    : NaN;

  const verified =
    ["manual_verified", "feed_verified"].includes(
      p.official_price_status || ""
    ) &&
    p.source_name === "OLIVE YOUNG Global" &&
    p.official_price_region === "TW" &&
    Boolean(p.source_product_id) &&
    Boolean(
      safeOfficialUrl(
        p.official_price_source_url,
        p.source_product_id
      )
    ) &&
    Number.isFinite(checked) &&
    checked <= Date.now() &&
    twd !== null;

  return verified ? twd : null;
}

export default function OfficialPrice({
  product,
  compact = false
}: {
  product: Product;
  compact?: boolean;
}) {

  const p = product as OfficialPriceData;

  const twd = getVerifiedOfficialPrice(product);
  const usd = validPrice(p.official_price_usd);
  const sourceUrl = getOfficialUrl(product);

  const verified = twd !== null;

  const checkedText =
    verified && p.official_price_checked_at
      ? new Date(
          p.official_price_checked_at
        ).toLocaleString("zh-TW", {
          timeZone: "Asia/Taipei",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false
        })
      : "";

  return (
    <div style={{
      background: verified ? "#eef3e9" : "#f8f6ee",
      border: verified
        ? "1px solid #dce6d6"
        : "1px solid #e8e1ce",
      borderRadius: 14,
      padding: compact ? 12 : 18,
      margin: "12px 0",
      display: "grid",
      gap: 7
    }}>

      <span style={{
        color: verified ? "#526e54" : "#807451",
        fontSize: 12,
        fontWeight: 700
      }}>
        {verified
          ? "官網價格已核對"
          : "官網商品價格"}
      </span>

      {verified ? (
        <>
          <strong style={{
            color: "#3e6045",
            fontSize: compact ? 21 : 30
          }}>
            NT${twd.toLocaleString("zh-TW")}
          </strong>

          {usd !== null && (
            <small>
              US${usd.toFixed(2)}
            </small>
          )}

          <small>
            台灣配送
            {p.official_price_variant
              ? ` · ${p.official_price_variant}`
              : ""}
          </small>

          <small style={{
            color: "#778475"
          }}>
            最後核對：{checkedText}
          </small>

          <small style={{
            color: "#778475",
            lineHeight: 1.6
          }}>
            {compact
              ? "非即時報價，實際價格以官網為準。"
              : "此為官網歷史售價，非即時報價，未計入運費及其他結帳優惠。"}
          </small>
        </>
      ) : (
        <>
          <strong style={{
            color: "#807451",
            fontSize: compact ? 15 : 20
          }}>
            請以官網售價為準
          </strong>

          <small style={{
            color: "#807451",
            lineHeight: 1.6
          }}>
            尚未核對商品價格。
          </small>
        </>
      )}

      {sourceUrl ? (
        <a
          href={sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={event => event.stopPropagation()}
          style={{
            color: "#496b4d",
            fontWeight: 600,
            fontSize: 13,
            textDecoration: "underline",
            marginTop: 3
          }}
        >
          查看官網最新售價 ↗
        </a>
      ) : (
        <small style={{
          color: "#807451"
        }}>
          暫無可確認的官網商品連結
        </small>
      )}

    </div>
  );
}
