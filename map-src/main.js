import { Map, View } from "ol";
import { useGeographic } from 'ol/proj';
import { createBaseMapAttribution } from './components/BasemapAttribution.js';
import { createCustomLayerSwitcher } from './components/LayerSwitcher.js';
import { createMapAttribution } from './components/MapAttribution.js';
import { createLegend } from './components/MapLegend.js';
import { createMapPopup } from './components/MapPopup.js';
import { handleMapClick, handleMapMoveEnd, handleMapPointerMove } from './functions/MapUtils.js';
import { createYearSelector } from './functions/YearSelection.js';
import { applyHashToMap, startHashSync } from './functions/MapHash.js';
import { createFieldsOfTheWorldLayer } from './layers/FieldsOfTheWorldLayer.js';
import { createSentinelLayersGroup } from './layers/SentinelLayersGroup.js';
import { createBasemapLayers } from './layers/Baselayer.js';
import "./style.css";

useGeographic();

const basemap = createBasemapLayers();

const map = new Map({
  target: 'map',
  layers: [basemap.ground],
  view: new View({
    projection: 'EPSG:3857',
    center: [0, 20],
    zoom: 1
  }),
});
// Add layers to map. The order of these calls is the stacking order, and it
// is load-bearing: the imagery roads go over the Sentinel-2 rasters, the
// field polygons over those, and the place labels over everything, so that a
// data patch never swallows a city name. See layers/Baselayer.js.
const s2Layers = createSentinelLayersGroup(map);
map.addLayer(basemap.imageryRoads);
const fields = createFieldsOfTheWorldLayer(map);
map.addLayer(basemap.groundLabels);
map.addLayer(basemap.imageryLabels);

// Add legend to map
createLegend(map);

// Create popup and overlay
const { popup, overlay } = createMapPopup(map);

// Create attribution elements
const attribution = createMapAttribution(map);
createBaseMapAttribution(map);

// The one way to change the selected Sentinel-2 year, shared by the layer
// switcher and by clicking a field. See functions/YearSelection.js.
let selectedYear = null;

const chooseYear = createYearSelector({
  s2Layers,
  setImageryMode: basemap.setImageryMode,
  attribution,
});

// Wraps the selector so the URL learns about every year change, whichever
// path made it: the layer switcher, or clicking a field polygon.
const selectYear = (year) => {
  chooseYear(year);
  selectedYear = year === null || year === undefined ? null : String(year);
  writeHash();
};

// Add event listeners to the map
map.on('click', event => handleMapClick(event, map, fields, selectYear, overlay, popup));
map.on('pointermove', event => handleMapPointerMove(event, map, fields));
map.on('moveend', () => handleMapMoveEnd(overlay));

// Add custom layer switcher to map. Must come before the hash is applied,
// because selecting a year ticks one of the switcher's checkboxes.
createCustomLayerSwitcher(s2Layers, map, selectYear);

// Put the view and the chosen year in the URL, so any view can be shared or
// bookmarked, and restore them when a link carrying them is opened.
//
// Read before write, and not the other way round: starting the sync writes
// the current view to the hash immediately, which would overwrite the very
// link the reader is about to parse.
const hashYear = applyHashToMap(map);
const writeHash = startHashSync(map, () => selectedYear);
if (hashYear) selectYear(hashYear);
