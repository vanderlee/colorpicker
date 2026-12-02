(function (ColorPicker) {
  ColorPicker.parts.swatchesswitcher = function (picker) {
    let select;

    this.init = function () {
      const slot = picker.panel.querySelector('.ui-colorpicker-swatchesswitcher-container');
      if (!slot) return;
      select = document.createElement('select');
      select.style.width = picker.options.swatchesWidth + 2 + 'px';
      select.setAttribute('aria-label', 'Swatch set');
      for (const name of Object.keys(ColorPicker.swatches).sort()) {
        const label = ColorPicker.swatchesNames[name] ||
          name.replace(/[-_]/g, ' ').replace(/\b\p{L}/gu, letter => letter.toUpperCase());
        select.add(new Option(label, name));
      }
      select.value = picker.options.swatches || 'html';
      select.addEventListener('change', () => picker.option('swatches', select.value));
      slot.append(select);
    };

    this.disable = function (disabled) {
      if (select) select.disabled = disabled;
    };
  };
}(typeof module === 'object' && module.exports ? require('../colorpicker.js') : globalThis.ColorPicker));
