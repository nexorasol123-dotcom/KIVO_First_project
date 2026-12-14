import { blank, node, type DesignDocument } from "./model";
export const premiumPromotions = [
  {
    name: "Ember kitchen",
    category: "Food & dining",
    bg: "#161512",
    accent: "#f4a340",
    ink: "#fff6e9",
    headline: "GOOD FOOD.\nGREAT MOOD.",
    tag: "FRESH FROM YOUR KITCHEN",
    style: "food",
  },
  {
    name: "Petal beauty",
    category: "Beauty & wellness",
    bg: "#f6e8e3",
    accent: "#b3677b",
    ink: "#49313b",
    headline: "YOUR DAILY\nGLOW.",
    tag: "THE BEAUTY EDIT",
    style: "beauty",
  },
  {
    name: "Volt tech",
    category: "Electronics",
    bg: "#11162e",
    accent: "#a6fc59",
    ink: "#ffffff",
    headline: "NEXT LEVEL\nSTARTS HERE.",
    tag: "TECH THAT FITS YOUR WORLD",
    style: "tech",
  },
  {
    name: "Editorial atelier",
    category: "Fashion",
    bg: "#ede9df",
    accent: "#b84632",
    ink: "#24231f",
    headline: "THE NEW\nPERSPECTIVE",
    tag: "A COLLECTION TO MAKE YOUR OWN",
    style: "fashion",
  },
  {
    name: "Island escape",
    category: "Travel & stays",
    bg: "#e4f1ed",
    accent: "#158374",
    ink: "#143e3b",
    headline: "TAKE THE\nSCENIC ROUTE.",
    tag: "YOUR NEXT CHAPTER AWAITS",
    style: "travel",
  },
  {
    name: "Momentum fitness",
    category: "Fitness",
    bg: "#201932",
    accent: "#fa684e",
    ink: "#fff5ef",
    headline: "MOVE WITH\nPURPOSE.",
    tag: "MAKE YOUR NEXT MOVE",
    style: "fitness",
  },
  {
    name: "Forma living",
    category: "Home & interiors",
    bg: "#e9e2d4",
    accent: "#887955",
    ink: "#353b31",
    headline: "ROOM FOR\nSOMETHING NEW.",
    tag: "THOUGHTFUL OBJECTS. EVERYDAY LIVING.",
    style: "home",
  },
  {
    name: "Little wonders",
    category: "Kids & gifts",
    bg: "#fff2d5",
    accent: "#5a68cb",
    ink: "#373e6c",
    headline: "SMALL THINGS.\nBIG SMILES.",
    tag: "A LITTLE WONDER GOES A LONG WAY",
    style: "kids",
  },
  {
    name: "Midnight event",
    category: "Events",
    bg: "#201b45",
    accent: "#eac9ff",
    ink: "#fff8ff",
    headline: "MAKE IT\nA MOMENT.",
    tag: "YOUR EVENT. YOUR SPOTLIGHT.",
    style: "event",
  },
  {
    name: "Lanka festive",
    category: "Sinhala campaigns",
    bg: "#6c1423",
    accent: "#ecc36e",
    ink: "#fff3d3",
    headline: "අලුත් තේරීමක්\nඔබ වෙනුවෙන්",
    tag: "ඔබේ ව්‍යාපාරයට අලුත් ආරම්භයක්",
    style: "sinhala",
  },
];
export function premiumPromotion(index: number): DesignDocument {
  const c = premiumPromotions[index];
  if (!c) throw new Error("Unknown promotion template");
  const d = blank("promotion");
  d.name = c.name;
  d.category = c.category;
  d.background = c.bg;
  d.facts.category = c.category;
  const list = d.pages[0].nodes,
    add = (...args: Parameters<typeof node>) => list.push(node(...args));
  const text = (
    name: string,
    value: string,
    x: number,
    y: number,
    w: number,
    size: number,
    color = c.ink,
    extra: Parameters<typeof node>[6] = {},
  ) =>
    add("text", name, x, y, w, size * 2.5, {
      text: value,
      fontSize: size,
      fill: color,
      bold: true,
      ...extra,
    });
  if (c.style === "food") {
    add("rect", "Side stripe", 0, 0, 22, 1080, { fill: c.accent });
    add("ellipse", "Plate outer", 430, 330, 730, 730, {
      fill: "#332b21",
      stroke: c.accent,
      strokeWidth: 3,
    });
    add("ellipse", "Plate inner", 475, 375, 640, 640, { fill: "#211e17" });
    add("image", "Product image", 460, 360, 620, 620, {
      fill: c.accent,
      shadow: true,
    });
    text("Headline", c.headline, 65, 185, 950, 98);
    text("Offer line", "YOUR SIGNATURE DISH", 65, 630, 370, 28, c.accent);
  }
  if (c.style === "beauty") {
    add("rect", "Rose panel", 540, 0, 540, 1080, { fill: "#dfbbc2" });
    add("rect", "Arch silhouette", 560, 200, 420, 680, {
      fill: "#f9efea",
      radius: 210,
    });
    add("ellipse", "Soft pedestal", 510, 830, 520, 80, {
      fill: "#9b7180",
      opacity: 0.25,
    });
    add("image", "Product image", 585, 325, 370, 530, {
      fill: c.accent,
      shadow: true,
    });
    text("Headline", c.headline, 65, 245, 600, 92, c.ink, {
      font: "Georgia",
      bold: false,
    });
    text("Offer line", "A MOMENT OF SELF CARE", 65, 550, 430, 25, c.accent);
  }
  if (c.style === "tech") {
    for (let i = 0; i < 6; i++)
      add("rect", `Circuit line ${i + 1}`, 480 + i * 110, 280, 2, 750, {
        fill: c.accent,
        rotation: 25,
        opacity: 0.14,
      });
    add("rect", "Glass card", 475, 360, 550, 500, {
      fill: "#25334b",
      stroke: c.accent,
      strokeWidth: 2,
      radius: 32,
      rotation: -8,
    });
    add("image", "Product image", 460, 335, 570, 560, {
      fill: c.accent,
      shadow: true,
    });
    text("Headline", c.headline, 65, 185, 960, 100);
    text("Offer line", "YOUR UPGRADE, YOUR WAY", 65, 655, 450, 26, c.accent);
  }
  if (c.style === "fashion") {
    add("rect", "Image mat", 430, 65, 585, 880, { fill: "#d1c8b7" });
    add("image", "Product image", 465, 110, 515, 800, { fill: c.ink });
    text("Edition label", "01 / THE EDIT", 65, 170, 350, 22, c.accent);
    text("Headline", c.headline, 65, 360, 900, 86, c.ink, {
      font: "Georgia",
      bold: false,
    });
    add("rect", "Editorial rule", 65, 670, 330, 3, { fill: c.accent });
    text("Offer line", "FIND YOUR OWN EXPRESSION", 65, 710, 370, 22, c.ink);
  }
  if (c.style === "travel") {
    add("rect", "Photo arch", 360, 140, 650, 760, {
      fill: "#b1d6c6",
      radius: 300,
    });
    add("image", "Product image", 395, 175, 580, 690, {
      fill: c.accent,
      imageFit: "cover",
    });
    add("ellipse", "Sun disc", 790, 80, 190, 190, { fill: "#edd891" });
    text("Headline", c.headline, 65, 330, 900, 90, c.ink, {
      font: "Georgia",
      bold: false,
    });
    text("Offer line", "EXPLORE YOUR POSSIBILITIES", 65, 670, 430, 24);
  }
  if (c.style === "fitness") {
    add("rect", "Diagonal energy", 620, -150, 290, 1400, {
      fill: c.accent,
      rotation: 25,
    });
    add("ellipse", "Track ring", 460, 320, 620, 620, {
      fill: c.bg,
      stroke: "#74589c",
      strokeWidth: 15,
    });
    add("image", "Product image", 440, 350, 600, 560, {
      fill: c.accent,
      shadow: true,
      rotation: -10,
    });
    text("Headline", c.headline, 65, 210, 1000, 116);
    text("Offer line", "BUILD YOUR MOMENTUM", 65, 650, 410, 26, c.accent);
  }
  if (c.style === "home") {
    add("rect", "Linen panel", 0, 590, 1080, 490, { fill: "#d6cbb6" });
    add("ellipse", "Architectural arch", 530, 150, 480, 760, {
      fill: "#b3aa91",
    });
    add("image", "Product image", 400, 365, 640, 530, {
      fill: c.ink,
      shadow: true,
    });
    text("Headline", c.headline, 65, 200, 1000, 82, c.ink, {
      font: "Georgia",
      bold: false,
    });
    text("Offer line", "CURATE YOUR OWN SPACE", 65, 650, 400, 24, c.ink);
  }
  if (c.style === "kids") {
    for (const [x, y, r, color] of [
      [800, 180, 150, "#ffca66"],
      [660, 700, 300, "#ced0f2"],
      [50, 620, 90, "#efb1b4"],
    ] as const)
      add("ellipse", "Playful bubble", x, y, r, r, { fill: color });
    add("rect", "Gift card", 420, 350, 580, 530, {
      fill: "#ffffff",
      radius: 50,
      rotation: 8,
      shadow: true,
    });
    add("image", "Product image", 460, 380, 500, 450, { fill: c.accent });
    text("Headline", c.headline, 65, 205, 1000, 88);
    text("Offer line", "CHOOSE YOUR LITTLE JOY", 65, 650, 410, 24, c.accent);
  }
  if (c.style === "event") {
    for (let i = 0; i < 5; i++)
      add(
        "ellipse",
        `Spotlight orbit ${i + 1}`,
        160 + i * 50,
        260 + i * 25,
        760 - i * 100,
        760 - i * 100,
        {
          fill: c.bg,
          stroke: i % 2 ? "#7660b7" : c.accent,
          strokeWidth: 2,
          opacity: 0.6,
        },
      );
    add("rect", "Event ticket", 370, 470, 630, 340, {
      fill: "#5a4288",
      radius: 30,
      rotation: -8,
      stroke: c.accent,
      strokeWidth: 2,
    });
    add("image", "Product image", 410, 490, 550, 300, { fill: c.accent });
    text("Headline", c.headline, 65, 200, 1000, 108);
    text("Offer line", "ADD YOUR DATE & VENUE", 65, 845, 800, 25, c.accent);
  }
  if (c.style === "sinhala") {
    add("rect", "Gold frame", 30, 30, 1020, 1020, {
      fill: c.bg,
      stroke: c.accent,
      strokeWidth: 2,
    });
    for (const x of [65, 960])
      for (const y of [65, 910])
        add("rect", "Festival ornament", x, y, 55, 55, {
          fill: c.accent,
          rotation: 45,
        });
    add("ellipse", "Festive podium", 275, 780, 650, 130, {
      fill: c.accent,
      gradient: "#ab752d",
      shadow: true,
    });
    add("image", "Product image", 330, 410, 530, 430, {
      fill: c.accent,
      shadow: true,
    });
    text("Headline", c.headline, 90, 205, 950, 82, c.ink, {
      font: "Abhaya Libre",
      bold: false,
    });
    text(
      "Offer line",
      "ඔබේ දීමනාව මෙහි එක් කරන්න",
      90,
      650,
      800,
      30,
      c.accent,
      { font: "Noto Sans Sinhala", bold: false },
    );
    d.language = "si";
  }
  text("Business name", "YOUR BRAND", 65, 65, 650, 26, c.ink);
  text(
    "Eyebrow",
    c.tag,
    65,
    132,
    950,
    c.style === "sinhala" ? 22 : 18,
    c.accent,
    {
      font: c.style === "sinhala" ? "Noto Sans Sinhala" : "Arial",
      bold: false,
    },
  );
  add("rect", "Call to action pill", 65, 965, 235, 54, {
    fill: c.accent,
    radius: 27,
  });
  text(
    "Call to action",
    c.style === "sinhala" ? "අප අමතන්න" : "DISCOVER MORE",
    82,
    979,
    210,
    20,
    c.bg,
    { font: c.style === "sinhala" ? "Noto Sans Sinhala" : "Arial" },
  );
  text("Contact details", "Your website · contact", 450, 983, 560, 20, c.ink, {
    bold: false,
  });
  return d;
}
