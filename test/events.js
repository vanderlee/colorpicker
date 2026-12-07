module('events');

test('Map and bar release their active drag listeners', function() {
  var host = $('<input value="#4078c0">').appendTo('#qunit-fixture')[0];
  var picker = new ColorPicker(host, {showOn: '', showAnim: ''});
  var selects = 0;
  var stops = 0;
  host.addEventListener('colorpicker:select', function() { ++selects; });
  host.addEventListener('colorpicker:stop', function() { ++stops; });

  function dragEvent(target, type, part, offset) {
    var bounds = part.querySelector('[class$="-layer-pointer"]').getBoundingClientRect();
    var coordinates = {
      bubbles: true, cancelable: true,
      clientX: bounds.left + 5, clientY: bounds.top + offset
    };
    if (type.indexOf('touch') === 0) {
      var touch = {
        pageX: coordinates.clientX + window.scrollX,
        pageY: coordinates.clientY + window.scrollY
      };
      var event = new Event(type, coordinates);
      Object.defineProperty(event, 'changedTouches', {value: [touch]});
      target.dispatchEvent(event);
    } else {
      target.dispatchEvent(new MouseEvent(type, coordinates));
    }
  }

  picker.open();
  var map = picker.panel.querySelector('.ui-colorpicker-map');
  var bar = picker.panel.querySelector('.ui-colorpicker-bar');
  dragEvent(map, 'mousedown', map, 10);
  dragEvent(document, 'mousemove', map, 20);
  dragEvent(document, 'mouseup', map, 20);
  equal(selects, 2, 'Map selects on press and move');
  equal(stops, 1, 'Mouse release emits one stop');

  dragEvent(bar, 'touchstart', bar, 10);
  dragEvent(document, 'touchcancel', bar, 10);
  equal(selects, 3, 'Bar starts after the map releases');
  equal(stops, 2, 'Touch cancellation emits one stop');
  dragEvent(document, 'mousemove', map, 30);
  equal(selects, 3, 'Document moves after release are ignored');

  dragEvent(map, 'mousedown', map, 10);
  picker.disable();
  dragEvent(document, 'mousemove', map, 40);
  dragEvent(document, 'mouseup', map, 40);
  equal(selects, 4, 'Disabling ends the drag and ignores later moves');
  equal(stops, 2, 'A release after disabling emits no stop');

  picker.enable();
  dragEvent(map, 'mousedown', map, 10);
  equal(selects, 5, 'The same control can start again after enabling');
  picker.close();
  document.dispatchEvent(new MouseEvent('mousemove', {clientY: 40}));
  equal(selects, 5, 'Closing ends the drag');

  picker.open();
  bar = picker.panel.querySelector('.ui-colorpicker-bar');
  dragEvent(bar, 'mousedown', bar, 10);
  equal(selects, 6, 'The recreated panel can start a drag');
  picker.destroy();
  document.dispatchEvent(new MouseEvent('mouseup'));
  equal(stops, 2, 'Destroying ends the drag without emitting a stop');
});

test('Formatting converts only the requested color spaces', function() {
  var host = $('<input value="#4078c080">').appendTo('#qunit-fixture')[0];
  var picker = new ColorPicker(host, {showOn: ''});
  var calls = [];
  ['getRGB', 'getHSV', 'getHSL', 'getLAB', 'getCMYK'].forEach(function(getter) {
    var original = picker.color[getter];
    picker.color[getter] = function() {
      calls.push(getter);
      return original.call(this);
    };
  });

  equal(picker.getColor(['#HEXA4', '#HEXA']), '#4078c080', 'Built-in fallback preserves its output');
  deepEqual(calls, ['getRGB'], 'Hex formatting reads RGB once');
  calls.length = 0;
  equal(picker.getColor('rxgxbxax'), '4078c080', 'Custom templates preserve channel values');
  deepEqual(calls, ['getRGB'], 'A template shares one RGB read across three channels');
  calls.length = 0;
  equal(picker.getColor('ax'), '80', 'Alpha-only formatting preserves alpha');
  deepEqual(calls, [], 'Alpha formatting reads no color spaces');
  picker.destroy();
});

