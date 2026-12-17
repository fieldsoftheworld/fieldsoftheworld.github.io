#!/usr/bin/env node
// Generates `public/ftw-basemap.json`, the Fields of The World basemap style.
//
// Run by `npm run build:style`, which `npm run build` runs first. Vite copies
// `public/` into the built `map/` directory, so the style ends up served at
// `/map/ftw-basemap.json` from this site, alongside the app that uses it.
//
// The style is a colour flavor over Protomaps' OpenStreetMap basemap, served
// keylessly by tiles.portolan-sdi.org. Only the colours live here: the layer
// list, filters and zoom ramps come from `@protomaps/basemaps`'s own `layers()`
// generator, the same one that builds the styles that service publishes. That
// keeps this file to a palette rather than ~75 hand-maintained layer
// definitions, and means an upstream release that retunes a layer carries FTW's
// cartography along with it.
//
// Why a style of our own, rather than one of the service's: this map's whole
// job is to show field boundary polygons coloured by collection year, on an
// RdYlBu ramp running from dark red through yellow to dark blue. A general
// basemap has no reason to stay out of those hues, and `portolan-positron`'s
// blue-grey water and dusty-rose boundaries sit right in them. The palette
// below is built from the FTW brand tokens in `static/css/styles.css` -- deep
// teal, meadow green, yellow-green, powder blue -- which between them avoid the
// whole red-to-orange end of that ramp, and are held far enough down in
// saturation that the blue end still reads as data rather than as basemap.

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { layers } from "@protomaps/basemaps";

const TILES = "https://tiles.portolan-sdi.org";
const ATTRIBUTION = "© OpenStreetMap contributors, Protomaps";

// FTW brand tokens, from static/css/styles.css :root.
const CYPRUS = "#004747";
const MOUNTAIN_MEADOW = "#22a070";
const YELLOW_GREEN = "#c0d85b";

