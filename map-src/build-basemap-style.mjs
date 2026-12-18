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
// job is to carry FTW's own data, and the FTW overlays own an enormous slice
// of the colour wheel. Between the STAC styles published with Global FTW 2e
// and the Taylor Geospatial viewer, the ramps in use are YlGnBu, YlGn,
// viridis and RdYlGn; together they occupy cream-yellow, the entire
// yellow-green through dark-green run, teal, mid-blue, navy, viridis purple
// and RdYlGn red. This map's own field polygons add an RdYlBu year ramp on
// top of that.
//
// So the basemap is deliberately NOT green, even though green is the obvious
// brand move. Three collisions forced it:
//
//   1. Yellow-green farmland and sage woodland land inside the lowest bins of
//      the coverage and count ramps (#ffffd9, #edf8b1, #d9f0a3). Most A5 cells
//      globally sit in those bins, so "a little farmland" stopped being
//      distinguishable from "no data over farmland" -- the exact distinction a
//      coverage map exists to make.
//   2. Powder-blue water sat in the #7fcdbb--#41b6c4 band. With
//      `fill-antialias: false` on a contiguous cell mosaic, coastlines
//      disappeared into the sea.
//   3. Above z9 both products draw field polygons as flat #33a02c at 0.25
//      opacity. A faint green wash over a green basemap is close to invisible,
//      and that is the layer users are actually here to read.
//
// The answer is to keep the structure -- pale, high-value, low-contrast -- and
// rotate the land out of green into warm neutral. Everything below sits under
// roughly 6% saturation, so farmland and woodland separate by value rather
// than hue. That is still on-brand: it reads as the desaturated Shadow
// (#86775b) family, and warm ecru/taupe is the one earth tone none of the
// ramps touch. Deep teal survives as label ink, where its value contrast does
// the work and no fill competes with it.

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { layers } from "@protomaps/basemaps";

const TILES = "https://tiles.portolan-sdi.org";
const ATTRIBUTION = "© OpenStreetMap contributors, Protomaps";

// FTW brand tokens, from static/css/styles.css :root.
const CYPRUS = "#004747";
const MOUNTAIN_MEADOW = "#22a070";

