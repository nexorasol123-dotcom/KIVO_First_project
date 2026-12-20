import {
  blank,
  node,
  uid,
  type DesignDocument,
  type DesignNode,
  type StudioKind,
} from "./model";
import { premiumPromotion, premiumPromotions } from "./promotionTemplates";
const promotions = [
  [
    "Electric flash",
    "Flash sales",
    "#062e50",
    "#12d9ed",
    "FLASH\nSALE",
    "THE MOMENT IS NOW",
  ],
  [
    "Crimson impact",
    "Percentage discounts",
    "#a70d27",
    "#ffe242",
    "MAKE IT\nYOURS",
    "YOUR NEXT GREAT FIND",
  ],
  [
    "Sunburst offers",
    "Special offers",
    "#fb6828",
    "#ffdd77",
    "BEST\nOFFER",
    "SOMETHING WORTH CELEBRATING",
  ],
  [
    "Next chapter",
    "Product launches",
    "#151340",
    "#b5a0ff",
    "HELLO,\nNEW.",
    "MEET YOUR NEXT FAVOURITE",
  ],
  [
    "Golden season",
    "Seasonal promotions",
    "#590f20",
    "#edbf65",
    "A GOLDEN\nSEASON",
    "A LITTLE SOMETHING SPECIAL",
  ],
  [
    "Better together",
    "Buy one get one",
    "#184d43",
    "#d0ee9c",
    "BETTER\nTOGETHER",
    "BUY ONE · GET ONE FREE",
  ],
  [
    "Final edit",
    "Clearance sales",
    "#161b28",
    "#fb6e80",
    "THE FINAL\nEDIT",
    "CLEARANCE COLLECTION",
  ],
  [
    "After hours",
    "Limited time",
    "#102b6b",
    "#72caff",
    "DON’T\nMISS OUT",
    "LIMITED-TIME COLLECTION",
  ],
  [
    "Maison collection",
    "Premium products",
    "#29231f",
    "#c5a983",
    "THE ART OF\nEVERYDAY",
    "CURATED WITH CARE",
  ],
  [
    "Social spotlight",
    "Social campaigns",
    "#3e247a",
    "#ffb4cf",
    "IN THE\nSPOTLIGHT",
    "DISCOVER · SHARE · INSPIRE",
  ],
];
const calendarNames = [
  "Contour wall",
  "Studio desk",
  "Month in focus",
  "Year at a glance",
  "Corporate horizon",
  "Business signature",
  "Photo journal",
  "Your story",
  "Quiet days",
  "Gilded seasons",
];
const calendarCategories = [
  "Wall",
  "Desk",
  "Monthly",
  "Yearly",
  "Corporate",
  "Promotional",
  "Photo",
  "Personalized",
  "Minimal",
  "Premium",
];
export const templateList = (kind: StudioKind) =>
  kind === "promotion"
    ? [
        ...promotions.map((p, i) => ({ id: i, name: p[0], category: p[1] })),
        ...premiumPromotions.map((p, i) => ({
          id: i + 10,
          name: p.name,
          category: p.category,
        })),
      ]
    : calendarNames.map((name, i) => ({
        id: i,
        name,
        category: calendarCategories[i],
      }));
