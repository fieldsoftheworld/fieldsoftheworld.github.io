// Selecting a Sentinel-2 year is the map's one piece of shared state, and
// there are two ways to reach it: ticking a box in the layer switcher, and
// clicking a field polygon, which jumps to the year that field was collected.
//
// Both paths have to do the same four things -- show the right raster, swap
// the basemap to its imagery palette, update the imagery attribution, and
// leave the checkboxes agreeing with what is on screen. They used to do them
// separately, and the click path did not know about the basemap at all, so
// clicking a field drew imagery with the pale ground basemap still under it.
// One function, called from both.
export function createYearSelector({ s2Layers, setImageryMode, attribution }) {
    return function selectYear(year) {
        // null means "no imagery".
        const wanted = year === null || year === undefined ? null : String(year);

        s2Layers.forEach((layer) => {
            layer.setVisible(layer.get('title') === wanted);
        });

        setImageryMode(wanted !== null);

        if (wanted === null) {
            attribution.style.display = 'none';
        } else {
            attribution.innerHTML = `Sentinel-2 cloudless - <a href="https://s2maps.eu" target="_blank">https://s2maps.eu</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data ${wanted})`;
            attribution.style.display = 'block';
        }

        document
            .querySelectorAll('.layer-options input[name="s2"]')
            .forEach((checkbox) => {
                checkbox.checked = checkbox.getAttribute('data-year') === wanted;
            });
    };
}
