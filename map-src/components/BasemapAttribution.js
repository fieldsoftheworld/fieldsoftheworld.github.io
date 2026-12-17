export function createBaseMapAttribution(map) {
  const attribution = document.createElement('div');
  attribution.className = 'basemap-attribution';
  attribution.innerHTML = '© <a href="https://openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors, <a href="https://protomaps.com" target="_blank">Protomaps</a> · tiles by <a href="https://tiles.portolan-sdi.org" target="_blank">Portolan</a>';
  map.getTargetElement().appendChild(attribution);
}