export function promotionTemplate(index: number): DesignDocument {
  if (index >= 10) return premiumPromotion(index - 10);
  const [name, category, bg, accent, heading, kicker] = promotions[index];
  const d = blank("promotion");
  d.name = name;
  d.category = category;
  d.background = bg;
  d.gradient = index % 2 ? "" : accent;
  d.facts.category = category;
  const add = (...args: Parameters<typeof node>) =>
    d.pages[0].nodes.push(node(...args));
  add("ellipse", "Atmosphere", 150, 260, 780, 650, {
    fill: accent,
    opacity: 0.14,
    gradient: "#ffffff",
  });
  add("ellipse", "Outer halo", 220, 300, 640, 600, {
    fill: bg,
    stroke: accent,
    strokeWidth: 3,
    opacity: 0.5,
  });
  if (index === 2)
    for (let i = 0; i < 12; i++)
      add("rect", `Sun ray ${i + 1}`, 510, -300, 60, 1400, {
        fill: accent,
        rotation: ((i * 30 + 180) % 360) - 180,
        opacity: 0.08,
      });
  if (index === 1 || index === 6)
    add("rect", "Diagonal accent", 700, -100, 280, 1300, {
      fill: accent,
      rotation: 28,
      opacity: 0.18,
    });
  if (index === 4 || index === 8)
    for (let i = 0; i < 5; i++)
      add(
        "ellipse",
        `Gold light ${i + 1}`,
        70 + i * 220,
        350 + (i % 2) * 200,
        25 + i * 4,
        25 + i * 4,
        { fill: accent, opacity: 0.35, glow: true },
      );
  add("text", "Business name", 65, 55, 650, 50, {
    text: "YOUR BRAND",
    fontSize: 26,
    bold: true,
  });
  add("text", "Eyebrow", 65, 132, 930, 35, {
    text: kicker,
    fontSize: 21,
    fill: accent,
    bold: true,
  });
  add("text", "Headline", 60, 185, 960, 225, {
    text: heading,
    fontSize: index === 8 ? 80 : 112,
    bold: index !== 8,
    font: index === 8 ? "Georgia" : "Arial",
    shadow: true,
  });
  add("ellipse", "Podium shadow", 190, 850, 710, 100, {
    fill: "#000000",
    opacity: 0.25,
  });
  add("ellipse", "Product podium", 190, 792, 710, 130, {
    fill: accent,
    gradient: bg,
    shadow: true,
  });
  add("image", "Product image", 300, 420, 500, 410, {
    fill: accent,
    opacity: 1,
    shadow: true,
  });
  add("badge", "Offer badge", 75, 540, 200, 200, {
    fill: accent,
    stroke: bg,
    strokeWidth: 3,
  });
  add("text", "Badge label", 91, 605, 168, 55, {
    text: "YOUR\nOFFER",
    fontSize: 28,
    bold: true,
    fill: bg,
  });
  add("rect", "Call to action pill", 65, 950, 240, 58, {
    fill: accent,
    radius: 29,
  });
  add("text", "Call to action", 80, 966, 210, 35, {
    text: "EXPLORE NOW",
    fill: bg,
    fontSize: 21,
    bold: true,
  });
  add("text", "Contact details", 450, 967, 565, 55, {
    text: "Add your website · contact",
    fontSize: 21,
  });
  const move = (name: string, patch: Parameters<typeof node>[6]) => {
    const n = d.pages[0].nodes.find((n) => n.name === name);
    if (n) Object.assign(n, patch);
  };
  if (index === 1) {
    move("Headline", {
      text: "EXCLUSIVE\nFINDS",
      x: 55,
      y: 200,
      fontSize: 110,
      stroke: "#ffffff",
      strokeWidth: 1.5,
    });
    move("Product image", {
      x: 270,
      y: 385,
      width: 660,
      height: 470,
      rotation: -12,
    });
    move("Offer badge", { x: 65, y: 730 });
    move("Badge label", { x: 81, y: 795 });
  }
  if (index === 2) {
    move("Headline", { x: 260, y: 160, text: "BEST\nOFFERS", fontSize: 98 });
    move("Offer badge", { x: 805, y: 550 });
    move("Badge label", { x: 821, y: 615 });
    move("Product podium", {
      fill: "#ffffff",
      gradient: "#b3a698",
      height: 155,
    });
    add("rect", "Headline ribbon", 240, 363, 600, 12, {
      fill: accent,
      rotation: -4,
    });
  }
  if (index === 3) {
    move("Headline", { x: 65, y: 200, fontSize: 95 });
    move("Product image", {
      x: 520,
      y: 350,
      width: 470,
      height: 520,
      rotation: 12,
    });
    move("Product podium", { x: 500, width: 520 });
    move("Offer badge", {
      x: 70,
      y: 620,
      width: 250,
      height: 100,
      radius: 40,
      type: "rect",
    });
    move("Badge label", {
      x: 90,
      y: 645,
      text: "NEW ARRIVAL",
      fontSize: 26,
      width: 220,
    });
  }
  if (index === 4) {
    move("Headline", {
      x: 125,
      y: 170,
      font: "Great Vibes",
      fontSize: 115,
      bold: false,
      text: "A Golden\nSeason",
    });
    move("Offer badge", { x: 805, y: 590 });
    move("Badge label", { x: 821, y: 655 });
    add("rect", "Gold edge left", 0, 0, 16, 1080, { fill: accent });
    add("rect", "Gold edge right", 1064, 0, 16, 1080, { fill: accent });
  }
  if (index === 5) {
    move("Headline", { fontSize: 87 });
    move("Product image", {
      x: 220,
      y: 480,
      width: 400,
      height: 340,
      rotation: -10,
    });
    add("image", "Second product", 580, 480, 350, 340, {
      fill: accent,
      rotation: 10,
      shadow: true,
    });
    move("Offer badge", { x: 800, y: 180 });
    move("Badge label", { x: 815, y: 245, text: "1 + 1", fontSize: 42 });
  }
  if (index === 6) {
    move("Headline", { x: 65, y: 270, fontSize: 95 });
    move("Product image", { x: 550, y: 420, width: 450, height: 430 });
    move("Product podium", { x: 520, width: 500 });
    move("Offer badge", { x: 60, y: 610 });
    move("Badge label", { x: 76, y: 675 });
    add("rect", "Top sale strip", 0, 120, 1080, 62, { fill: accent });
    move("Eyebrow", { y: 137, fill: bg });
  }
  if (index === 7) {
    move("Headline", { x: 70, y: 200, fontSize: 106 });
    move("Outer halo", {
      x: 470,
      y: 320,
      width: 610,
      height: 610,
      strokeWidth: 12,
    });
    move("Product image", { x: 440, y: 400, width: 580, height: 480 });
    move("Product podium", { x: 430, width: 620 });
    move("Offer badge", { x: 70, y: 590 });
    move("Badge label", { x: 86, y: 655 });
  }
  if (index === 8) {
    move("Headline", { x: 90, y: 210, fontSize: 75 });
    move("Atmosphere", { opacity: 0.06 });
    move("Outer halo", { strokeWidth: 1, opacity: 0.25 });
    move("Product image", { x: 330, y: 405, width: 430, height: 450 });
    move("Offer badge", { x: 835, y: 140, width: 130, height: 130 });
    move("Badge label", {
      x: 850,
      y: 180,
      width: 100,
      fontSize: 20,
      text: "THE\nEDIT",
    });
    add("rect", "Fine frame", 35, 35, 1010, 1010, {
      fill: bg,
      opacity: 0.5,
      stroke: accent,
      strokeWidth: 1,
    });
    const frame = d.pages[0].nodes.pop()!;
    d.pages[0].nodes.unshift(frame);
  }
  if (index === 9) {
    move("Headline", {
      x: 60,
      y: 230,
      fontSize: 100,
      text: "MADE TO\nSTAND OUT",
    });
    move("Product image", {
      x: 310,
      y: 440,
      width: 500,
      height: 450,
      rotation: -8,
    });
    move("Offer badge", { x: 800, y: 720 });
    move("Badge label", { x: 817, y: 785 });
    add("ellipse", "Social bubble", 870, 180, 80, 80, {
      fill: accent,
      opacity: 0.4,
    });
  }
  return d;
}
export function calendarTemplate(index: number): DesignDocument {
  const d = blank("calendar");
  d.name = calendarNames[index];
  d.category = calendarCategories[index];
  const color = [
    "#086c70",
    "#304d86",
    "#bb3266",
    "#24724e",
    "#203a5a",
    "#7f3f9f",
    "#b37149",
    "#3b7189",
    "#4a535d",
    "#957433",
  ][index];
  d.background = index === 9 ? "#fffcf4" : "#ffffff";
  const yearly = [0, 3, 4, 5, 8, 9].includes(index),
    landscape = index === 1;
  if (landscape) {
    d.width = (297 / 25.4) * 96;
    d.height = (210 / 25.4) * 96;
  }
  const make = (month: number) => {
    const ns: DesignNode[] = [];
    ns.push(
      node("rect", "Header panel", 0, 0, d.width, yearly ? 340 : 230, {
        fill: color,
        gradient: index === 8 ? undefined : "#152b3b",
      }),
    );
    ns.push(
      node(
        "ellipse",
        "Header contour",
        d.width * 0.5,
        -80,
        d.width * 0.7,
        yearly ? 500 : 360,
        { fill: "#ffffff", opacity: 0.1 },
      ),
    );
    ns.push(
      node("text", "Year", 40, 55, 250, 100, {
        text: String(d.year),
        fontSize: 76,
        font: "Georgia",
      }),
    );
    ns.push(
      node("text", "Business name", 40, 165, 400, 45, {
        text: "YOUR COMPANY",
        fontSize: 24,
        bold: true,
      }),
    );
    ns.push(
      node(
        "image",
        "Feature photo",
        d.width * 0.52,
        35,
        d.width * 0.42,
        yearly ? 260 : 155,
        { fill: "#ffffff", opacity: 0.85 },
      ),
    );
    if (yearly) {
      for (let m = 0; m < 12; m++)
        ns.push(
          node(
            "month",
            `Month ${m + 1}`,
            36 + ((m % 3) * (d.width - 60)) / 3,
            385 + Math.floor(m / 3) * 162,
            (d.width - 96) / 3,
            148,
            { month: m, fill: color, fontSize: 22, dateSize: 15, gap: 2 },
          ),
        );
    } else {
      ns.push(
        node(
          "month",
          "Calendar month",
          45,
          landscape ? 280 : 340,
          d.width - 90,
          landscape ? 410 : 600,
          {
            month,
            fill: color,
            fontSize: landscape ? 38 : 42,
            dateSize: landscape ? 28 : 32,
            gap: 5,
          },
        ),
      );
    }
    ns.push(
      node("rect", "Footer bar", 0, d.height - 80, d.width, 80, {
        fill: color,
      }),
    );
    ns.push(
      node("text", "Contact details", 35, d.height - 49, d.width - 70, 32, {
        text: "Your website  •  Your contact  •  Your address",
        fontSize: 18,
      }),
    );
    const find = (name: string) => ns.find((n) => n.name === name)!;
    const photo = find("Feature photo"),
      header = find("Header panel"),
      year = find("Year"),
      business = find("Business name"),
      contour = find("Header contour");
    if (index === 0) {
      contour.x = -80;
      contour.y = 245;
      contour.width = d.width + 160;
      contour.height = 155;
      contour.fill = "#ffffff";
      contour.opacity = 1;
      photo.x = 410;
      photo.y = 25;
      photo.width = 340;
      photo.height = 245;
    }
    if (index === 1) {
      header.width = 400;
      header.height = d.height;
      photo.x = 30;
      photo.y = 250;
      photo.width = 340;
      photo.height = 350;
      year.x = 35;
      business.x = 35;
      const month = find("Calendar month");
      month.x = 440;
      month.y = 155;
      month.width = d.width - 485;
      month.height = 480;
      contour.hidden = true;
    }
    if (index === 2) {
      photo.x = 35;
      photo.y = 35;
      photo.width = 200;
      photo.height = 155;
      year.x = 490;
      business.x = 300;
      business.y = 170;
      find("Calendar month").y = 300;
    }
    if (index === 3) {
      header.height = 300;
      photo.x = 40;
      photo.y = 30;
      photo.width = 450;
      photo.height = 230;
      year.x = 530;
      year.y = 90;
      business.x = 530;
      business.y = 205;
      business.fontSize = 19;
    }
    if (index === 4) {
      header.height = 320;
      photo.x = 35;
      photo.y = 35;
      photo.width = 330;
      photo.height = 245;
      year.x = 440;
      year.y = 65;
      business.x = 440;
      business.y = 185;
      ns.push(
        node("rect", "Corporate accent", 0, 320, d.width, 10, {
          fill: "#d3b57d",
        }),
      );
    }
    if (index === 5) {
      header.height = 290;
      photo.x = 480;
      photo.width = 270;
      photo.height = 220;
      ns.push(
        node("rect", "Promotion banner", 40, 300, d.width - 80, 44, {
          fill: color,
          radius: 8,
        }),
      );
      ns.push(
        node("text", "Promotion message", 60, 312, d.width - 120, 32, {
          text: "A YEAR OF POSSIBILITIES",
          fontSize: 20,
        }),
      );
    }
    if (index === 6) {
      header.height = 520;
      photo.x = 25;
      photo.y = 25;
      photo.width = d.width - 50;
      photo.height = 370;
      year.x = 35;
      year.y = 415;
      year.fontSize = 56;
      business.x = 350;
      business.y = 445;
      business.fontSize = 22;
      const month = find("Calendar month");
      month.y = 560;
      month.height = 445;
      month.fontSize = 36;
      month.dateSize = 25;
      contour.hidden = true;
    }
    if (index === 7) {
      header.height = 300;
      year.x = 50;
      year.y = 80;
      photo.x = 420;
      photo.y = 35;
      photo.width = 320;
      photo.height = 220;
      contour.opacity = 0.25;
      ns.push(
        node("text", "Personal note", 50, 950, d.width - 100, 45, {
          text: "Make room for wonderful days.",
          font: "Georgia",
          fontSize: 23,
          fill: color,
        }),
      );
    }
    if (index === 8) {
      header.fill = "#ffffff";
      header.gradient = undefined;
      year.fill = color;
      year.fontSize = 112;
      year.y = 30;
      business.fill = color;
      business.y = 190;
      photo.hidden = true;
      contour.hidden = true;
      for (const n of ns.filter((n) => n.type === "month")) {
        n.y -= 65;
        n.height = 160;
        n.font = "Georgia";
        n.fill = "#424b54";
      }
      ns.push(
        node("rect", "Hairline divider", 40, 265, d.width - 80, 1, {
          fill: color,
          opacity: 0.3,
        }),
      );
    }
    if (index === 9) {
      header.fill = "#242d32";
      header.gradient = "#424a49";
      photo.x = 440;
      photo.width = 290;
      photo.height = 230;
      year.fill = "#dec891";
      business.fill = "#dec891";
      ns.push(
        node("rect", "Gilded border", 15, 15, d.width - 30, d.height - 30, {
          fill: "#ffffff",
          opacity: 0.04,
          stroke: color,
          strokeWidth: 3,
        }),
      );
      for (const x of [30, d.width - 54])
        for (const y of [30, d.height - 54])
          ns.push(
            node("rect", "Corner ornament", x, y, 24, 24, {
              fill: color,
              rotation: 45,
            }),
          );
    }
    return ns;
  };
  d.pages = Array.from({ length: yearly ? 1 : 12 }, (_, m) => ({
    id: uid(),
    name: yearly ? "Full year" : `Month ${m + 1}`,
    nodes: make(m),
  }));
  return d;
}
