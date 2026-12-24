import type { Product } from "./types";

type OfficialPriceData = Product & {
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

export default function OfficialPrice({
  product,
  compact = false
}: {
  product: Product;
  compact?: boolean;
}) {

  const p = product as OfficialPriceData;

  const twd = validPrice(p.official_price_twd);
  const usd = validPrice(p.official_price_usd);

  const checked = p.official_price_checked_at
    ? new Date(p.official_price_checked_at)
    : null;

  let sourceUrl = "";

  try {
    const url = new URL(
      p.official_price_source_url || ""
    );

    if (
      url.origin === "https://global.oliveyoung.com" &&
      !url.username &&
      !url.password &&
      url.pathname === "/product/detail" &&
      Boolean(p.source_product_id) &&
      url.searchParams.get("prdtNo") === p.source_product_id
    ) {
      sourceUrl = url.toString();
    }
  } catch {
    sourceUrl = "";
  }

  const verified =
    ["manual_verified", "feed_verified"].includes(
      p.official_price_status || ""
    ) &&
    p.source_name === "OLIVE YOUNG Global" &&
    p.official_price_region === "TW" &&
    Boolean(sourceUrl) &&
    checked !== null &&
    Number.isFinite(checked.getTime()) &&
    checked.getTime() <= Date.now() &&
    twd !== null;

  if (!verified) {
    return (
      <div style={{
        background: "#f8f6ee",
        border: "1px solid #e8e1ce",
        borderRadius: 12,
        padding: compact ? 9 : 14,
        margin: "10px 0",
        fontSize: 12,
        color: "#807451"
      }}>
        官網最新售價待核對
      </div>
    );
  }

  const checkedText = checked!.toLocaleString(
    "zh-TW",
    {
      timeZone: "Asia/Taipei",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }
  );

  return (
    <div style={{
      background: "#eef3e9",
      border: "1px solid #dce6d6",
      borderRadius: 14,
      padding: compact ? 12 : 18,
      margin: "12px 0",
      display: "grid",
      gap: 6
    }}>

      <span style={{
        color: "#526e54",
        fontSize: 12,
        fontWeight: 700
      }}>
        官網價格已核對
      </span>

      <strong style={{
        color: "#3e6045",
        fontSize: compact ? 21 : 30
      }}>
        NT${twd!.toLocaleString("zh-TW")}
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

      {!compact && (
        <>

          <small style={{
            color: "#778475",
            lineHeight: 1.6
          }}>
            非即時報價，未計入運費及其他結帳優惠。
          </small>

          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              color: "#496b4d",
              fontWeight: 600,
              fontSize: 13,
              textDecoration: "underline"
            }}
          >
            查看官網最新售價
          </a>

        </>
      )}

    </div>
  );
}
