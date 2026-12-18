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
export function promotionCaptionChoices(f: PromotionFacts, emoji: boolean) {
  const pct = discount(f.original, f.sale);
  const price = f.sale ? `LKR ${f.sale}` : "";
  const deal = pct !== null && pct > 0 ? `${pct}% OFF` : "Discover the offer";
  const siDeal =
    pct !== null && pct > 0 ? `${pct}% වට්ටමක්` : "ඔබ වෙනුවෙන් විශේෂ දීමනාවක්";
  const product = f.product || "Your next favourite";
  const detail = [
    f.description,
    price,
    f.original && f.sale ? `Previously LKR ${f.original}` : "",
    f.validity ? `Valid: ${f.validity}` : "",
    f.business,
    f.contact,
  ]
    .filter(Boolean)
    .join("\n");
  const siDetail = [
    f.description,
    f.sale ? `මිල රු. ${f.sale}` : "",
    f.original && f.sale ? `පෙර මිල රු. ${f.original}` : "",
    f.validity ? `වලංගු කාලය: ${f.validity}` : "",
    f.business,
    f.contact,
  ]
    .filter(Boolean)
    .join("\n");
  const mark = emoji ? "✨ " : "";
  return [
    {
      id: "bold",
      title: "01 · Bold Sale",
      subtitle: "Offer first · punchy and direct",
      tone: "Promotional",
      text: `${mark}${deal} · ${product}\n\n${detail}\n\nSee something you love? Contact us to order.\n\nසිංහල\n${mark}${product} — ${siDeal}!\n\n${siDetail}\n\nඔබ කැමති දේ තෝරලා ඇණවුම සඳහා අප අමතන්න.\n\n#ShopLocal #SriLanka`,
    },
    {
      id: "premium",
      title: "02 · Premium Story",
      subtitle: "Elegant · product in the spotlight",
      tone: "Premium",
      text: `${mark}Make ${product} part of your story.\n\nA closer look at your next favourite.\n${detail}\n${pct !== null && pct > 0 ? `Enjoy ${pct}% off.` : ""}\n\nExplore the offer. Get in touch with ${f.business || "us"}.\n\nසිංහල\n${mark}ඔබේ කැමැත්තට අලුත් තේරීමක් — ${product}\n\n${siDetail}\n${siDeal}\n\nවැඩි විස්තර දැනගන්න අප සමඟ සම්බන්ධ වන්න.\n\n#SriLanka #ShopLocal`,
    },
    {
      id: "social",
      title: "03 · Friendly Social",
      subtitle: "Conversational · made for sharing",
      tone: "Friendly",
      text: `${mark}Found your favourite yet? Meet ${product}.\n\n${detail}\n${deal}\n\nHave a question? Send us a message — let’s help you choose.\n\nසිංහල\n${mark}ඔබේ හිත ගිය තේරීම හම්බවුණාද?\n${product} ගැන බලන්න!\n\n${siDetail}\n${siDeal}\n\nප්‍රශ්නයක් තියෙනවාද? අපට පණිවිඩයක් එවන්න. ඔබේ තේරීමට උදව් කරන්නම්.\n\n#ShopLocal #SriLanka`,
    },
  ];
}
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
      ? ["Contact us before the offer ends.", "දීමනාව අවසන් වීමට පෙර අප අමතන්න."]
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
