<p align="center"><img src="images/logotype-a.png"></p>

<p align="center">A standalone color picker with an optional jQuery UI widget.</p>

[![Release](https://badge.fury.io/js/vanderlee-colorpicker.svg)](https://badge.fury.io/js/vanderlee-colorpicker)
[![License](https://img.shields.io/github/license/vanderlee/colorpicker.svg)](https://choosealicense.com/licenses/mit/)

Copyright © 2011-2026 Martijn W. van der Lee.

Most images from jPicker by Christopher T. Tillman.
Sourcecode created from scratch by Martijn W. van der Lee.

Features
--------
-	Standalone styling and optional jQuery UI ThemeRoller themes
-	Familiar interface layout
-	Highly configurable
	-	Control parts
	-	Layout
	-	Input/output formats
	-	Swatches
	-	Many more
-	Accurate color model
-	Supports localization
	-	English, Dutch, French, etc.
	-	Easily translatable (https://www.transifex.com/projects/p/jquery-colorpicker/)
-	Smart window alignment
-	Complete API with events and methods
-	Easily extendable with plugins
	-	Many examples included: RGB-Sliders with CSS gradients, Per-user cookie
		memory for colors.
-	Documented
-	Limited Unit tests (QUnit-based)
-	Disable/enable
-	Keyboard support

Installation
------------

Run `npm install vanderlee-colorpicker`. The standalone picker runs in modern Chrome, Edge, Firefox, and Safari.

```js
import ColorPicker from 'vanderlee-colorpicker';
import 'vanderlee-colorpicker/style.css';

const input = document.querySelector('#color');
input.addEventListener('colorpicker:select', event => {
  console.log(event.detail.formatted);
});
const picker = new ColorPicker(input, {alpha: true});
picker.setColor('#4078c0');
```

Use a stylesheet link when serving files directly. Load `colorpicker.js` as a classic script for the global `ColorPicker`, or import `colorpicker.mjs` as a browser module. In CommonJS, `require('vanderlee-colorpicker')` returns the constructor.

The instance exposes `open()`, `close(cancel)`, `getColor(format)`, `setColor(color)`, `option()`, `enable()`, `disable()`, and `destroy()`. Call `option(name)` to read one option, `option(name, value)` to set one, and `option({ ... })` to set several. An input opens a popup and a non-input element hosts an inline picker by default.

Native events bubble from the host element and carry the color data in `event.detail`. Events use the `colorpicker:` prefix with `init`, `ready`, `open`, `select`, `stop`, `ok`, `cancel`, or `close`. Attach initialization listeners before constructing the picker. Callback options receive `(event, detail)` and run with the host element as `this`.

Upgrading from 1.x
------------------

To keep `$(element).colorpicker(options)`, install jQuery and jQuery UI separately. The wrapper was verified with jQuery 3.7.1 and jQuery UI 1.14.1. Load a jQuery UI theme and the picker stylesheet.

```sh
npm install jquery@3.7.1 jquery-ui@1.14.1
```

- With classic scripts, load jQuery, jQuery UI, `colorpicker.js`, then `jquery.colorpicker.js`. The final script registers the widget automatically.
- With modules, import `installColorPicker` from `vanderlee-colorpicker/jquery-ui` and call `installColorPicker($)` with the jQuery instance on which you loaded jQuery UI. In CommonJS, the same subpath returns the installer.
- AMD loaders and Bower users can switch to modules or classic scripts.

Existing method calls, callbacks, and jQuery events such as `colorpickerselect` are available through the wrapper. A custom jQuery UI build needs Widget Factory. Include Position for jQuery UI positioning options, Button and Controlgroup for themed controls, and the Effects modules for the named effects you use.

Bundled extensions
------------------

Load extension scripts after the core. For example, import `vanderlee-colorpicker/i18n/jquery.ui.colorpicker-nl.js` before using `regional: 'nl'`. Use the same approach for `swatches/`, `parsers/`, and `parts/`. Classic script filenames are unchanged.

The wrapper exposes the same registries through `$.colorpicker`. Custom UI parts register on `ColorPicker.parts` and use native DOM APIs. A part constructor receives the picker. In its `init()` hook, use `picker.panel` to find its layout cell. Implement `repaint()` and `disable(disabled)` as needed. For a live control, call `picker.changeColor(color, false)` during interaction and `picker.changeColor(color)` when the interaction ends. See the [RGB slider part](parts/jquery.ui.colorpicker-rgbslider.js).

Open [standalone.html](standalone.html) directly in a browser to try the standalone picker and its themes offline. Run `npm run build:standalone` to refresh its embedded picker code and assets after changing their source files.

Serve the repository over HTTP for the [themed wrapper demo](demo.html). Run `npm test` for source validation and `npm run test:browser` with Microsoft Edge installed for browser tests. Set `COLORPICKER_BROWSER=chrome` to use Chrome.

See the [changelog](CHANGELOG.md) for release history.

Keyboard support
----------------
You can use the arrow keys to move the cursors on the map and bar controls.
Steps are measures in on-screen pixels.

Holding the `shift` key while using the arrow keys takes steps 10x larger.
Pressing the `page down` and `page up` keys does the same for vertical movement.

Holding the `ctrl` key while using the arrow keys takes you to the edges.
Pressing the `home` and `end` keys does the same for vertical movement.

Documentation
=============
`.colorpicker(options)`
--------------------
Turns an element into a colorpicker.

Options
-------
### alpha (false)
Whether or not to show the inputs for alpha.

### altAlpha (true)
Change the opacity of the altField element(s) according to the alpha setting.

### altContrast (false)
Set the altField text color to black or white, whichever has the greater WCAG
contrast against the selected color.

### altField ('')
Change the background color of the elements specified in this element.

### altOnChange (true)
If true, the altField element(s) are updated on every change, otherwise
only upon closing.

### altProperties (background-color)
Comma-separated list of CSS properties to set color of in the altField.
The following properties are allowed, all others are ignored.

*	``background-color``
*	``border-color``
*	``color``
*	``fill``
*	``outline-color``
*	``stroke``

###	autoOpen (false)
If true, the dialog opens automatically upon page load.

###	buttonClass (null)
If this option is set to a string, the button will be assigned the
class specified.

###	buttonColorize (false)
If a `buttonImage` is specified, change the background color of the
image when the color is changed.

###	buttonImage ('images/ui-colorpicker.png')
Same as jQueryUI DatePicker.

###	buttonImageOnly (false)
Same as jQueryUI DatePicker.

###	buttonText (null)
Same as jQueryUI DatePicker. If null, use language default.

###	cancelOnExit (false)
If true, the value is reverted to the original one on exit.

###	closeOnEscape (true)
Close the window when pressing the Escape key on the keyboard.

###	closeOnOutside (true)
Close the window when clicking outside the colorpicker display.

###	color ('#00FF00')
Initial color. Formats recognized are:

*	#rrggbb
*	rrggbb (same as previous, but without the #)
*	rgb(rrr,ggg,bbb)
*	rgba(rrr,ggg,bbb,a.a)
*	rgb(rrr%,ggg%,bbb%)
*	rgba(rrr%,ggg%,bbb%,aaa%)
*	w3c-defined color name

###	colorFormat ('HEX')
Specifies the format of the color string returned in callbacks.
You can either specify one of the predefined formats:

*	``#HEX``	#112233 (#RRGGBB)
*	``#HEX3``	#123 (#RGB) if possible, otherwise false.
*	``HEX``		112233 (RRGGBB)
*	``HEX3``	123 (RGB) if possible, otherwise false.
*	``#HEXA``	#11223344 (#RRGGBBAA)
*	``#HEXA4``	#1234 (#RGBA) if possible, otherwise false.
*	``HEXA``	11223344 (RRGGBBAA)
*	``HEXA4	``	1234 (RGBA) if possible, otherwise false.
*	``RGB``		rgb(123,45,67) if opaque, otherwise false.
*	``RGBA``	rgba(123,45,67,0.123%)
*	``RGB%``	rgb(12%,34%,56%) if opaque, otherwise false.
*	``RGBA%``	rgba(12%,34%,56%,0.123%)
*	``HSL``		hsl(123,45%,67%) if opaque, otherwise false.
*	``HSLA``	hsla(123,45%,67%,0.123)
*	``HSL%``	Same output as HSL.
*	``HSLA%``	Same output as HSLA.
*	``NAME``	Closest color name
*	``EXACT``	Exact name if possible, otherwise false.

or specify your own format...
Each color channel is specified as a pair of two characters.
The first character determines the color channel:

*	``a``			Alpha
*	``r, g, b``		RGB color space; red, green and blue
*	``h, s, v``		HSV color space; hue, saturation and value
*	``c, m, y, k``	CMYK color space; cyan, magenta, yellow and black
*	``L, A, B``		LAB color space; Luminosity, *A and *B.

The second character specifies the data type:

*	``x``			Two-digit hexadecimal notation.
*	``d``			Decimal (0-255) notation.
*	``f``			Floating point (0-1) notation, not rounded.
*	``p``			Percentage (0-100) notation, not rounded.

If you prefix a valid pair with a backslash, it won't be replaced.
All patterns are case sensitive.
For example, to create the common hex color format, use "#rxgxbx".
For an rgba() format, use "rgba(rd,gd,bd,af)"

You can also specify an array of formats. The picker uses the first format
that can represent the color. For example, this array uses HEX3 when the
RGB channels fit in three digits and falls back to HEX otherwise.

*	``['HEX3', 'HEX']``

###	disabled (false)
Disable or enable the colorpicker and all it's controls by setting this option.

If you disable the `input` using the `disabled` HTML attribute before attaching
a colorpicker, it will automatically be disabled.

You can change this option using the `option` method call.

###	draggable (true)
Make the dialog draggable if the header is visible and the dialog is
not inline.

###	containment (null)
If the dialog is draggable, constrains dragging to within the bounds of the
specified element or region. Same as jQueryUI Draggable.

###	duration ('fast')
Same as jQueryUI DatePicker.

###	hideOn ('button')
Specifies what user events will hide the colorpicker if not inline.
Specify multiple events by separating with space.

*	``focus``	When the element goes out of focus (either tab or click)
*	``click``	When the element is clicked (for non-inputs)
*	``alt``		When clicking on an element specified with as altField
*	``button``	When clicking on the button created if this event is specified.
*	``all``		selects all possible triggers
*	``both``	same as ``all`` (deprecated, kept backwards compatibility)

###	hsv (true)
Whether or not to show the inputs for HSV.

###	inline (true)
If set to false, attaching to a non-input will still make the dialog
a popup instead of inline. Make sure you handle events to catch the
color change, otherwise you can't use the color.

###	inlineFrame (true)
If enabled, shows a border and background when inline. Disabling may
allow closer integration.

###	layout ({ ... })
Set the position of elements in a table layout.
You could create any layout possible with HTML tables by specifying
cell position and size of each part.

The layout option takes a map (object) with each property name matching one of
the available parts (including any possible custom or plugin parts). The value
is a an array with four coordinates on order `[`left`, `top`, `width`,
`height`]`.

The coordinates correspond to cells in a table, so if you want to have a part
at top-left and spanning two rows and three columns, the value would be
`[0, 0, 3, 2]`.

Care should be taken to ensure no parts overlap (best to just draw out a grid
on paper first). Behavior is undefined if parts overlap. You need not cover
the entire rectangular area; any empty cells will be simply remain empty.

The default layout is as follows:

	{
		map:		[0, 0, 1, 5],
		bar:		[1, 0, 1, 5],
		preview:	[2, 0, 1, 1],
		hsv:		[2, 1, 1, 1],
		rgb:		[2, 2, 1, 1],
		alpha:		[2, 3, 1, 1],
		hex:		[2, 4, 1, 1],
		lab:		[3, 1, 1, 1],
		cmyk:		[3, 2, 1, 2],
		swatches:	[4, 0, 1, 5]
	}

###	limit ('')
Limit the selectable colors to any of the predefined limits:

*	``''``		No limitations, allow 8bpp color for a palette of all 16 million
				colors.
*	``websafe``	Set of 216 colors composed of 00, 33, 66, 99, cc and ff color
				channel values in #rrggbb.
*	``nibble``	4 bits per color, can be easily converted to #rgb format. The
				palette is limited to 4096 colors.
*	``binary``	Allow only #00 or #ff as color channel values for primary colors
				only; only 8 colors are available with this limit.
*	``name``	Limit to closest color name.

###	modal (false)
Ensures no other controls on screen can be used while the dialog is
opened.
Also look at showCancelButton and closeOnEscape to use in combination
with the modal option. closeOnOutside is redundant when used with modal.

###	mode ('h')
Determines the functionality of the map and bar components. Allowed
values are; 'h', 's', 'l', 'r', 'g', 'b' or 'a', for hue, saturation,
luminosity, red, green, blue and alpha respectively.

###	okOnEnter (false)
Close the window when pressing the Enter key on the keyboard, keeping the
selected color.

### part
Use the part option to specify options specific to parts (including plugin
parts). By default, the following part options are available:

###	parts ('')
Determine which parts to display.
Use any of the preset names ('full', 'popup' or 'inline') or specify an array
of part names (i.e. ['header', 'map', 'bar', 'hex', 'hsv',
'rgb', 'alpha', 'lab', 'cmyk', 'preview', 'swatches', 'footer']).
If an empty string is given, the parts will be automatically chosen as
preset 'popup' or 'inline' depending on the context in which the
colorpicker is used.

###	position (null)
The standalone picker accepts `my`, `at`, `of`, `within`, and `collision` for popup positioning. The wrapper also accepts the [jQuery UI Position API](https://api.jqueryui.com/position/).
ColorPicker adds an additional option to the `of` option; the value `'element'`
will refer to the element to which the ColorPicker is attached, including if it
is invisible).
By default, the dialog will attached to the bottom-left of the element, flipping
on collision.

###	regional ('')
Sets the language to use. Note that you must load the appropriate language file
from the i18n directory. '' is included by default.

### revert (false)
If enabled, closing the dialog through any means but the OK button will revert
the color back to the previous state, as if pressing the Cancel button.
The revert option changes the behavior of the [X] button in the header, the
Escape keyboard button and clicking outside the dialog, when any of these
features are enabled.

###	rgb (true)
Whether or not to show the inputs for RGB.

###	showAnim ('fadeIn')
Use `fadeIn`, `slideDown`, or an empty string for an immediate transition. The wrapper also accepts effects supplied by jQuery UI.

###	showCancelButton (true)
Show the Cancel button if buttonpane is visible.

###	showCloseButton (true)
Show the Close button if the header is visible.
If the dialog is inline, the close button is never shown.

###	showNoneButton (false)
Show the None/Revert button if buttonpane is visible.

###	showOn ('focus click alt')
Specifies what user events will show the colorpicker if not inline.
Specify multiple events by separating with space.

*	``focus``	When the element comes into focus (either tab or click)
*	``click``	When the element is clicked (for non-inputs)
*	``alt``		When clicking on an element specified with as altField
*	``button``	When clicking on the button created if this event is specified.
*	``all``		selects all possible triggers
*	``both``	same as ``all`` (deprecated, kept backwards compatibility)

###	showOptions ({})
Options passed to named jQuery UI effects through the wrapper.

###	swatches (null)
'null' to show swatches of HTML colors or provide your own object
with colornames and {r:1, g:1, b:1} array.
For example { 'red': {r:1, g:0, b:0}, 'blue': {r:0, g:0, b:1} }
Alternatively, load a predefined set of swatches and specify the name.
For example, for the pantone set, specify 'pantone'.

###	swatchesWidth (84)
Width of the swatches display in pixels.

###	title (null)
Title to display in the header. If null, use language default.

Events
------
Each event receives a jQuery `event` object and an object containing the
elements 'formatted' (with the color formatted according to `formatColor`),
the Colorpicker element that triggered the event and the color represented in a
number of format:

*	`hex: rrggbb`
*	`css: #rrggbb`
*	`a: ...`
*	`rgb: {r: ..., g: ..., b: ...}`
*	`hsv: {h: ..., s: ..., v: ...}`
*	`cmyk: {c: ..., m: ..., y: ..., k: ...}`
*	`hsl: {h: ..., s: ..., l: ...}`
*	`lab: {l: ..., a: ..., b: ...}`

Note that select may be triggered in rapid succession when dragging
the mouse across the map or bar and may be triggered without a change
in color upon specific user interactions.

### cancel (event, {formatted: ..., colorPicker: ...})
Triggered when the dialog is closed through the cancel button.

###	close (event, {formatted: ..., colorPicker: ...})
Triggered when the popup is closed.

###	init (event, {formatted: ..., colorPicker: ...})
Triggered on initially setting the color. Called only once.
Callbacks receive same data as select event.

### ok (event, {formatted: ..., colorPicker: ...})
Triggered when the dialog is closed through the cancel button.

### open (event, {formatted: ..., colorPicker: ...})
Triggered whenever the dialog is opened.

###	ready (event, {formatted: ..., colorPicker: ...})
Triggered after creating the widget/dialog.

###	select (event, {formatted: ..., colorPicker: ...})
Triggered on each change, confirmation (click on OK button) and
cancellation (click on Cancel, outside window or window close button)
respectively.

### stop(event, {formatted: ..., colorPicker: ...})
Triggered when the user stops changing a control. This only affects the map
and bar parts. Where the `select` event will trigger on each mouse move, the
`stop` event will only trigger when the mouse button is released. For other
controls, `stop` and `select` are both triggered.

The callback is otherwise identical to `select`. When both are triggered,
`select` is triggered before `stop`.

Methods
-------
###	open
Open the dialog

###	close
Close the dialog

###	destroy
Destroy the widget

###	setColor
Set the current color to the specified color. Accepts any CSS-confirming color
specification.

Plugins
-------
Colorpicker is extensible with several types of plugins. A number of plugins
is provided for use. The plugins are constructed such that you only need to
load the javascript file after the Colorpicker plugin itself is loaded.

###	limits
Limits let you limit the possible colors, as used by the 'limit' option.

No plugins included.

### parsers
Parser take a textual representation of a color and return a Color object.
If no match is found, nothing is returned and the next parser is tried.
Parsers are tried in order of appearance.

Included plugins:
*	``cmyk-parser``				Parses a ``cmyk(c, y, m, k)`` format, similar
								to rgba.
*	``cmyk-percentage-parser``	Parses a ``cmyk(c%, y%, m%, k%)`` format with
								percentages.

###	parts
You can add additional visual parts, usually controls, that interact
with the rest of Colorpicker framework.

Included plugins:
*	``memory``				Cookie-based memory nodes.
*	``rgbsliders``			Set of three red/green/blue sliders with dynamically
adjusted gradients.
*	``swatchesswitcher``	Switch through all available sets of swatches.

###	partslists
Partslists are a convenient way to select multiple parts at once without having
to specify each one individually.

No plugins included.

###	regional
Regional (in the i18n directory) plugins contain localized texts
(a.k.a. translations). A number of languages is provided.

Included translations by `regional` value:

- `ar` Arabic
- `be` Belarusian
- `bg` Bulgarian
- `bn` Bengali
- `bs` Bosnian
- `ca` Catalan
- `cs` Czech
- `cy` Welsh
- `da` Danish
- `de` German
- `el` Greek
- `en` English (also built in as the default)
- `en-GB` British English
- `en-US` US English
- `es` Spanish
- `et` Estonian
- `eu` Basque
- `fa` Persian
- `fi` Finnish
- `fil` Filipino
- `fr` French
- `ga` Irish
- `gl` Galician
- `he` Hebrew
- `hi` Hindi
- `hr` Croatian
- `hu` Hungarian
- `id` Indonesian
- `is` Icelandic
- `it` Italian
- `ja` Japanese
- `ko` Korean
- `lt` Lithuanian
- `lv` Latvian
- `mk` Macedonian
- `ms` Malay
- `nb` Norwegian Bokmål
- `nl` Dutch
- `nn` Norwegian Nynorsk
- `pl` Polish
- `pt-br` Brazilian Portuguese (load `jquery.ui.colorpicker-pt-BR.js`)
- `pt-PT` European Portuguese
- `ro` Romanian
- `ru` Russian
- `sk` Slovak
- `sl` Slovenian
- `sq` Albanian
- `sr` Serbian
- `sv` Swedish
- `sw` Swahili
- `ta` Tamil
- `te` Telugu
- `th` Thai
- `tr` Turkish
- `uk` Ukrainian
- `ur` Urdu
- `vi` Vietnamese
- `zh-CN` Simplified Chinese
- `zh-TW` Traditional Chinese

###	swatches
Swatches are collections of predefined and named colors. By default the
standard ``html`` colors are loaded.
Setting `swatches` using the `option` method will switch the displayed swatches.

Included plugins:
*	``bs381c``		BS 381C:1996 reference colors
*	``crayola``		Crayola pencil color names
*	``jis-z8102``	JIS Z 8102:2001 conventional color names
*	``ncs-2050``	Natural Colour System Index 2050
*	``pantone``		Pantone color codes
*	``ral-classic``	Classic RAL paint numbers
*	``ral-design``	RAL Design System Plus
*	``x11``			X11 color palette (using "gray", not "grey").

Swatches for physical color standards use approximate sRGB values. The
BS 381C, JIS Z 8102, NCS Index 2050, and RAL Design extensions document
their display data sources in the corresponding scripts.

###	writers
Writers take a Color object and output a textual representation of the color.
Writers are used for the colorFormat option.

No plugins included.

Objects
-------
Colorpicker uses a Color object internally to represent a color and convert
between the supported color models.
Create a color with `new ColorPicker.Color()`. The wrapper also exposes it as `$.colorpicker.Color`.

### Building ColorPicker

Edit `src/colorpicker.js`. It imports `@vanderlee/picker-core` as a development
dependency pinned to a Git commit. Installing development dependencies requires
read access to the private Picker Core repository.

Run `npm install --no-package-lock` and `npm run build:standalone`. Commit the
generated `colorpicker.js`, `jquery.colorpicker.css`, and `standalone.html`
along with your source changes. Run `npm run build:check` to verify the generated
files. To upgrade Picker Core, update its commit in `package.json`, refresh
`yarn.lock` with Yarn 1, and rebuild.

The npm package and classic browser script include the built Picker Core code.
They can be used without private GitHub access. The existing CommonJS, ESM,
and classic script entry points are unchanged.
