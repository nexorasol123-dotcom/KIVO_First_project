import { PDFDocument, rgb, type PDFPage } from "pdf-lib";
import { pointsPerMillimeter } from "../../print-sheet";
import { readPrintArtwork } from "../../print-artwork";
import { cardSheet, exportError, size, type CardPerson, type CardProject, type CardSide } from "./model";

const family = '"Segoe UI", "ID Sinhala", "ID Tamil", sans-serif';
let fonts: Promise<unknown> | undefined;
function loadFonts() {
  fonts ??= Promise.all([
    document.fonts.load('24px "ID Sinhala"', "සිංහල"),
    document.fonts.load('24px "ID Tamil"', "தமிழ்"),
  ]).catch(error => { fonts = undefined; throw error; });
  return fonts;
}
async function loadImage(source: string) {
  if (!source) return undefined;
  const image = new Image();
  image.src = source;
  await image.decode();
  return image;
}
function contrast(hex: string) {
  const values = [1,3,5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255);
  const linear = values.map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
  return linear[0] * .2126 + linear[1] * .7152 + linear[2] * .0722 > .179 ? "#172033" : "#ffffff";
}
type Context = CanvasRenderingContext2D;
function rect(ctx: Context, x: number, y: number, w: number, h: number, color: string, radius = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}
function text(ctx: Context, value: string, x: number, y: number, width: number, fontSize: number, color: string, weight = 400, align: CanvasTextAlign = "left") {
  ctx.font = `${weight} ${fontSize}px ${family}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(value, x, y, width);
}
function paragraph(ctx: Context, value: string, x: number, y: number, width: number, lines: number, fontSize: number, color: string) {
  const segments = Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(value), item => item.segment);
  const wrap = (font: number) => {
    ctx.font = `400 ${font}px ${family}`;
    const result: string[] = [];
    let current = "";
    for (const segment of segments) {
      if (segment === "\n" || (ctx.measureText(current + segment).width > width && current)) {
        result.push(current); current = "";
      }
      if (segment !== "\n") current += segment;
    }
    if (current) result.push(current);
    return result;
  };
  let used = fontSize, result = wrap(used);
  const height = lines * fontSize * 1.45;
  while (result.length * used * 1.45 > height && used > 1.5) {
    used -= .15; result = wrap(used);
  }
  // Extremely dense manual line breaks are consolidated to fit the card.
  if (result.length * used * 1.45 > height) result = wrap(used).filter(line => line.trim());
  const spacing = Math.min(used * 1.45, height / Math.max(1, result.length));
  result.forEach((line, index) => text(ctx, line, x, y + index * spacing, width, Math.min(used, spacing / 1.1), color));
}
function photo(ctx: Context, image: HTMLImageElement | undefined, x: number, y: number, w: number, h: number, shape: CardProject["photoShape"], accent: string) {
  const radius = shape === "circle" ? Math.min(w,h)/2 : shape === "rounded" ? 2 : 0;
  ctx.save();
  ctx.beginPath();
  if (shape === "circle") ctx.ellipse(x + w/2, y + h/2, Math.min(w,h)/2, Math.min(w,h)/2, 0, 0, Math.PI*2);
  else ctx.roundRect(x,y,w,h,radius);
  ctx.clip();
  rect(ctx,x,y,w,h,"#e2e8f0");
  if (image) {
    const ratio = Math.max(w / image.width, h / image.height);
    const sw = w / ratio, sh = h / ratio;
    ctx.drawImage(image,(image.width-sw)/2,(image.height-sh)/2,sw,sh,x,y,w,h);
  } else {
    ctx.fillStyle = "#9caabd";
    ctx.beginPath(); ctx.arc(x+w/2,y+h*.37,Math.min(w,h)*.17,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x+w/2,y+h*.78,w*.32,h*.25,0,0,Math.PI*2); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = accent; ctx.lineWidth = .45;
  ctx.beginPath();
  if (shape === "circle") ctx.ellipse(x+w/2,y+h/2,Math.min(w,h)/2,Math.min(w,h)/2,0,0,Math.PI*2);
  else ctx.roundRect(x,y,w,h,radius);
  ctx.stroke();
}
function logo(ctx: Context, image: HTMLImageElement | undefined, x: number, y: number, width: number, height: number, color: string) {
  if (image) {
    const ratio = Math.min(width/image.width,height/image.height);
    const w = image.width*ratio, h = image.height*ratio;
    ctx.drawImage(image,x+(width-w)/2,y+(height-h)/2,w,h);
  } else {
    ctx.strokeStyle = color; ctx.lineWidth = .6;
    ctx.beginPath(); ctx.roundRect(x+1,y+1,width-2,height-2,1.4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x+2.5,y+height/2); ctx.lineTo(x+width/2,y+height-2.5); ctx.lineTo(x+width-2.5,y+2.5); ctx.stroke();
  }
}
async function draw(project: CardProject, person: CardPerson, side: CardSide, dpi: number) {
  await loadFonts();
  const [photoImage, logoImage] = await Promise.all([loadImage(person.photo), loadImage(project.logo)]);
  const { width: w, height: h } = size(project.orientation);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w / 25.4 * dpi); canvas.height = Math.round(h / 25.4 * dpi);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("ID card canvas unavailable.");
  ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
  const ink = contrast(project.background), accentInk = contrast(project.accent);
  const portrait = project.orientation === "portrait";
  const accent = project.accent;
  const minimal = project.template === "minimal";
  const reversed = project.template === "event" || project.template === "medical";
  ctx.fillStyle = project.background; ctx.fillRect(0,0,w,h);
  if (project.template === "event") {
    ctx.globalAlpha = .22; rect(ctx,w*.65,0,w*.35,h,accent); ctx.globalAlpha = 1;
  } else if (project.template === "minimal") {
    rect(ctx,0,0,2.3,h,accent); rect(ctx,w-2.3,0,2.3,h,accent);
  } else if (project.template === "medical") {
    rect(ctx,0,h-2,w,2,accent);
  } else if (project.template === "campus") {
    rect(ctx,0,h-4,w,4,accent);
  }
  const head = portrait ? 17 : 13;
  const headingInk = minimal ? ink : accentInk;
  if (minimal) rect(ctx,4,head-.6,w-8,.6,accent);
  else rect(ctx,0,0,w,head,accent);
  logo(ctx,logoImage,4,3.1,head-6,head-6,headingInk);
  text(ctx,project.organization || "Organization name",head+2,head*.43,w-head-6,portrait?3.8:4.2,headingInk,700);
  text(ctx,project.subtitle || "IDENTIFICATION CARD",head+2,head*.75,w-head-6,2.1,headingInk,500);
  if (side === "back") {
    text(ctx,"CARDHOLDER INFORMATION",w/2,head+6,w-8,2.8,ink,700,"center");
    text(ctx,person.name || "Full name",w/2,head+11,w-10,3.5,ink,700,"center");
    text(ctx,person.number || "ID number",w/2,head+15.5,w-10,2.7,ink,500,"center");
    const bodyY = head+21;
    paragraph(ctx,project.backText,5,bodyY,w-10,portrait?8:3,2.65,ink);
    if (project.contact) text(ctx,project.contact,w/2,h-5,w-10,2.6,ink,600,"center");
    return canvas;
  }
  if (portrait) {
    photo(ctx,photoImage,14,21,26,28,project.photoShape,accent);
    text(ctx,person.name || "Full name",w/2,54,w-8,4.6,ink,750,"center");
    text(ctx,person.role || "Position / role",w/2,59,w-10,3.1,ink,500,"center");
    text(ctx,person.department,w/2,63.5,w-10,2.75,ink,400,"center");
    if (minimal) rect(ctx,9,68,w-18,.5,accent);
    else rect(ctx,5,68,w-10,9,accent,1.5);
    text(ctx,person.number || "ID number",w/2,72.5,w-14,3.6,minimal?ink:accentInk,700,"center");
    if (person.validUntil) text(ctx,`Valid until ${person.validUntil}`,w/2,80.5,w-8,2.3,ink,500,"center");
  } else {
    photo(ctx,photoImage,reversed?w-28:5,17,23,28,project.photoShape,accent);
    const x=reversed?5:32, width=w-37;
    text(ctx,person.name || "Full name",x,21,width,5,ink,750);
    text(ctx,person.role || "Position / role",x,27,width,3.2,ink,500);
    text(ctx,person.department,x,32,width,2.8,ink);
    if (minimal) rect(ctx,x,35.5,width,.5,accent);
    else rect(ctx,x,35.5,width,8,accent,1.5);
    text(ctx,person.number || "ID number",x+(minimal?0:3),39.5,width-6,3.4,minimal?ink:accentInk,700);
    if (person.validUntil) text(ctx,`Valid until ${person.validUntil}`,x,48,width,2.4,ink,500);
  }
  return canvas;
}
export const renderCard = draw;

export async function cardImage(file: File, preserveTransparency: boolean) {
  const { canvas } = await readPrintArtwork(file, { preserveTransparency });
  const ratio = Math.min(1, 1000/Math.max(canvas.width,canvas.height));
  const small = document.createElement("canvas");
  small.width = Math.max(1,Math.round(canvas.width*ratio));
  small.height = Math.max(1,Math.round(canvas.height*ratio));
  small.getContext("2d")!.drawImage(canvas,0,0,small.width,small.height);
  const result = small.toDataURL(preserveTransparency ? "image/png" : "image/jpeg", .9);
  if (result.length > 2500000) throw new Error("Image is too complex. Choose a smaller image.");
  return result;
}
const pt = pointsPerMillimeter;
function cutLines(page: PDFPage, x: number, y: number, w: number, h: number) {
  const line = (x1: number,y1: number,x2: number,y2: number) => page.drawLine({
    start:{ x:x1,y:y1 },end:{ x:x2,y:y2 },thickness:.35,color:rgb(.45,.45,.45),
  });
  const mark=1.3*pt;
  for (const [a,b,dx,dy] of [[x,y,-1,-1],[x+w,y,1,-1],[x,y+h,-1,1],[x+w,y+h,1,1]]) {
    line(a+dx*.4*pt,b,a+dx*mark,b); line(a,b+dy*.4*pt,a,b+dy*mark);
  }
}
export async function exportCards(project: CardProject, layout: "individual" | "sheet") {
  const error = exportError(project);
  if (error) throw new Error(error);
  const pdf = await PDFDocument.create();
  pdf.setTitle(project.title);
  const dimensions = size(project.orientation);
  const sheet = cardSheet(project.orientation);
  const w=dimensions.width*pt,h=dimensions.height*pt;
  const sides: CardSide[] = project.doubleSided ? ["front","back"] : ["front"];
  const images = new Map<string, Awaited<ReturnType<typeof pdf.embedPng>>>();
  async function image(person: CardPerson, side: CardSide) {
    const key = person.id+side;
    const existing = images.get(key);
    if (existing) return existing;
    const canvas = await draw(project,person,side,300);
    const embedded = await pdf.embedPng(canvas.toDataURL("image/png"));
    images.set(key,embedded);
    return embedded;
  }
  const people = project.people.flatMap(person => Array.from({length:project.copies},()=>person));
  if (layout === "individual") {
    for (const person of people) for (const side of sides) {
      const page=pdf.addPage([w,h]);
      page.drawImage(await image(person,side),{x:0,y:0,width:w,height:h});
    }
  } else {
    for (let offset=0;offset<people.length;offset+=sheet.cells.length) for (const side of sides) {
      const page=pdf.addPage([sheet.width*pt,sheet.height*pt]);
      const group=people.slice(offset,offset+sheet.cells.length);
      for (let index=0;index<group.length;index++) {
        const cell=sheet.cells[index];
        // Mirror columns on the back page for long-edge duplex printing.
        const x=(side==="back" ? sheet.width-cell.x-sheet.cellWidth : cell.x)*pt;
        const y=(sheet.height-cell.y-sheet.cellHeight)*pt;
        page.drawImage(await image(group[index],side),{x,y,width:w,height:h});
        if (project.cutGuides) cutLines(page,x,y,w,h);
      }
    }
  }
  return pdf.save();
}
