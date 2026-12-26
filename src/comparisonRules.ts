export const comparisonRules = `
依商品實際類別及使用者需求，
優先分析同類商品真正的差異。

core_differences 比較各商品在同一實用維度的
資訊及選購意義。

相同的特色標明相同，不強行排名。

持妝、刺激性、效果、濃度、質地等未知資訊
不可猜測。

成分摘錄不可判斷其他商品不含該成分。

recommendations 解釋為何推薦該款而非其他款。

若證據不足則列出須確認的事項，
不強行推薦。

價格及單價由系統計算，
不同基準不可排名。
`;


// 依商品類別調整適用對象的標題

export function suitabilityTitle(
  category: string
) {

  if (/唇|lip/i.test(category))
    return "適合唇況與妝效需求";

  if (/眼|眉|eye|brow/i.test(category))
    return "適合眼周、眉妝與使用需求";

  if (
    /工具|刷具|海綿|tool|brush|sponge/i.test(
      category
    )
  )
    return "適合使用對象與操作需求";

  if (
    /底妝|粉底|氣墊|遮瑕|蜜粉|妝前|foundation|cushion|concealer/i.test(
      category
    )
  )
    return "適合膚質與底妝需求";

  if (
    /彩妝|腮紅|修容|打亮|makeup/i.test(
      category
    )
  )
    return "適合妝效與使用需求";

  if (
    /髮|hair|頭皮/i.test(category)
  )
    return "適合髮質、頭皮與使用需求";

  if (
    /香水|香氛|perfume|fragrance/i.test(
      category
    )
  )
    return "適合香調偏好與使用情境";

  if (
    /保養|清潔|潔面|洗面|面膜|化妝水|精華|乳霜|乳液|防曬|卸妝|skincare|cleanser|serum|toner|cream|sunscreen/i.test(
      category
    )
  )
    return "適合膚質與保養需求";

  return "適合使用對象與需求";
}


// 統一商品價格幣別

export function normalizeCurrency(
  raw: string,
  label: string
): string {

  const supported = [
    "TWD",
    "USD",
    "KRW",
    "JPY",
    "EUR",
    "GBP",
    "HKD",
    "AUD",
    "CAD",
    "CNY"
  ];

  const value = raw
    .normalize("NFKC")
    .trim()
    .toUpperCase();

  const aliases: Record<string, string> = {
    "NTD": "TWD",
    "NT$": "TWD",
    "新台幣": "TWD",
    "台幣": "TWD",
    "US$": "USD",
    "美元": "USD",
    "₩": "KRW",
    "韓元": "KRW",
    "日圓": "JPY",
    "日元": "JPY"
  };

  const given =
    aliases[value] ||
    (supported.includes(value) ? value : "");

  const normalized = label
    .normalize("NFKC")
    .toUpperCase()
    .trim();

  const markers: [RegExp, string][] = [
    [
      /^(?:NT\$|TWD|NTD)|(?:TWD|NTD|NT\$)$/,
      "TWD"
    ],

    [
      /^(?:US\$|USD)|USD$/,
      "USD"
    ],

    [
      /^(?:KRW|₩)|(?:KRW|원|₩)$/,
      "KRW"
    ],

    [
      /^(?:JPY)|(?:JPY|円)$/,
      "JPY"
    ],

    [
      /^(?:EUR|€)|(?:EUR|€)$/,
      "EUR"
    ],

    [
      /^(?:GBP|£)|(?:GBP|£)$/,
      "GBP"
    ],

    [
      /^(?:HKD|HK\$)|HKD$/,
      "HKD"
    ],

    [
      /^(?:AUD|AU\$|A\$)|AUD$/,
      "AUD"
    ],

    [
      /^(?:CAD|CA\$|C\$)|CAD$/,
      "CAD"
    ],

    [
      /^CNY|CNY$/,
      "CNY"
    ]
  ];

  const detected = markers

    .filter(
      ([pattern]) =>
        pattern.test(normalized)
    )

    .map(
      ([, code]) => code
    );

  if (
    new Set(detected).size > 1 ||
    (
      given &&
      detected.length &&
      given !== detected[0]
    )
  ) {
    return "";
  }

  if (
    value &&
    !given &&
    !["$", "¥", "￥"].includes(value)
  ) {
    return "";
  }

  return given || detected[0] || "";
}


// 確認已核對價格與商品容量是否相符

export function verifiedSizeMatches(
  variant: string,
  value: number | null,
  unit: string | null
): boolean {

  if (
    value === null ||
    !unit ||
    !variant.trim()
  ) {
    return false;
  }

  const s = variant
    .normalize("NFKC")
    .trim();

  // 不對組合包、贈品及不明選項自行推算容量

  if (
    /[+＋×*／/]|\b(?:set|bundle|pack|duo|trio|refill|bonus|gift)\b|\d\s*[xX]\s*\d|(?:ml|g|片|個|pads?|sheets?|pcs?|ea)\s*[xX]\s*\d|組合|套組|補充|贈|入組|任選|\d+\s*入|\d+\s*件/i.test(s)
  ) {
    return false;
  }

  const matches = [

    ...s.matchAll(
      /(?:^|[^\d.])([0-9]+(?:\.[0-9]+)?)\s*(ml|毫升|g|公克|克|片|pads?|sheets?|個入?|ea|pcs?|pieces?)(?![a-z])/gi
    )
  ];

  if (
    matches.length !== 1 ||
    Number(matches[0][1]) !== value
  ) {
    return false;
  }

  const token =
    matches[0][2].toLowerCase();

  const normalized =

    /^(ml|毫升)$/.test(token)
      ? "ml"

      : /^(g|公克|克)$/.test(token)
        ? "g"

        : /^(片|pads?|sheets?)$/.test(token)
          ? "片"

          : "個";

  return normalized === unit;
}