test('Empty input value should not set altField background to black', function() {
  expect(4);

  var $input = $('<input type="text" value=""/>').appendTo('#qunit-fixture');
  var $altfield = $('<div></div>').appendTo('#qunit-fixture');

  equal($altfield.css('backgroundColor'), 'rgba(0, 0, 0, 0)', 'Initial state, no color');

  var jqcp = $input.colorpicker({
    altField: $altfield
  });

  equal($altfield.css('backgroundColor'), 'rgba(0, 0, 0, 0)', 'After creation, no color');

  jqcp.colorpicker('open');

  equal($altfield.css('backgroundColor'), 'rgba(0, 0, 0, 0)', 'After open, no color');

  jqcp.colorpicker('close');

  equal($altfield.css('backgroundColor'), 'rgba(0, 0, 0, 0)', 'After close, no color');
});

test('altContrast should keep altField text readable', function() {
  expect(4);

  var $input = $('<input type="text" value="#000000"/>').appendTo('#qunit-fixture');
  var $altfield = $('<div></div>').appendTo('#qunit-fixture');

  var jqcp = $input.colorpicker({
    altContrast: true,
    altField: $altfield
  });

  equal($altfield.css('color'), 'rgb(255, 255, 255)', 'Dark colors use white text');

  jqcp.colorpicker('setColor', '#ffffff');
  equal($altfield.css('color'), 'rgb(0, 0, 0)', 'Light colors use black text');

  jqcp.colorpicker('setColor', '#777777');
  equal($altfield.css('color'), 'rgb(0, 0, 0)', 'The text color with the greater contrast is used');

  jqcp.colorpicker('setColor', '');
  equal($altfield[0].style.color, '', 'No color restores the stylesheet text color');
});

asyncTest('Changing the color in input should trigger a \'change\' event on the input', function() {
  expect(1);

  var $input = $('<input type="text" value=""/>').appendTo('#qunit-fixture');

  $input.change(function() {
    ok(true, 'triggered');
    start();
  });

  var jqcp = $input.colorpicker();

  jqcp.colorpicker('setColor', 'red');
});

test('altField accepts jQuery selectors for updates and popup triggers', function () {
  var input = $('<input value="#ff0000">').appendTo('#qunit-fixture');
  var preview = $('<button id="alt-preview">Preview</button>').appendTo('#qunit-fixture');
  $('<button id="alt-preview-hidden" style="display: none">Hidden</button>').appendTo('#qunit-fixture');

  input.colorpicker({altField: '[id^="alt-preview"]:visible', showOn: 'alt', showAnim: ''});
  equal(preview[0].style.backgroundColor, 'rgb(255, 0, 0)', 'The visible preview gets the initial color');
  equal($('#alt-preview-hidden')[0].style.backgroundColor, '', 'The hidden preview is excluded');
  preview[0].click();
  ok(input.colorpicker('instance').picker.panel, 'Clicking the preview opens the popup');
  input.colorpicker('setColor', '#0000ff');
  equal(preview[0].style.backgroundColor, 'rgb(0, 0, 255)', 'The visible preview tracks color changes');
  input.colorpicker('destroy');
});

test('jQuery-triggered key events update and close the popup', function () {
  var input = $('<input value="#ff0000">').appendTo('#qunit-fixture');
  input.colorpicker({showAnim: ''}).colorpicker('open');

  input.val('#0000ff').trigger('keyup');
  equal(input.colorpicker('getColor', 'HEX'), '0000ff', 'Synthetic keyup updates the selected color');
  input.trigger($.Event('keydown', {keyCode: 9}));
  equal(input.colorpicker('instance').picker.panel, null, 'Synthetic Tab closes the popup');

  input.colorpicker('destroy');
});

test('an inline widget can close and reopen', function () {
  var host = $('<div>').appendTo('#qunit-fixture').colorpicker({showAnim: ''});
  var events = [];
  host.on('colorpickerok colorpickerclose colorpickeropen', function (event) {
    events.push(event.type);
  });

  host.colorpicker('close');
  equal(host.find('.ui-colorpicker-inline').length, 0, 'Close removes the inline panel');
  host.colorpicker('open');
  equal(host.find('.ui-colorpicker-inline').length, 1, 'Open recreates the inline panel');
  deepEqual(events, ['colorpickerok', 'colorpickerclose', 'colorpickeropen'], 'Lifecycle events fire in order');
  host.colorpicker('destroy');
});

