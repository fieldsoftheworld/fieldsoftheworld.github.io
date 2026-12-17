import VectorTileLayer from 'ol/layer/VectorTile.js';
import { applyStyle, applyBackground } from 'ol-mapbox-style';

// Keyless vector basemap from the Portolan tiles service, replacing the CARTO
// raster basemap that now demands an API key.
//
// `portolan-positron` is the style we actually want here -- a port of the
// CARTO/Stamen Positron cartography, close to how this map used to look --
// but it is not published yet, and a 404 from the tiles service carries no
// CORS header, so fetching it fails the whole basemap and the map renders
// blank. `protomaps-light` is published today. Switch back once
// /basemaps/styles/portolan-positron.json returns 200.
const STYLE_URL = 'https://tiles.portolan-sdi.org/basemaps/styles/protomaps-light.json';

export function createBaselayer() {
    const layer = new VectorTileLayer({
        declutter: true,
        displayInLayerSwitcher: false,
        title: 'Light Base',
    });
    applyStyle(layer, STYLE_URL);
    applyBackground(layer, STYLE_URL);
    return layer;
}