// Tints of Shadow. Land is a near-white warm ecru, so the page and the map
// read as one surface; everything else is placed relative to it.
const FTW_FLAVOR = {
  background: "#f6f5f0",
  earth: "#f8f7f2",

  // Vegetation as warm neutral, at the strength of a watermark, separated
  // from open land by value rather than hue. Farmland is still the most
  // present of them -- it is what this map is about -- but it no longer
  // argues with the low bins of the coverage and count ramps.
  park_a: "#ebe8dc",
  park_b: "#dcd7c6",
  wood_a: "#e8e5d9",
  wood_b: "#d8d3c2",
  scrub_a: "#edeae0",
  scrub_b: "#ded9c8",

  hospital: "#eeece6",
  industrial: "#edebe5",
  school: "#eeece4",
  pedestrian: "#ecebe3",
  glacier: "#f7f8f9",
  sand: "#f2efe2",
  beach: "#f2eedd",
  aerodrome: "#ebe9e3",
  runway: "#fbfaf7",
  zoo: "#e9e7dd",
  military: "#edebe4",

  // Barely blue. Full-chroma Powder Blue sits in the #7fcdbb--#41b6c4 band
  // the coverage ramp uses for its 10-50% classes, which is how coastlines
  // vanished; this is pulled most of the way to neutral so the sea still
  // reads as sea while staying out of that corridor.
  water: "#dde5e7",

  tunnel_other_casing: "#e8e4d8",
  tunnel_minor_casing: "#e8e4d8",
  tunnel_link_casing: "#e2ded0",
  tunnel_major_casing: "#dcd7c7",
  tunnel_highway_casing: "#d4cfbd",
  tunnel_other: "#f2f1ea",
  tunnel_minor: "#f2f1ea",
  tunnel_link: "#f2f1ea",
  tunnel_major: "#f0efe8",
  tunnel_highway: "#f0efe8",

  pier: "#ebe9e1",
  buildings: "#e6e2d6",

  // Roads: white, cased in a desaturated Shadow. The casing is what gives the
  // street network its warmth without putting colour into the fill.
  minor_service_casing: "#e8e4d8",
  minor_casing: "#e1dccd",
  link_casing: "#d7d2c0",
  major_casing_late: "#d7d2c0",
  highway_casing_late: "#c8c2ab",
  other: "#f3f2eb",
  minor_service: "#fdfdfb",
  minor_a: "#fdfdfb",
  minor_b: "#ffffff",
  link: "#ffffff",
  major_casing_early: "#d7d2c0",
  major: "#ffffff",
  highway_casing_early: "#c8c2ab",
  highway: "#ffffff",
  railway: "#bdb7a4",

  boundaries: "#b3ab95",

  bridges_other_casing: "#e8e4d8",
  bridges_minor_casing: "#e1dccd",
  bridges_link_casing: "#d7d2c0",
  bridges_major_casing: "#d7d2c0",
  bridges_highway_casing: "#c8c2ab",
  bridges_other: "#f3f2eb",
  bridges_minor: "#ffffff",
  bridges_link: "#ffffff",
  bridges_major: "#ffffff",
  bridges_highway: "#ffffff",

  // Labels in cyprus, ranked darkest-first: country, city, state,
  // neighbourhood, address. Teal is kept here precisely because nothing else
  // on the map is chromatic any more, so it carries the brand on its own, and
  // because its value contrast survives the pale ramp bins. Halos are the
  // near-white of the land rather than pure white, so they read as a gap in
  // the ground instead of a bright outline.
  roads_label_minor: "#9a948a",
  roads_label_minor_halo: "#faf9f6",
  roads_label_major: "#7d786d",
  roads_label_major_halo: "#faf9f6",
  ocean_label: "#8fa3a8",
  subplace_label: "#8d9794",
  subplace_label_halo: "#faf9f6",
  city_label: CYPRUS,
  city_label_halo: "#faf9f6",
  state_label: "#7f8c89",
  state_label_halo: "#faf9f6",
  country_label: "#00312f",
  address_label: "#9aa3a0",
  address_label_halo: "#faf9f6",

  // POI icons are small and few, so they can hold chroma the fills cannot.
  // Meadow green stays here for that reason. The red-ish categories use a
  // muted clay, kept dull so an icon never reads as a 2023/2024 field.
  pois: {
    blue: "#3f7f8c",
    green: MOUNTAIN_MEADOW,
    lapis: "#44707f",
    pink: "#8a7f6b",
    red: "#b07a56",
    slategray: "#7b7668",
    tangerine: "#a87d4a",
    turquoise: "#2f8f88",
  },

  // Land cover at world and regional zooms, where the A5 cell mosaic is
  // contiguous and covers most of the map at 0.8 opacity. These are the
  // fills that were colliding with the ramps' low bins, so they are the most
  // thoroughly neutralised: farmland stays the most present by value, forest
  // sits a step darker, and nothing here carries a hue the data uses.
  landcover: {
    grassland: "#efece0",
    barren: "#f2f0e6",
    urban_area: "#edebe4",
    farmland: "#efece0",
    glacier: "#f8f9fa",
    scrub: "#ebe8dc",
    forest: "#e4e1d5",
  },
};

// Upstream sets country, region, neighbourhood and ocean labels in all caps.
// Mixed case is easier to read at a glance and far kinder to long names and
// non-Latin scripts, so the caps come off and weight, size and colour carry
// the hierarchy instead -- the same treatment the Portolan styles get.
function withMixedCaseLabels(generated) {
  return generated.map((layer) => {
    if (layer.layout?.["text-transform"] !== "uppercase") return layer;
    const { "text-transform": _dropped, ...layout } = layer.layout;
    if (layer.id === "places_region") layout["text-font"] = ["Noto Sans Medium"];
    return { ...layer, layout };
  });
}

