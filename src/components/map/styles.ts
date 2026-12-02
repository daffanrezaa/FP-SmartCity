// Die-cut sticker map markers (bold smooth white outline + clean simple shapes) & coastal radius styles.
import { Fill, Icon, Stroke, Style, Text } from "ol/style";
import type { FeatureLike } from "ol/Feature";
import type { Status } from "@/lib/types";

export const C = {
  navy700: "#0284C7",
  ink: "#0F2238",
  teal700: "#0369A1",
  ok600: "#55AC68",
  danger600: "#E26A5C",
  off500: "#8A9BAE",
  sun: "#F5B82E",
  n900: "#0C1E33",
  white: "#FFFFFF",
  robArea: "#38BDF8",
  subsArea: "#F5B82E",
  robLabel: "#0369A1",
  subsLabel: "#B45309",
};

// Simple roofed-well outer silhouette (36x36) for smooth bold white sticker outline.
const WELL_OUTER =
  "M18 5.4L28.4 13.2Q29.2 13.9 28.2 14.5L26.2 14.5L26.2 19.6L27.2 19.6Q28.2 19.6 28.2 20.8L27.6 27.6Q27.3 30.8 24 30.8L12 30.8Q8.7 30.8 8.4 27.6L7.8 20.8Q7.8 19.6 8.8 19.6L9.8 19.6L9.8 14.5L7.8 14.5Q6.8 13.9 7.6 13.2Z";

// Simple coastal wave silhouette (36x36) for sensor rob.
const ROB_OUTER =
  "M6.8 24.4C6.8 14.8 13.6 7.8 21.4 7.8C25.3 7.8 28.2 10 28.8 12.9C27 12.1 24.4 12.5 23.1 14.5C21.8 16.5 23.1 19.1 25.8 19.5C27.2 19.7 28.4 19.4 29.2 18.9C29.2 25.2 24.6 29.2 18 29.2C11.6 29.2 6.8 27.4 6.8 24.4Z";
const ROB_INNER =
  "M11.3 24.5C11.3 18.9 15.2 13.8 20.5 12.8C18.2 15.3 17.8 19 20.1 21.5C21.8 23.3 24.1 23.6 25.8 23.1C24.7 25.4 21.6 26.6 17.8 26.6C14 26.6 11.3 25.7 11.3 24.5Z";

// Simple teardrop pin silhouette (36x36) for verified citizen reports & location picker.
const PIN_OUTER =
  "M18 5.4C12.4 5.4 8 9.8 8 15.4C8 22.5 18 30.8 18 30.8C18 30.8 28 22.5 28 15.4C28 9.8 23.6 5.4 18 5.4Z";

const LABEL_RESOLUTION = 4.8;

let fontFamily: string | null = null;
const font = () => (fontFamily ??= getComputedStyle(document.body).fontFamily || "system-ui, sans-serif");

const label = (text: string, color: string, offsetY = 0) =>
  new Text({
    text,
    font: `600 11.5px ${font()}`,
    fill: new Fill({ color }),
    stroke: new Stroke({ color: C.white, width: 3.8 }),
    offsetY,
  });

const iconCache = new Map<string, string>();
function svgDataUrl(key: string, svg: string): string {
  let url = iconCache.get(key);
  if (!url) {
    url = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
    iconCache.set(key, url);
  }
  return url;
}

/** Builds a clean die-cut sticker SVG: soft drop shadow + bold smooth white outline + inner icon artwork + optional danger dot. */
function stickerSvg(
  size: number,
  outerPath: string,
  innerArtwork: string,
  selected: boolean,
  danger = false,
): string {
  const strokeW = selected ? 6.6 : 5.6;
  const haloColor = selected ? "#F5B82E" : danger ? "#E26A5C" : "";
  const halo = haloColor
    ? `<path d="${outerPath}" fill="none" stroke="${haloColor}" stroke-width="${selected ? 10 : 8.6}" stroke-linejoin="round" stroke-linecap="round" opacity="${selected ? 0.6 : 0.45}"/>`
    : "";
  const dangerBadge = danger
    ? `<circle cx="29.5" cy="7.5" r="5" fill="#E26A5C" stroke="#FFFFFF" stroke-width="2.2"/>`
    : "";
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 36 36">` +
    halo +
    `<path d="${outerPath}" transform="translate(0 1.4)" fill="rgba(12,30,51,0.26)" stroke="rgba(12,30,51,0.26)" stroke-width="${strokeW}" stroke-linejoin="round" stroke-linecap="round"/>` +
    `<path d="${outerPath}" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="${strokeW}" stroke-linejoin="round" stroke-linecap="round"/>` +
    innerArtwork +
    dangerBadge +
    `</svg>`
  );
}

