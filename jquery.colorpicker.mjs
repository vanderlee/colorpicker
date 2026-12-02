import './colorpicker.mjs';
import * as wrapper from './jquery.colorpicker.js';

export const installColorPicker = wrapper.default || globalThis.installColorPicker;
export default installColorPicker;