// The imagery flavor. When a Sentinel-2 year is switched on, the raster
// covers the basemap's fills entirely, so what is wanted above it is the
// road network and the labels and nothing else -- drawn to survive a dark,
// noisy, arbitrary background rather than to sit on pale ground. Roads go
// white over dark casings, labels white over a dark halo, and boundaries
// take the brand's yellow-green, which is the one accent no satellite
// imagery produces naturally.
const HALO = "rgba(0, 0, 0, 0.72)";
const CLEAR = "rgba(0, 0, 0, 0)";

const FTW_IMAGERY_FLAVOR = {
  ...FTW_FLAVOR,

  // Every area the imagery should show through. These are dropped from the
  // generated list anyway; they are set so that a layer which slips through
  // the filter fails invisibly rather than painting a pale slab over the
  // imagery.
  background: CLEAR,
  park_a: CLEAR,
  park_b: CLEAR,
  hospital: CLEAR,
  industrial: CLEAR,
  school: CLEAR,
  wood_a: CLEAR,
  wood_b: CLEAR,
  pedestrian: CLEAR,
  scrub_a: CLEAR,
  scrub_b: CLEAR,
  glacier: CLEAR,
  sand: CLEAR,
  beach: CLEAR,
  aerodrome: CLEAR,
  zoo: CLEAR,
  military: CLEAR,
  buildings: CLEAR,

  // Not area tokens, whatever they look like: `earth` is the text halo of
  // `places_country` and `pois`, `pier` colours a line, and `water` colours
  // the river and stream lines as well as the dropped water fill. Setting
  // any of them transparent silently deletes a mark. (The Portolan hybrid
  // shipped all three wrong before review caught it.)
  earth: HALO,
  pier: "rgba(255, 255, 255, 0.5)",
  water: "rgba(146, 198, 224, 0.8)",

  // Roads: hierarchy by warmth as well as brightness, so a city does not
  // become an undifferentiated white web. Only motorways take the warm
  // khaki, the tone Google's hybrid uses.
  minor_service_casing: "rgba(0, 0, 0, 0.34)",
  minor_casing: "rgba(0, 0, 0, 0.4)",
  link_casing: "rgba(0, 0, 0, 0.5)",
  major_casing_late: "rgba(0, 0, 0, 0.52)",
  highway_casing_late: "rgba(0, 0, 0, 0.6)",
  other: "rgba(255, 255, 255, 0.3)",
  minor_service: "rgba(255, 255, 255, 0.34)",
  minor_a: "rgba(255, 255, 255, 0.4)",
  minor_b: "rgba(255, 255, 255, 0.55)",
  link: "rgba(240, 230, 205, 0.8)",
  major_casing_early: "rgba(0, 0, 0, 0.52)",
  major: "rgba(246, 240, 225, 0.88)",
  highway_casing_early: "rgba(0, 0, 0, 0.6)",
  highway: "rgba(228, 209, 161, 0.95)",
  railway: "rgba(255, 255, 255, 0.42)",

  bridges_other_casing: "rgba(0, 0, 0, 0.34)",
  bridges_minor_casing: "rgba(0, 0, 0, 0.4)",
  bridges_link_casing: "rgba(0, 0, 0, 0.5)",
  bridges_major_casing: "rgba(0, 0, 0, 0.52)",
  bridges_highway_casing: "rgba(0, 0, 0, 0.6)",
  bridges_other: "rgba(255, 255, 255, 0.34)",
  bridges_minor: "rgba(255, 255, 255, 0.55)",
  bridges_link: "rgba(240, 230, 205, 0.8)",
  bridges_major: "rgba(246, 240, 225, 0.88)",
  bridges_highway: "rgba(228, 209, 161, 0.95)",

  // Yellow-green: no imagery produces this hue, so borders stay readable
  // over farmland, desert and forest alike, and it is a brand colour.
  boundaries: "rgba(192, 216, 91, 0.85)",

  roads_label_minor: "rgba(255, 255, 255, 0.85)",
  roads_label_minor_halo: HALO,
  roads_label_major: "#ffffff",
  roads_label_major_halo: HALO,
  ocean_label: "rgba(225, 240, 245, 0.9)",
  subplace_label: "rgba(255, 255, 255, 0.85)",
  subplace_label_halo: HALO,
  city_label: "#ffffff",
  city_label_halo: HALO,
  state_label: "rgba(255, 255, 255, 0.8)",
  state_label_halo: HALO,
  country_label: "#ffffff",
  address_label: "rgba(255, 255, 255, 0.75)",
  address_label_halo: HALO,

  pois: {
    blue: "#a8dcf5",
    green: "#b6e8a2",
    lapis: "#b4c6f7",
    pink: "#f9bcde",
    red: "#ffb3a0",
    slategray: "#d6dbe6",
    tangerine: "#ffd194",
    turquoise: "#a5f0ec",
  },
};

