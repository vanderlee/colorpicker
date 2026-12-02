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
          attach(picker) {
            widget.picker = picker;
            widget.options = picker.options;
          },
          trigger(name, detail) {
            return widget._trigger(name, null, {...detail, colorPicker: widget});
          },
          select(selector) {
            return $(selector).get();
          },
          listenForHostKey(type, handler, signal) {
            widget.element.on(type, handler);
            signal.addEventListener('abort', () => widget.element.off(type, handler), {once: true});
          },
          position(dialog, options) {
            if (!$.ui?.position) return false;
            $(dialog).position(options);
            return true;
          },
          effect(dialog, show, options, complete) {
            const effect = options.showAnim;
            if (!($.effects?.effect?.[effect] || $.effects?.[effect])) return false;
            $(dialog)[show ? 'show' : 'hide'](effect, options.showOptions, options.duration, complete);
            return true;
          },
          stop(dialog) {
            $(dialog).stop(true, false);
          },
          remove(element) {
            $(element).remove();
          },
          buttons(container) {
            if ($.fn.button) {
              $(container).find('button').addBack('button').button();
            }
            const group = $(container).find('.ui-colorpicker-buttonset');
            if ($.fn.controlgroup && $.fn.checkboxradio) group.controlgroup();
            else if ($.fn.buttonset) group.buttonset();
          },
          refreshButtons(container) {
            if ($.fn.button) $(container).find('button.ui-button').addBack('button.ui-button').button('refresh');
            if ($.fn.checkboxradio) $(container).find('input.ui-checkboxradio').checkboxradio('refresh');
            else if ($.fn.button) $(container).find('input.ui-button').button('refresh');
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