test('updating the color option stores the value without changing the open selection', function () {
  var input = $('<input value="#123456">').appendTo('#qunit-fixture');
  var selects = 0;
  input.colorpicker({showAnim: ''}).colorpicker('open');
  input.on('colorpickerselect', function () { selects++; });

  input.colorpicker('option', 'color', '#ff0000');
  equal(input.colorpicker('option', 'color'), '#ff0000', 'The option stores the new value');
  equal(input.colorpicker('getColor', 'HEX'), '123456', 'The active selection stays unchanged');
  equal(input.val(), '#123456', 'The input stays unchanged');
  equal(selects, 0, 'The option update does not emit a select event');
  input.colorpicker('destroy');
});

test('the themed widget retains its alpha label and Transparent shortcut', function () {
  var input = $('<input value="#4078c0">').appendTo('#qunit-fixture');
  input.colorpicker({alpha: true, parts: 'draggable', showAnim: ''}).colorpicker('open');
  var panel = $(input.colorpicker('instance').picker.panel);
  var transparent = panel.find('.ui-colorpicker-special-transparent');

  equal(panel.find('.ui-colorpicker-alpha label').text(), 'A', 'The alpha label remains A');
  equal(transparent.length, 1, 'The Transparent radio is still rendered');
  transparent[0].click();
  equal(input.colorpicker('getColor', '#HEXA'), '#4078c000', 'The radio sets opacity to zero');
  input.colorpicker('destroy');
});

test('Modal popup owns focus and restores it on Escape', function () {
  var host = $('<input value="#4078c0">').appendTo('#qunit-fixture')[0];
  var picker = new ColorPicker(host, {showOn: '', showAnim: '', modal: true, parts: ['header', 'footer']});
  host.focus();
  picker.open();
  var panel = picker.panel;
  equal(panel.getAttribute('role'), 'dialog', 'Popup is exposed as a dialog');
  equal(panel.getAttribute('aria-modal'), 'true', 'Modal state is exposed');
  equal(document.activeElement, panel, 'Modal receives initial focus');
  panel.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab', bubbles: true, cancelable: true}));
  equal(document.activeElement, panel.querySelector('.ui-dialog-titlebar-close'), 'Tab enters the modal controls');
  document.activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true}));
  equal(picker.panel, null, 'Escape removes the dialog');
  equal(document.querySelector('.colorpicker-overlay'), null, 'Escape removes the overlay');
  equal(document.activeElement, host, 'Focus returns to the host');
  picker.destroy();
});

test('Escape dismisses only the topmost popup', function () {
  var first = new ColorPicker($('<input>').appendTo('#qunit-fixture')[0], {showOn: '', showAnim: ''});
  var second = new ColorPicker($('<input>').appendTo('#qunit-fixture')[0], {showOn: '', showAnim: ''});
  first.open();
  second.open();
  second.panel.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true}));
  ok(first.panel, 'First popup stays open');
  equal(second.panel, null, 'Topmost popup closes');
  first.destroy();
  second.destroy();
});

test('Destroying from an OK handler tears down the popup without a late close event', function () {
  var host = $('<input value="#4078c0">').appendTo('#qunit-fixture')[0];
  var picker = new ColorPicker(host, {showOn: 'button', showAnim: '', modal: true});
  var closed = 0;
  host.addEventListener('colorpicker:ok', function () { picker.destroy(); });
  host.addEventListener('colorpicker:close', function () { closed++; });
  picker.open();
  picker.close();
  equal(picker.panel, null, 'Panel is removed');
  equal(document.querySelector('.colorpicker-overlay'), null, 'Overlay is removed');
  equal(picker.button, null, 'Trigger is removed');
  equal(closed, 0, 'No close event runs after destruction');
  picker.open();
  equal(picker.panel, null, 'Destroyed instance does not reopen');
});

test('deferred alternate output writes the committed or restored color', function () {
  var host = $('<input value="#ff0000">').appendTo('#qunit-fixture')[0];
  var preview = $('<div style="background-color: black">').appendTo('#qunit-fixture')[0];
  var picker = new ColorPicker(host, {altField: preview, altOnChange: false, showOn: '', showAnim: ''});
  picker.open();
  picker.changeColor(new ColorPicker.Color(0, 0, 1));
  equal(preview.style.backgroundColor, 'black', 'Preview leaves the output untouched');
  picker.close(true);
  equal(preview.style.backgroundColor, 'rgb(255, 0, 0)', 'Cancel publishes the restored color');
  picker.open();
  picker.changeColor(new ColorPicker.Color(0, 0, 1));
  picker.close();
  equal(preview.style.backgroundColor, 'rgb(0, 0, 255)', 'Apply publishes the accepted color');
  picker.destroy();
});
