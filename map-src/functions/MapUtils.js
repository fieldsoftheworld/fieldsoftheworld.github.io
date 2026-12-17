const IGNORE_PROPS = ['geometry', 'bbox.xmin', 'bbox.xmax', 'bbox.ymin', 'bbox.ymax', 'layer'];

export function getSelectedFieldBoundary(event, features, selectYear, overlay) {
  let content = '';
  for (const feature of features) {
    const properties = feature.getProperties();

    content += `<h3>${properties.title || properties.id || 'unknown identifier'}</h3>`;
    content += `<ul>`;
    for (const key in properties) {
      if (typeof key !== 'undefined' && !IGNORE_PROPS.includes(key)) {
        const displayKey = key === 'determination_datetime' ? 'determination datetime' : key;
        content += `<li><strong>${displayKey}:</strong> `
        if (Array.isArray(properties[key])) {
          content += properties[key].join(', ');
        }
        else if (typeof properties[key] === 'number') {
          content += properties[key].toLocaleString();
        }
        else {
          content += properties[key];
        }
        content += `</li>`;
      }
    }

    content += '</ul>';
    // Optional chaining because a feature without this property must not
    // take the whole click handler down with it.
    const selectedYear = getYearFromTimestamp(
      properties.determination_datetime?.split('T')[0]
    );
    if (selectedYear) {
      selectYear(selectedYear);
    }
  }

  content += `<div class="source-link">Source: <a href="https://source.coop/repositories/kerner-lab/fields-of-the-world-${features[0].getProperties().dataset}/description" target="_blank">View Source Data</a></div>`;

  overlay.setPosition(content ? event.coordinate : undefined);
  return content;
}

export function getYearFromTimestamp(timestamp) {
  // Handle different timestamp formats
  if (typeof timestamp === 'string') {
    // Try parsing as ISO string
    const date = new Date(timestamp);
    if (!isNaN(date.getTime())) {
      return date.getFullYear();
    }
  }
  
  return null;
}

// Only the field polygons are clickable. Without this filter the search
// runs over every layer top-down, and since the basemap labels are drawn
// ABOVE the fields, a click on any glyph -- a city name, a POI, a road
// shield -- would return that basemap feature first and the popup would
// never see the field underneath it.
function fieldsOnly(fieldsLayer) {
  return { layerFilter: (layer) => layer === fieldsLayer };
}

export function handleMapClick(event, map, fieldsLayer, selectYear, overlay, popup) {
  const features = map.getFeaturesAtPixel(event.pixel, fieldsOnly(fieldsLayer));
  if (features.length > 0) {
    popup.innerHTML = getSelectedFieldBoundary(event, features, selectYear, overlay);
  }
}

export function handleMapPointerMove(event, map, fieldsLayer) {
  const hit = map.hasFeatureAtPixel(event.pixel, fieldsOnly(fieldsLayer));
  map.getTargetElement().style.cursor = hit ? 'pointer' : '';
}

export function handleMapMoveEnd(overlay) {
  overlay.setPosition(undefined);
} 