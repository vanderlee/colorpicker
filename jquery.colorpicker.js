/*!
 * ColorPicker jQuery UI wrapper
 * Copyright (c) Martijn W. van der Lee. Licensed under the MIT.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./colorpicker.js'));
  } else {
    root.installColorPicker = factory(root.ColorPicker);
    if (root.jQuery?.widget) root.installColorPicker(root.jQuery);
  }
}(globalThis, function (ColorPicker) {
  'use strict';

  return function installColorPicker($) {
    if (!$?.widget) throw new TypeError('Load jQuery UI Widget Factory before installing ColorPicker');
    if ($.vanderlee?.colorpicker?.ColorPicker === ColorPicker) return $.vanderlee.colorpicker;

    $.colorpicker = ColorPicker;
    const widget = $.widget('vanderlee.colorpicker', {
      options: ColorPicker.prototype.options,
      widgetEventPrefix: 'colorpicker',

      _create: function () {
        const widget = this;
        new ColorPicker(this.element[0], this.options, {
          ...ColorPicker._createJQueryPickerAdapter($, this.element[0], '.ui-colorpicker-buttonset'),
          attach(picker) {
            widget.picker = picker;
            widget.options = picker.options;
          },
          trigger(name, detail) {
            return widget._trigger(name, null, {...detail, colorPicker: widget});
          }
        });
      },

      _setOption: function (name, value) { this.picker.option(name, value); },
      _destroy: function () { this.picker.destroy(); },
      open: function () { this.picker.open(); },
      close: function (cancel) { this.picker.close(cancel); },
      setColor: function (color) { this.picker.setColor(color); },
      getColor: function (format) { return this.picker.getColor(format); },
      enable: function () { this.picker.enable(); },
      disable: function () { this.picker.disable(); }
    });
    Object.defineProperty(widget.prototype, 'color', {
      get() { return this.picker?.color; }
    });
    widget.ColorPicker = ColorPicker;
    return widget;
  };
}));
