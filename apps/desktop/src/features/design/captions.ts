import { discount, type PromotionFacts } from "./model";
export const tones = [
  "Professional",
  "Friendly",
  "Premium",
  "Creative",
  "Urgent",
  "Minimal",
  "Promotional",
];
export function captionFallback(
  f: PromotionFacts,
  tone: string,
  emoji: boolean,
): string {
  const percent = discount(f.original, f.sale),
    offer = percent === null ? "" : `${percent}%`,
    icon = emoji ? "✨ " : "";
  const ctas: Record<string, [string, string]> = {
    Professional: ["Contact us to learn more.", "වැඩි විස්තර සඳහා අප අමතන්න."],
    Friendly: [
      "Find your favourite and say hello.",
      "ඔබේ කැමැත්ත අපට කියන්න. අපි ඔබ වෙනුවෙන් සූදානම්.",
    ],
    Premium: ["Explore the collection.", "අපගේ නිෂ්පාදන එකතුව ඔබත් බලන්න."],
    Creative: [
      "Make room for your next favourite.",
      "ඔබේ සිත ගන්නා අලුත් තේරීමකට ඉඩක් වෙන් කරන්න.",
    ],
    Urgent: f.validity
      ? [
          "Contact us before the offer ends.",
          "දීමනාව අවසන් වීමට පෙර අප අමතන්න.",
        ]
      : ["Ask us about this offer.", "මෙම දීමනාව ගැන අපෙන් විමසන්න."],
    Minimal: ["Get in touch.", "අප අමතන්න."],
    Promotional: [
      "Explore this offer and get in touch.",
      "මෙම දීමනාව ගැන දැනගන්න අප සමඟ සම්බන්ධ වන්න.",
    ],
  };
  const cta = ctas[tone] || ctas.Professional;
  const en = [
    `${icon}${f.product || "Discover our collection"}`,
    f.description,
    f.sale
      ? `Price: LKR ${f.sale}${f.original ? ` · Originally LKR ${f.original}` : ""}${offer ? ` · ${offer} off` : ""}`
      : "",
    f.validity ? `Offer validity: ${f.validity}` : "",
    f.business,
    f.contact ? `Contact: ${f.contact}` : "",
    cta[0],
    "#ShopLocal #SriLanka",
  ];
  const si = [
    `${icon}${f.product || "අපගේ නිෂ්පාදන එකතුව බලන්න"}`,
    f.description,
    f.sale
      ? `මිල: රු. ${f.sale}${f.original ? ` · පෙර මිල රු. ${f.original}` : ""}${offer ? ` · ${offer} වට්ටමක්` : ""}`
      : "",
    f.validity ? `දීමනාව වලංගු කාලය: ${f.validity}` : "",
    f.business,
    f.contact ? `විමසීම්: ${f.contact}` : "",
    cta[1],
    "#ශ්‍රීලංකා #ShopLocal",
  ];
  return `ENGLISH · HEADLINE\n${en[0]}\n\nSHORT\n${[en[0], en[2], en[5]].filter(Boolean).join("\n")}\n\nDETAILED\n${en.filter(Boolean).join("\n")}\n\nසිංහල · ශීර්ෂය\n${si[0]}\n\nකෙටි සටහන\n${[si[0], si[2], si[5]].filter(Boolean).join("\n")}\n\nවිස්තරාත්මක සටහන\n${si.filter(Boolean).join("\n")}`;
}
export async function generateCaption(
  f: PromotionFacts,
  tone: string,
  emoji: boolean,
  model: string,
): Promise<{ text: string; source: string }> {
  const fallback = captionFallback(f, tone, emoji);
  try {
    if (!window.printflow?.generateCaption)
      return {
        text: fallback,
        source:
          "Offline fact-based captions · desktop Ollama bridge unavailable",
      };
    const result = await window.printflow.generateCaption({
      facts: { ...f },
      tone,
      emoji,
      model,
    });
    // Local models can hallucinate numeric offers. Reject numbers not supplied by the operator.
    const allowed = new Set(
      (JSON.stringify(f) + String(discount(f.original, f.sale) ?? "")).match(
        /\d+(?:[.,]\d+)*/g,
      ) || [],
    );
    if ((result.match(/\d+(?:[.,]\d+)*/g) || []).some((n) => !allowed.has(n)))
      throw new Error("Unverified numeric claim");
    return {
      text: result,
      source: `Local Ollama · ${model} · review before publishing`,
    };
  } catch {
    return {
      text: fallback,
      source:
        "Offline fact-based fallback · local model unavailable or output failed validation",
    };
  }
}
