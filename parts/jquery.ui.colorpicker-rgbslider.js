(function (ColorPicker) {
  ColorPicker.parts.rgbslider = function (picker) {
    const sliders = {};

    this.init = function () {
      const slot = picker.panel.querySelector('.ui-colorpicker-rgbslider-container');
      if (!slot) return;
      const group = document.createElement('div');
      group.className = 'ui-colorpicker-rgbslider';
      for (const [channel, name] of Object.entries({r: 'Red', g: 'Green', b: 'Blue'})) {
        const input = document.createElement('input');
        input.type = 'range';
        input.min = 0;
        input.max = 255;
        input.className = 'ui-colorpicker-slider';
        input.setAttribute('aria-label', name);
        input.addEventListener('input', () => {
          const color = picker.color.copy().setChannel(channel, input.valueAsNumber / 255);
          picker.changeColor(color, false);
        });
        input.addEventListener('change', () => {
          picker.changeColor(picker.color);
        });
        sliders[channel] = input;
        group.append(input);
      }
      slot.append(group);
      this.repaint();
    };

    this.repaint = function () {
      const color = picker.color;
      for (const [channel, input] of Object.entries(sliders)) {
        input.value = Math.round(color.getChannel(channel) * 255);
        const first = color.copy().setChannel(channel, 0).toCSS();
        const last = color.copy().setChannel(channel, 1).toCSS();
        input.style.backgroundImage = 'linear-gradient(to right, ' + first + ', ' + last + ')';
      }
    };

    this.disable = function (disabled) {
      for (const input of Object.values(sliders)) input.disabled = disabled;
    };
  };
}(typeof module === 'object' && module.exports ? require('../colorpicker.js') : globalThis.ColorPicker));
