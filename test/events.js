module('events');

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
