(function (ColorPicker) {
  const storageKey = 'colorpicker-memory';

  function readColors() {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const colors = JSON.parse(saved);
        if (Array.isArray(colors)) return colors.filter(color => typeof color === 'string');
      }
    } catch (error) {
      // Storage may be disabled or old data may be invalid.
    }
    const cookie = document.cookie.match(/\bcolorpicker-memory=([^;]+)/);
    return cookie ? cookie[1].split(',').map(unescape) : [];
  }

  ColorPicker.parts.memory = function (picker) {
    this.init = function () {
      const slot = picker.panel.querySelector('.ui-colorpicker-memory-container');
      if (!slot) return;
      const container = document.createElement('div');
      container.className = 'ui-colorpicker-memory ui-colorpicker-border ui-colorpicker-swatches';
      Object.assign(container.style, {width: '84px', height: '84px', cursor: 'crosshair'});
      slot.append(container);

      function saveColors() {
        const colors = Array.from(container.children, swatch => swatch.style.backgroundColor);
        try {
          localStorage.setItem(storageKey, JSON.stringify(colors));
        } catch (error) {
          document.cookie = storageKey + '=' + colors.map(escape).join(',') + ';max-age=315360000';
        }
      }

      function addColor(color) {
        const swatch = document.createElement('div');
        swatch.className = 'ui-colorpicker-swatch';
        swatch.style.backgroundColor = color;
        swatch.addEventListener('mousedown', event => {
          event.stopPropagation();
          if (picker.options.disabled) return;
          if (event.button === 0) picker.setColor(color);
          if (event.button === 2) {
            swatch.remove();
            saveColors();
          }
        });
        swatch.addEventListener('contextmenu', event => event.preventDefault());
        container.append(swatch);
      }

      readColors().forEach(addColor);
      container.addEventListener('mousedown', event => {
        if (event.button !== 0 || picker.options.disabled) return;
        addColor(picker.color.toCSS());
        saveColors();
      });
    };
  };
}(typeof module === 'object' && module.exports ? require('../colorpicker.js') : globalThis.ColorPicker));