// Shield text is painted with `roads_label_major`, which over imagery has to
// be white -- but the shield sprite is a white pill, so white text renders
// every shield blank. Shields are the one mark drawn on an opaque background
// of their own, so they get ink.
function withShieldTextColor(generated, color) {
  return generated.map((layer) =>
    layer.id === "roads_shields"
      ? { ...layer, paint: { ...layer.paint, "text-color": color } }
      : layer,
  );
}

// Water labels take their halo from `water`, which has to stay a visible
// blue for the river lines, leaving pale text on a pale halo over imagery.
function withWaterLabelHalo(generated, color) {
  return generated.map((layer) =>
    layer.type === "symbol" && layer.id.startsWith("water_")
      ? { ...layer, paint: { ...layer.paint, "text-halo-color": color } }
      : layer,
  );
}

function buildStyle(name, styleLayers) {
  return {
    version: 8,
    name,
    sources: {
      protomaps: {
        type: "vector",
        url: `${TILES}/basemaps/protomaps.json`,
        attribution: ATTRIBUTION,
      },
    },
    layers: styleLayers,
    glyphs: `${TILES}/basemaps/fonts/{fontstack}/{range}.pbf`,
    sprite: `${TILES}/basemaps/sprites/v4/light`,
  };
}

const ground = withSafeTextFields(
  withLegiblePoiFallback(
    withMixedCaseLabels(layers("protomaps", FTW_FLAVOR, { lang: "en" })),
    FTW_FLAVOR.city_label,
  ),
);
const imagery = withSafeTextFields(
  withLegiblePoiFallback(
  withWaterLabelHalo(
    withShieldTextColor(
        withMixedCaseLabels(layers("protomaps", FTW_IMAGERY_FLAVOR, { lang: "en" })),
      "#1f2d36",
    ),
      HALO,
    ),
    "#ffffff",
  ),
);

// Upstream spends `earth` on the `pois` layer twice: as the text-halo-color
// AND as the fallback text-color for any POI whose `kind` is outside the
// enumerated buckets. Both ends of that resolve to the same value, so those
// POIs render as text on a halo of its own colour -- invisible. Upstream's
// own light flavor has the same collision. Give the fallback the city label
// colour instead, which is legible against either halo.
function withLegiblePoiFallback(generated, color) {
  return generated.map((layer) => {
    if (layer.id !== "pois" || !Array.isArray(layer.paint?.["text-color"])) {
      return layer;
    }
    const expression = [...layer.paint["text-color"]];
    expression[expression.length - 1] = color;
    return { ...layer, paint: { ...layer.paint, "text-color": expression } };
  });
}

