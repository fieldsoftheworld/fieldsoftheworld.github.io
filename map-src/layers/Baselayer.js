import VectorTileLayer from 'ol/layer/VectorTile.js';
import { applyStyle, applyBackground } from 'ol-mapbox-style';

// Keyless vector basemap from the Portolan tiles service, replacing the CARTO
// raster basemap that now demands an API key. `portolan-positron` is a port of
// the CARTO/Stamen Positron cartography, so this is close to what the map used
// to look like.
const STYLE_URL = 'https://tiles.portolan-sdi.org/basemaps/styles/portolan-positron.json';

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
