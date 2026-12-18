// Keeps the URL fragment in step with what the map is showing, so any view
// is a link someone can paste into Slack or a bug report.
//
//   #map=13.5/48.8566/2.3522&year=2020
//
// The `map=zoom/lat/lon` shape is the one MapLibre, Mapbox and openstreetmap.org
// all use, so the numbers are familiar and can be moved between tools by hand.
// `year` is carried too because a Sentinel-2 year is as much a part of "what I
// am looking at" as the location is.
//
// Written with replaceState rather than by assigning to location.hash, so that
// panning around does not fill the back button with hundreds of entries.

const PRECISION = 5; // ~1 m, well past what this map needs
const MAP_PARAM = /^-?\d+(\.\d+)?\/-?\d+(\.\d+)?\/-?\d+(\.\d+)?$/;

function parseHash(hash) {
    const params = new URLSearchParams(hash.replace(/^#/, ''));

    const view = params.get('map');
    let center = null;
    let zoom = null;
    if (view && MAP_PARAM.test(view)) {
        const [z, lat, lon] = view.split('/').map(Number);
        // Guard the ranges: a hand-edited or truncated link should leave the
        // map at its default rather than throw it somewhere impossible.
        if (z >= 0 && z <= 28 && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
            center = [lon, lat];
            zoom = z;
        }
    }

    const year = params.get('year');
    return { center, zoom, year: /^\d{4}$/.test(year ?? '') ? year : null };
}

// Applies the hash to the map. Returns the year it found, if any, so the
// caller can route it through the usual year selection rather than this
// module reaching into the layers itself.
export function applyHashToMap(map) {
    const { center, zoom, year } = parseHash(window.location.hash);
    if (center !== null) {
        const view = map.getView();
        view.setCenter(center);
        view.setZoom(zoom);
    }
    return year;
}

// Starts writing the map's state back to the URL. `getYear` is a function so
// that the year is read at write time rather than captured once.
export function startHashSync(map, getYear) {
    function write() {
        const view = map.getView();
        const center = view.getCenter();
        const zoom = view.getZoom();
        if (!center || zoom === undefined) return;

        const [lon, lat] = center;
        const params = new URLSearchParams();
        params.set(
            'map',
            [
                zoom.toFixed(2),
                lat.toFixed(PRECISION),
                lon.toFixed(PRECISION),
            ].join('/'),
        );
        const year = getYear();
        if (year) params.set('year', year);

        // decodeURIComponent so the slashes in `map` stay readable rather
        // than being percent-escaped into noise.
        const hash = `#${decodeURIComponent(params.toString())}`;
        if (hash !== window.location.hash) {
            window.history.replaceState(null, '', hash);
        }
    }

    map.on('moveend', write);
    write();
    return write;
}