// Tints of those tokens. Land is a near-white with the faintest cyprus cast,
// so the page and the map read as one surface; everything else is placed
// relative to it.
const FTW_FLAVOR = {
  background: "#f4f7f5",
  earth: "#f6f8f6",

  // Vegetation in the brand's two greens, at the strength of a watermark.
  // Farmland is deliberately the most present of them: it is what this map
  // is about, and it gives the field polygons somewhere to belong.
  park_a: "#e4eee1",
  park_b: "#cfe3cb",
  wood_a: "#e1ece0",
  wood_b: "#c9e0c8",
  scrub_a: "#e9eedd",
  scrub_b: "#d8e4bd",

  hospital: "#eceeee",
  industrial: "#ebeeee",
  school: "#eceeea",
  pedestrian: "#eaeeeb",
  glacier: "#f4f9fa",
  sand: "#f1f1e4",
  beach: "#f1efdf",
  aerodrome: "#e9eded",
  runway: "#fafcfb",
  zoo: "#e6eee6",
  military: "#eceeec",

  // Powder blue, well below the saturation of the overlay's 2017-2019 blues.
  water: "#cfe3e8",

  tunnel_other_casing: "#e4eae8",
  tunnel_minor_casing: "#e4eae8",
  tunnel_link_casing: "#dfe7e4",
  tunnel_major_casing: "#d9e3e0",
  tunnel_highway_casing: "#d2dedb",
  tunnel_other: "#eff3f1",
  tunnel_minor: "#eff3f1",
  tunnel_link: "#eff3f1",
  tunnel_major: "#edf2f0",
  tunnel_highway: "#edf2f0",

  pier: "#e9eeec",
  buildings: "#e2e9e6",

  // Roads: white, cased in a desaturated cyprus. The casing is what ties the
  // street network to the brand without putting colour into the fill.
  minor_service_casing: "#e5ebe9",
  minor_casing: "#dde6e3",
  link_casing: "#d3dedb",
  major_casing_late: "#d3dedb",
  highway_casing_late: "#c4d4d0",
  other: "#f1f5f3",
  minor_service: "#fcfdfd",
  minor_a: "#fcfdfd",
  minor_b: "#ffffff",
  link: "#ffffff",
  major_casing_early: "#d3dedb",
  major: "#ffffff",
  highway_casing_early: "#c4d4d0",
  highway: "#ffffff",
  railway: "#b3c2bf",

  boundaries: "#9fb5b1",

  bridges_other_casing: "#e5ebe9",
  bridges_minor_casing: "#dde6e3",
  bridges_link_casing: "#d3dedb",
  bridges_major_casing: "#d3dedb",
  bridges_highway_casing: "#c4d4d0",
  bridges_other: "#f1f5f3",
  bridges_minor: "#ffffff",
  bridges_link: "#ffffff",
  bridges_major: "#ffffff",
  bridges_highway: "#ffffff",

  // Labels in cyprus, stepped down by importance. A city name is the brand
  // colour outright; everything below it is the same hue losing contrast.
  roads_label_minor: "#8aa29e",
  roads_label_minor_halo: "#ffffff",
  roads_label_major: "#6e8c87",
  roads_label_major_halo: "#ffffff",
  ocean_label: "#7fa8ae",
  subplace_label: "#86a09b",
  subplace_label_halo: "#ffffff",
  city_label: CYPRUS,
  city_label_halo: "#ffffff",
  state_label: "#8fa8a3",
  state_label_halo: "#ffffff",
  country_label: "#39706a",
  address_label: "#9bb0ac",
  address_label_halo: "#ffffff",

  // POI icons on the brand's greens and teals, plus one muted burning-orange
  // for the categories upstream colours red -- kept dull so it never reads as
  // a 2023/2024 field polygon.
  pois: {
    blue: "#3f7f8c",
    green: MOUNTAIN_MEADOW,
    lapis: "#44707f",
    pink: "#8a7f6b",
    red: "#b07a56",
    slategray: "#6f7f7c",
    tangerine: "#a87d4a",
    turquoise: "#2f8f88",
  },

  // Land cover at world and regional zooms. Farmland leans on the brand's
  // yellow-green; forest on meadow green; everything else recedes.
  landcover: {
    grassland: "#e9f0dd",
    barren: "#f0efe3",
    urban_area: "#eceeec",
    farmland: "#e8f0d6",
    glacier: "#f6fafb",
    scrub: "#ebefdc",
    forest: "#dcebdb",
  },
};

const style = {
  version: 8,
  name: "Fields of The World",
  sources: {
    protomaps: {
      type: "vector",
      url: `${TILES}/basemaps/protomaps.json`,
      attribution: ATTRIBUTION,
    },
  },
  layers: layers("protomaps", FTW_FLAVOR, { lang: "en" }),
  glyphs: `${TILES}/basemaps/fonts/{fontstack}/{range}.pbf`,
  sprite: `${TILES}/basemaps/sprites/v4/light`,
};

// Sanity check: every URL in the document must point at the keyless tiles
// service. A stray absolute URL here would be a key-requiring basemap
// sneaking back in, which is the bug this whole change exists to fix.
const foreign = [];
JSON.stringify(style, (key, value) => {
  for (const candidate of [key, value]) {
    if (typeof candidate === "string" && /^[a-z][a-z0-9+.-]*:\/\//i.test(candidate)) {
      if (!candidate.startsWith(`${TILES}/`)) foreign.push(candidate);
    }
  }
  return value;
});
if (foreign.length > 0) {
  console.error(`refusing to write: non-Portolan URL(s) in the style: ${foreign.join(", ")}`);
  process.exit(1);
}

const outPath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "public",
  "ftw-basemap.json",
);
await mkdir(path.dirname(outPath), { recursive: true });
await writeFile(outPath, `${JSON.stringify(style, null, 2)}\n`);
console.log(`wrote ${outPath} (${style.layers.length} layers)`);