// Label text has to be a plain string by the time it reaches OpenLayers,
// and upstream's text-fields are not.
//
// Two separate problems, both of which blank the map rather than just the
// label: OpenLayers renders text by calling `.split("\n")` on it, and a
// throw inside the render loop stops every layer, not one.
//
//   1. `shield_text` and `addr_housenumber` are numbers for most features.
//      Vector tile properties are typed; MapLibre coerces internally and
//      never sees this, which is why upstream ships a bare `get`.
//   2. Every name label is a deeply nested `case` that picks between
//      `format` expressions for bilingual and multi-script rendering --
//      and one branch returns a bare `["get", "name:en"]`. Evaluated
//      through ol-mapbox-style the `format` arms produce a Formatted
//      object, which OpenLayers cannot split.
//
// The second is the one that took the live map out at zoom 13. It is not
// ours and not new: these layers come straight from the generator, so every
// protomaps style rendered through ol-mapbox-style has it.
//
// The map asks for English (`lang: "en"`) and the glyph service serves Noto
// Sans only, so the multi-script machinery buys nothing here. Swapping it
// for the name it would have chosen anyway costs the bilingual second line
// and nothing else.
function withSafeTextFields(generated) {
  const NAME = ["coalesce", ["get", "name:en"], ["get", "name"], ""];
  return generated.map((layer) => {
    const field = layer.layout?.["text-field"];
    if (layer.type !== "symbol" || field === undefined) return layer;
    // A layer labelling something other than a place name -- a shield, a
    // house number -- keeps its own property and only gains the coercion.
    const text =
      Array.isArray(field) && field[0] === "get"
        ? ["to-string", field]
        : ["to-string", NAME];
    return { ...layer, layout: { ...layer.layout, "text-field": text } };
  });
}

// `roads_oneway` is a symbol layer, so it would otherwise be split into the
// labels document and drawn above the field polygons along with the place
// names. Oneway arrows belong with the roads they annotate.
const isLabel = (layer) => layer.type === "symbol" && layer.id !== "roads_oneway";
const isLine = (layer) => layer.type === "line" || layer.id === "roads_oneway";

// Four documents rather than one, because the map needs the basemap's pieces
// at different heights in its layer stack.
//
// Labels are split off so they can be drawn ABOVE the field polygons: a
// country or city name disappearing under a data patch is the one thing a
// basemap label must not do, and OpenLayers stacks whole layers, so the only
// way to get labels over the data is to make them a layer of their own.
//
// The imagery pair exists because a Sentinel-2 year hides the ground styling
// completely; what belongs over the raster is roads and labels built for a
// dark background, which is a different palette, not a different opacity.
const DOCUMENTS = [
  ["ftw-basemap.json", buildStyle("Fields of The World", ground.filter((l) => !isLabel(l)))],
  ["ftw-labels.json", buildStyle("Fields of The World labels", ground.filter(isLabel))],
  ["ftw-imagery.json", buildStyle("Fields of The World over imagery", imagery.filter(isLine))],
  [
    "ftw-imagery-labels.json",
    buildStyle("Fields of The World labels over imagery", imagery.filter(isLabel)),
  ],
];

// Sanity check: every URL in these documents must point at the keyless tiles
// service. A stray absolute URL here would be a key-requiring basemap
// sneaking back in, which is the bug this whole change exists to fix.
const foreign = [];
JSON.stringify(DOCUMENTS, (key, value) => {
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

const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "public");
await mkdir(outDir, { recursive: true });
for (const [filename, document] of DOCUMENTS) {
  if (document.layers.length === 0) {
    console.error(`refusing to write: ${filename} has no layers`);
    process.exit(1);
  }
  const outPath = path.join(outDir, filename);
  await writeFile(outPath, `${JSON.stringify(document, null, 2)}\n`);
  console.log(`wrote ${outPath} (${document.layers.length} layers)`);
}
