export function createCustomLayerSwitcher(s2Layers, map, selectYear) {
  const container = document.createElement('div');
  container.className = 'custom-layer-switcher';

  // Create Sentinel 2 radio group
  const s2Group = document.createElement('div');
  s2Group.className = 'layer-group';
  s2Group.innerHTML = `
    <div class="group-title">Sentinel 2</div>
    <div class="layer-options">
      ${s2Layers.map((layer, index) => {
        const year = layer.get('title'); // Extract year from title
        return `
          <label>
            <input type="checkbox" name="s2" value="${layer.get('title')}" data-year="${year}">
            <span>${layer.get('title')}</span>
          </label>
        `;
      }).join('')}
    </div>
  `;
  container.appendChild(s2Group);

  // Every one of these does the same thing: hand the chosen year, or null,
  // to the shared selector, which owns the rasters, the basemap palette,
  // the attribution and the state of these very checkboxes. Clicking a
  // field polygon enters by the same door.
  container.querySelectorAll('input[name="s2"]').forEach(checkbox => {
    checkbox.addEventListener('change', (e) => {
      selectYear(e.target.checked ? e.target.value : null);
    });
  });
  map.getTargetElement().appendChild(container);
}
