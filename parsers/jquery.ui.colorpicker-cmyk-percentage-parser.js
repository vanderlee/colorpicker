(function (ColorPicker) {
  ColorPicker.parsers['CMYK%'] = function (color) {
    var m = /^cmyk\(\s*(\d+(?:\.\d+)?)\%\s*,\s*(\d+(?:\.\d+)?)\%\s*,\s*(\d+(?:\.\d+)?)\%\s*,\s*(\d+(?:\.\d+)?)\%\s*\)$/.exec(color);
    if (m) {
      return (new ColorPicker.Color()).setCMYK(
        m[1] / 100,
        m[2] / 100,
        m[3] / 100,
        m[4] / 100
      );
    }
  };
}(typeof module === 'object' && module.exports ? require('../colorpicker.js') : globalThis.ColorPicker));