/** Simple brown roofed-well artwork (muted slate when offline). */
function wellArtwork(offline: boolean): string {
  const roof = offline ? "#7E8E9F" : "#7A4722";
  const post = offline ? "#94A3B8" : "#9E6334";
  const body = offline ? "#8A9BAE" : "#A66A38";
  const rim = offline ? "#C6D3E0" : "#CFA070";
  const opening = offline ? "#CBD5E1" : "#38BDF8";
  return (
    // Posts & inner opening
    `<rect x="10.4" y="13.8" width="15.2" height="6.2" fill="#FFFFFF"/>` +
    `<rect x="10.4" y="13.8" width="2.8" height="6.2" fill="${post}"/>` +
    `<rect x="22.8" y="13.8" width="2.8" height="6.2" fill="${post}"/>` +
    `<rect x="12.6" y="15.2" width="10.8" height="1.5" rx="0.7" fill="${roof}" opacity="0.75"/>` +
    // Small water surface hint inside well mouth
    `<ellipse cx="18" cy="19.6" rx="5.2" ry="1.6" fill="${opening}"/>` +
    // Rounded well wall + lighter top rim
    `<path d="M8.4 20.6Q8.4 19.6 9.4 19.6L26.6 19.6Q27.6 19.6 27.6 20.6L27 27.5Q26.7 30.6 23.8 30.6L12.2 30.6Q9.3 30.6 9 27.5Z" fill="${body}"/>` +
    `<rect x="8.1" y="19.4" width="19.8" height="3.2" rx="1.4" fill="${rim}"/>` +
    // Simple pitched roof
    `<path d="M18 5.4L28.4 13.2Q29 13.8 28.1 14.3L7.9 14.3Q7 13.8 7.6 13.2Z" fill="${roof}"/>`
  );
}

/** Titik sumur: simple brown well sticker with bold smooth white outline. */
export function wellStyle(status: Status, selected: boolean, id: string, resolution: number): Style[] {
  const size = selected ? 40 : 34;
  const src = svgDataUrl(
    `well-v3-${status}-${selected}`,
    stickerSvg(size, WELL_OUTER, wellArtwork(status === "offline"), selected, status === "danger"),
  );
  return [
    new Style({
      image: new Icon({ src, anchor: [0.5, 0.55] }),
      text: resolution <= LABEL_RESOLUTION ? label(id, C.n900, -22) : undefined,
      zIndex: selected ? 65 : 40,
    }),
  ];
}

/** Sensor rob: vibrant coastal blue wave sticker with bold smooth white outline. */
export function robStyle(status: Status, selected: boolean, id: string, resolution: number): Style[] {
  const offline = status === "offline";
  const main = offline ? "#8A9BAE" : "#0284C7";
  const inner = offline ? "#C6D3E0" : "#56C2F6";
  const size = selected ? 40 : 34;
  const src = svgDataUrl(
    `rob-v3-${status}-${selected}`,
    stickerSvg(
      size,
      ROB_OUTER,
      `<path d="${ROB_OUTER}" fill="${main}"/><path d="${ROB_INNER}" fill="${inner}"/>`,
      selected,
      status === "danger",
    ),
  );
  return [
    new Style({
      image: new Icon({ src, anchor: [0.5, 0.55] }),
      text: resolution <= LABEL_RESOLUTION ? label(id, C.n900, -22) : undefined,
      zIndex: selected ? 70 : 50,
    }),
  ];
}

/** Verified citizen report: warm sun-yellow pin sticker with bold smooth white outline. */
export function reportStyle(selected: boolean): Style[] {
  const size = selected ? 38 : 32;
  const src = svgDataUrl(
    `report-v3-${selected}`,
    stickerSvg(
      size,
      PIN_OUTER,
      `<path d="${PIN_OUTER}" fill="#F5B82E"/><circle cx="18" cy="15.2" r="4.2" fill="#FFFFFF"/>`,
      selected,
    ),
  );
  return [
    new Style({
      image: new Icon({ src, anchor: [0.5, 0.88] }),
      zIndex: selected ? 68 : 45,
    }),
  ];
}

function hexToRgba(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

let hatch: CanvasPattern | null = null;
function subsidencePattern(): CanvasPattern | string {
  if (hatch) return hatch;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 8;
  const ctx = canvas.getContext("2d");
  if (!ctx) return hexToRgba(C.subsArea, 0.16);
  ctx.fillStyle = hexToRgba(C.subsArea, 0.14);
  ctx.fillRect(0, 0, 8, 8);
  ctx.strokeStyle = hexToRgba(C.subsArea, 0.42);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.lineTo(8, 0);
  ctx.stroke();
  hatch = ctx.createPattern(canvas, "repeat");
  return hatch ?? hexToRgba(C.subsArea, 0.16);
}

export function areaStyle(feature: FeatureLike, selected: boolean, resolution = 10): Style {
  const category = feature.get("category") as "rob" | "subsidence";
  const name = feature.get("name") as string;
  const rateClass = feature.get("rateClass") as string | undefined;
  const showLabel = selected || resolution <= 10;
  if (category === "rob") {
    return new Style({
      fill: new Fill({ color: hexToRgba(C.robArea, selected ? 0.3 : 0.2) }),
      stroke: new Stroke({ color: selected ? "#F5B82E" : "rgba(186, 230, 253, 0.82)", width: selected ? 2.2 : 1.5 }),
      text: showLabel ? label(name, C.n900, 28) : undefined,
      zIndex: 20,
    });
  }
  return new Style({
    fill: new Fill({ color: subsidencePattern() }),
    stroke: new Stroke({ color: hexToRgba(selected ? "#FFFFFF" : C.subsArea, selected ? 0.95 : 0.8), width: selected ? 2.2 : 1.6, lineDash: [6, 5] }),
    text: showLabel ? label(rateClass ? `${name} (${rateClass})` : name, C.subsLabel) : undefined,
    zIndex: 10,
  });
}

/** Location picker pin for citizen report form (coastal blue sticker pin). */
export function pinStyle(): Style[] {
  const src = svgDataUrl(
    "picker-pin-v3",
    stickerSvg(
      36,
      PIN_OUTER,
      `<path d="${PIN_OUTER}" fill="${C.navy700}"/><circle cx="18" cy="15.2" r="4.2" fill="#FFFFFF"/>`,
      false,
    ),
  );
  return [
    new Style({ image: new Icon({ src, anchor: [0.5, 0.88] }) }),
  ];
}
