/*jslint devel: true, bitwise: true, regexp: true, browser: true, confusion: true, unparam: true, eqeq: true, white: true, nomen: true, plusplus: true, maxerr: 50, indent: 4 */

/*!
 * ColorPicker
 *
 * Copyright (c) Martijn W. van der Lee
 * Licensed under the MIT.
 */
/* Most images from jPicker by Christopher T. Tillman. */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        const browserEntry = Symbol.for('vanderlee-colorpicker');
        root[browserEntry] ??= factory();
        root.ColorPicker = root[browserEntry];
    }
}(globalThis, function () {
    'use strict';

    function isPlainObject(value) {
        return value !== null && typeof value === 'object' &&
            (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
    }

    function merge(target, ...sources) {
        for (const source of sources) {
            for (const [key, value] of Object.entries(source || {})) {
                if (key === '__proto__') continue;
                if (isPlainObject(value)) {
                    target[key] = merge(isPlainObject(target[key]) ? target[key] : {}, value);
                } else {
                    target[key] = Array.isArray(value) ? value.slice() : value;
                }
            }
        }
        return target;
    }

    function each(items, visit) {
        for (const key of Object.keys(items || {})) {
            if (visit.call(items[key], Array.isArray(items) ? Number(key) : key, items[key]) === false) break;
        }
    }

    // The built-in parts use collections for operations on groups of controls.
    class ElementList extends Array {
        static get [Symbol.species]() {
            return Array;
        }

        each(visit) {
            each(this, (index, element) => visit.call(element, Number(index), element));
            return this;
        }

        first() {
            return nodes(this[0]);
        }

        on(types, handler) {
            return this.each(function () {
                for (const type of types.split(' ')) this.addEventListener(type, handler);
            });
        }

        off(types, handler) {
            return this.each(function () {
                for (const type of types.split(' ')) this.removeEventListener(type, handler);
            });
        }

        click(handler) {
            return this.on('click', handler);
        }

        hover(enter, leave) {
            return this.on('mouseenter', enter).on('mouseleave', leave);
        }

        focus(handler) {
            return handler ? this.on('focus', handler) : this.each(function () {
                this.focus();
            });
        }

        blur(handler) {
            return handler ? this.on('blur', handler) : this.each(function () {
                this.blur();
            });
        }

        change() {
            return this.each(function () {
                this.dispatchEvent(new this.ownerDocument.defaultView.Event('change', {bubbles: true}));
            });
        }

        prop(name, value) {
            if (arguments.length === 1) return this[0]?.[name];
            return this.each(function () {
                this[name] = value;
            });
        }

        val(value) {
            return arguments.length ? this.prop('value', value) : this.prop('value');
        }

        attr(name, value) {
            const attributes = typeof name === 'string' ? {[name]: value} : name;
            return this.each(function () {
                for (const [key, entry] of Object.entries(attributes)) this.setAttribute(key, entry);
            });
        }

        css(name, value) {
            if (typeof name === 'string' && arguments.length === 1) {
                return this[0] && getComputedStyle(this[0]).getPropertyValue(cssName(name));
            }
            const styles = typeof name === 'string' ? {[name]: value} : name;
            return this.each(function () {
                for (const [key, entry] of Object.entries(styles)) {
                    const unit = typeof entry === 'number' && /^(top|left|right|bottom|width|height)$/.test(key) ? 'px' : '';
                    this.style.setProperty(cssName(key), entry + unit);
                }
            });
        }

        width(value) {
            return arguments.length ? this.css('width', value) : dimension(this[0], 'width');
        }

        height(value) {
            return arguments.length ? this.css('height', value) : dimension(this[0], 'height');
        }

        show() {
            return this.css('display', '');
        }

        hide() {
            return this.css('display', 'none');
        }

        offset() {
            const rect = this[0].getBoundingClientRect();
            return {left: rect.left + window.scrollX, top: rect.top + window.scrollY};
        }

        addClass(names) {
            return this.each(function () {
                this.classList.add(...names.split(/\s+/).filter(Boolean));
            });
        }

        removeClass(names) {
            return this.each(function () {
                this.classList.remove(...names.split(/\s+/).filter(Boolean));
            });
        }

        appendTo(parent) {
            nodes(parent)[0]?.append(...this);
            return this;
        }

        prependTo(parent) {
            nodes(parent)[0]?.prepend(...this);
            return this;
        }

        insertBefore(target) {
            nodes(target)[0]?.before(...this);
            return this;
        }

        insertAfter(target) {
            nodes(target)[0]?.after(...this);
            return this;
        }

        remove() {
            return this.each(function () {
                this.remove();
            });
        }

        html(content) {
            return this.each(function () {
                if (typeof content === 'string') this.innerHTML = content;
                else this.replaceChildren(...nodes(content));
            });
        }

        has(target) {
            return this.filter(element => element !== target && element.contains(target));
        }

        is(value) {
            if (value === ':hidden') return this.some(element => !element.getClientRects().length);
            if (typeof value === 'string') return this.some(element => element.matches(value));
            return nodes(value).some(element => this.includes(element));
        }

        parents() {
            const ancestors = new ElementList();
            for (let parent = this[0]?.parentElement; parent; parent = parent.parentElement) ancestors.push(parent);
            return ancestors;
        }

        siblings() {
            const element = this[0];
            return nodes(Array.from(element?.parentElement?.children || []).filter(child => child !== element));
        }
    }

    function cssName(name) {
        return name.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase());
    }

    function dimension(element, axis) {
        if (!element) return undefined;
        if (element.nodeType === 9) return element.documentElement[axis === 'width' ? 'scrollWidth' : 'scrollHeight'];
        const size = parseFloat(getComputedStyle(element)[axis]);
        return Number.isNaN(size) ? element.getBoundingClientRect()[axis] : size;
    }

    function nodes(value, context) {
        if (value instanceof ElementList) return value;
        const elements = new ElementList();
        if (!value) return elements;
        if (typeof value === 'string') {
            if (value.trimStart().startsWith('<')) {
                const template = document.createElement('template');
                template.innerHTML = value;
                elements.push(...template.content.childNodes);
            } else {
                const roots = context === undefined ? [document] : nodes(context);
                const selector = value.replace(/:input/g, ':is(input, select, textarea, button)');
                for (const root of roots) elements.push(...root.querySelectorAll(selector));
            }
        } else if (value.nodeType || value === window) {
            elements.push(value);
        } else if (typeof value.length === 'number') {
            elements.push(...Array.from(value));
        }
        return elements;
    }

    // BEGIN GENERATED PICKER CORE
    // Source: vanderlee/picker-core @ 491ce22b3f79ddc6a5414df8ef24e6e349d21d20
    /*! Picker Core | Copyright (c) Martijn van der Lee | MIT */
    function layoutTable(layout, renderCell) {
        var bitmap,
            x, y,
            width, height,
            columns,
            index,
            cell,
            html,
            w, h,
            colspan,
            walked;

        layout = layout.slice().sort(function (a, b) {
            if (a.pos[1] === b.pos[1]) {
                return a.pos[0] - b.pos[0];
            }
            return a.pos[1] - b.pos[1];
        });

        // Determine dimensions of the table
        width = 0;
        height = 0;
        layout.forEach(function (part) {
            width = Math.max(width, part.pos[0] + part.pos[2]);
            height = Math.max(height, part.pos[1] + part.pos[3]);
        });

        // Initialize bitmap
        bitmap = [];
        for (x = 0; x < width; ++x) {
            bitmap.push([]);
        }

        // Mark columns which have layout assigned
        columns = [];
        layout.forEach(function (part) {
            // mark columns
            for (x = 0; x < part.pos[2]; x += 1) {
                columns[part.pos[0] + x] = true;
            }
        });

        // Generate the table
        html = '';
        cell = layout[index = 0];
        for (y = 0; y < height; ++y) {
            html += '<tr>';
            x = 0;
            while (x < width) {
                if (typeof cell !== 'undefined' && x === cell.pos[0] && y === cell.pos[1]) {
                    // Create a "real" cell
                    html += renderCell(cell, x, y);

                    for (h = 0; h < cell.pos[3]; h += 1) {
                        for (w = 0; w < cell.pos[2]; w += 1) {
                            bitmap[x + w][y + h] = true;
                        }
                    }

                    x += cell.pos[2];
                    cell = layout[++index];
                } else {
                    // Fill in the gaps
                    colspan = 0;
                    walked = false;

                    while (x < width && bitmap[x][y] === undefined && (cell === undefined || y < cell.pos[1] || (y === cell.pos[1] && x < cell.pos[0]))) {
                        if (columns[x] === true) {
                            colspan += 1;
                        }
                        walked = true;
                        x += 1;
                    }

                    if (colspan > 0) {
                        html += '<td colspan="' + colspan + '"></td>';
                    } else if (!walked) {
                        x += 1;
                    }
                }
            }
            html += '</tr>';
        }

        return '<table cellspacing="0" cellpadding="0" border="0"><tbody>' + html + '</tbody></table>';
    }

    function renderPartsTable(layout, parts, classPrefix) {
        var cells = [];
        Object.keys(layout || {}).forEach(function (part) {
            if (parts[part]) cells.push({part: part, pos: layout[part]});
        });

        return layoutTable(cells, function (cell, x, y) {
            var classes = [classPrefix + '-' + cell.part + '-container'];
            if (x > 0) classes.push(classPrefix + '-padding-left');
            if (y > 0) classes.push(classPrefix + '-padding-top');

            return '<td class="' + classes.join(' ') + '"'
                + (cell.pos[2] > 1 ? ' colspan="' + cell.pos[2] + '"' : '')
                + (cell.pos[3] > 1 ? ' rowspan="' + cell.pos[3] + '"' : '')
                + ' valign="top"></td>';
        });
    }

    /*! Picker Core | Copyright (c) Martijn van der Lee | MIT */
    function placePopup(dialog, options) {
        const anchor = options.of;
        if (!anchor) return;
        const document = dialog.ownerDocument;
        const window = document.defaultView;
        const viewport = {left: 0, top: 0, width: window.innerWidth, height: window.innerHeight};
        const target = anchor === window || anchor === document ? viewport : anchor.getBoundingClientRect();
        const bounds = options.within?.getBoundingClientRect?.() || viewport;
        const popup = dialog.getBoundingClientRect();
        const ratios = {left: 0, top: 0, center: 0.5, right: 1, bottom: 1};

        function alignment(value, axis, size) {
            const words = (value || 'center').trim().split(/\s+/);
            if (words.length === 1) {
                if (/^(top|bottom)/.test(words[0])) words.unshift('center');
                else words.push('center');
            }
            const word = words[axis];
            const match = /^(left|right|top|bottom|center)?([+-][\d.]+%?)?$/.exec(word);
            const offset = parseFloat(match?.[2]) || 0;
            return {ratio: ratios[match?.[1]] ?? 0.5, offset: match?.[2]?.endsWith('%') ? offset * size / 100 : offset};
        }

        const collisions = (options.collision || 'flip').split(/\s+/);
        const coordinates = ['left', 'top'].map((side, index) => {
            const dimension = index === 0 ? 'width' : 'height';
            const at = alignment(options.at, index, target[dimension]);
            const my = alignment(options.my, index, popup[dimension]);
            const collision = collisions[index] || collisions[0];
            const min = bounds[side];
            const max = min + bounds[dimension] - popup[dimension];
            const overflow = value => Math.max(min - value, 0) + Math.max(value - max, 0);
            let position = target[side] + at.ratio * target[dimension] - my.ratio * popup[dimension] + at.offset + my.offset;
            if (collision.includes('flip')) {
                const flipped = target[side] + (1 - at.ratio) * target[dimension] -
                    (1 - my.ratio) * popup[dimension] - at.offset - my.offset;
                if (overflow(flipped) < overflow(position)) position = flipped;
            }
            return collision.includes('fit') ? Math.max(min, Math.min(max, position)) : position;
        });
        dialog.style.left = '0px';
        dialog.style.top = '0px';
        const origin = dialog.getBoundingClientRect();
        const position = {left: coordinates[0] - origin.left, top: coordinates[1] - origin.top};
        if (options.using) options.using.call(dialog, position);
        else {
            dialog.style.left = position.left + 'px';
            dialog.style.top = position.top + 'px';
        }
    }

    /*! Picker Core | Copyright (c) Martijn van der Lee | MIT */
    function observePopupPosition(dialog, position, signal) {
        if (signal.aborted) return;
        const window = dialog.ownerDocument.defaultView;
        position();
        if (signal.aborted) return;

        if (window.ResizeObserver) {
            const observer = new window.ResizeObserver(position);
            observer.observe(dialog);
            signal.addEventListener('abort', () => observer.disconnect(), {once: true});
        }
        window.addEventListener('resize', position, {signal});
        window.addEventListener('scroll', position, {signal, capture: true});
    }

    /*! Picker Core | Copyright (c) Martijn van der Lee | MIT */
    function dragPickerPopup(panel, handle, containment, resolve, signal, enabled) {
        const {ownerDocument: document} = panel;
        const window = document.defaultView;
        let drag;
        const options = {signal};
        handle.addEventListener('pointerdown', event => {
            if (!enabled() || event.button !== 0 || event.target.closest('button, input, a')) return;
            const rect = panel.getBoundingClientRect();
            const style = window.getComputedStyle(panel);
            const left = rect.left + window.scrollX;
            const top = rect.top + window.scrollY;
            drag = {
                left, top, x: event.pageX, y: event.pageY, pointer: event.pointerId,
                originLeft: left - (parseFloat(style.left) || 0),
                originTop: top - (parseFloat(style.top) || 0)
            };
            handle.setPointerCapture(event.pointerId);
            event.preventDefault();
        }, options);
        handle.addEventListener('pointermove', event => {
            if (!enabled() || !drag || drag.pointer !== event.pointerId) return;
            let left = drag.left + event.pageX - drag.x;
            let top = drag.top + event.pageY - drag.y;
            let limits = Array.isArray(containment) ? containment : null;
            const bounds = containment === 'parent' ? panel.parentElement :
                containment === 'window' || containment === 'document' || limits ? null : resolve(containment);
            if (bounds || containment === 'window' || containment === 'document') {
                const rect = bounds?.getBoundingClientRect();
                const viewport = containment === 'window';
                const x = rect ? rect.left + window.scrollX : viewport ? window.scrollX : 0;
                const y = rect ? rect.top + window.scrollY : viewport ? window.scrollY : 0;
                const width = rect?.width ?? (viewport ? window.innerWidth : document.documentElement.scrollWidth);
                const height = rect?.height ?? (viewport ? window.innerHeight : document.documentElement.scrollHeight);
                limits = [x, y, x + width - panel.offsetWidth, y + height - panel.offsetHeight];
            }
            if (limits) {
                left = Math.max(limits[0], Math.min(limits[2], left));
                top = Math.max(limits[1], Math.min(limits[3], top));
            }
            panel.style.left = left - drag.originLeft + 'px';
            panel.style.top = top - drag.originTop + 'px';
        }, options);
        handle.addEventListener('lostpointercapture', () => { drag = null; }, options);
        signal.addEventListener('abort', () => {
            if (drag && handle.hasPointerCapture(drag.pointer)) handle.releasePointerCapture(drag.pointer);
            drag = null;
        }, {once: true});
    }

    function eventPoint(event) {
        const original = event.originalEvent || event;
        return original.touches?.[0] || original.changedTouches?.[0] || event;
    }

    class PickerDragSession {
        stop() {
            this.active?.abort();
            this.active = this.control = null;
        }

        bind(control, layer, width, height, {signal, enabled, update, finish}) {
            const document = control.ownerDocument;
            const window = document.defaultView;
            const consume = event => {
                event.stopImmediatePropagation();
                event.preventDefault();
            };
            const start = event => {
                if (this.active || !enabled()) return;
                const point = eventPoint(event);
                const rect = layer.getBoundingClientRect();
                const x = point.pageX - rect.left - window.scrollX;
                const y = point.pageY - rect.top - window.scrollY;
                if (!(x >= 0 && x < width && y >= 0 && y < height)) return;

                const session = new window.AbortController();
                this.active = session;
                this.control = control;
                const options = {signal: session.signal, passive: false};
                let previous = point;
                const move = event => {
                    consume(event);
                    const next = eventPoint(event);
                    const last = previous;
                    previous = next;
                    update(next, last);
                };
                const end = event => {
                    consume(event);
                    this.stop();
                    finish();
                };
                for (const type of ['mouseup', 'touchend', 'touchcancel']) document.addEventListener(type, end, options);
                for (const type of ['mousemove', 'touchmove']) document.addEventListener(type, move, options);

                consume(event);
                control.focus();
                if (!session.signal.aborted) update(point);
            };
            if (signal.aborted) return;
            signal.addEventListener('abort', () => {
                if (this.control === control) this.stop();
            }, {once: true});
            control.addEventListener('mousedown', start, {signal});
            control.addEventListener('touchstart', start, {signal, passive: false});
        }
    }

    /*! Picker Core | Copyright (c) Martijn van der Lee | MIT */
    function createPickerParts(selection, presets, registry, inline, picker) {
        const names = typeof selection === 'string' ? (Object.hasOwn(presets, selection) ? presets[selection] : presets[inline ? 'inline' : 'popup']) : selection;
        const parts = {};
        for (const name of Object.values(names || {})) {
            if (Object.hasOwn(registry, name)) parts[name] = new registry[name](picker);
        }
        return parts;
    }

    function callPickerParts(parts, method, ...args) {
        for (const part of Object.values(parts || {})) part[method]?.(...args);
    }

    /*! Picker Core | Copyright (c) Martijn van der Lee | MIT */
    const popupStacks = new WeakMap();

    class PickerDialog {
        constructor(host, options, {prefix, inline, adapter, hooks, resolve}) {
            this.host = host;
            this.document = host.ownerDocument;
            this.window = this.document.defaultView;
            this.options = options;
            this.prefix = prefix;
            this.inline = inline;
            this.adapter = adapter;
            this.hooks = hooks;
            this.resolve = resolve;
            this.initiallyDisabled = host.disabled;
            this.lifetime = new this.window.AbortController();
            this.opened = false;
            this.closing = false;
            this.panel = this.button = this.image = this.overlay = null;
        }

        uses(option, name) {
            return String(this.options[option] || '').split(/\s+/).some(value =>
                value === name || value === 'all' || value === 'both');
        }

        create(tag, classes, text) {
            const element = this.document.createElement(tag);
            element.className = classes;
            if (text != null) element.textContent = text;
            return element;
        }

        listenToHostKey(type, handler) {
            const {signal} = this.lifetime;
            if (this.adapter?.listenForHostKey) this.adapter.listenForHostKey(type, handler, signal);
            else this.host.addEventListener(type, handler, {signal});
        }

        bindTriggers() {
            const {host, options, lifetime: {signal}} = this;
            const toggle = name => {
                if (this.opened && this.uses('hideOn', name)) this.close();
                else this.open();
            };
            if (this.uses('showOn', 'focus')) host.addEventListener('focus', () => this.open(), {signal});
            if (this.uses('hideOn', 'focus')) host.addEventListener('focusout', event => {
                if (!this.options.modal || !this.panel?.contains(event.relatedTarget)) this.close();
            }, {signal});
            if (this.uses('showOn', 'click')) host.addEventListener('click', () => toggle('click'), {signal});
            if (this.uses('showOn', 'button')) {
                if (options.buttonImage) {
                    this.image = this.create('img', options.buttonClass || '');
                    this.image.src = options.buttonImage;
                    this.image.alt = this.image.title = options.buttonText || this.hooks.label('button');
                }
                if (options.buttonImageOnly && this.image) {
                    this.button = this.image;
                    this.button.tabIndex = 0;
                    this.button.setAttribute('role', 'button');
                    this.button.addEventListener('keydown', event => {
                        if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            if (!options.disabled) toggle('button');
                        }
                    }, {signal});
                } else {
                    this.button = this.create('button', '');
                    this.button.type = 'button';
                    if (this.image) this.button.append(this.image);
                    else this.button.innerHTML = options.buttonText || '';
                    this.adapter?.buttons?.(this.button);
                }
                this.button.setAttribute('aria-haspopup', 'dialog');
                this.button.setAttribute('aria-expanded', 'false');
                host.after(this.button);
                this.button.addEventListener('click', () => {
                    if (!options.disabled) toggle('button');
                }, {signal});
                this.hooks.triggerCreated?.();
            }
            if (this.uses('showOn', 'alt')) {
                for (const field of this.hooks.targets()) {
                    field.addEventListener('click', () => toggle('alt'), {signal});
                }
            }
        }

        mount() {
            this.session = new this.window.AbortController();
            this.dragEnabled = false;
            const {inline, prefix, options} = this;
            const frame = !inline || options.inlineFrame;
            this.panel = this.create('div', [
                'ui-' + prefix,
                'ui-' + prefix + (inline ? '-inline' : '-dialog'),
                frame ? 'ui-dialog ui-widget ui-widget-content ui-corner-all' : '',
                prefix + (this.adapter ? '-themed' : '-native')
            ].filter(Boolean).join(' '));
            if (inline) this.host.replaceChildren(this.panel);
            else {
                this.panel.style.display = 'none';
                this.panel.setAttribute('role', 'dialog');
                this.panel.setAttribute('aria-label', this.title);
                if (options.modal) {
                    this.panel.setAttribute('aria-modal', 'true');
                    this.panel.tabIndex = -1;
                }
                this.document.body.append(this.panel);
            }
            this.hooks.render(this.panel);
        }

        get title() {
            return this.options.title || this.hooks.label('title');
        }

        header() {
            const header = this.create('div', 'ui-dialog-titlebar ui-widget-header ui-corner-all ui-helper-clearfix');
            const title = this.create('span', 'ui-dialog-title');
            title.innerHTML = this.title;
            header.append(title);
            if (!this.inline && this.options.showCloseButton) {
                const close = this.create('a', 'ui-dialog-titlebar-close ui-corner-all');
                close.href = '#';
                close.setAttribute('role', 'button');
                close.setAttribute('aria-label', this.hooks.label('close') || 'Close');
                close.append(this.create('span', 'ui-icon ui-icon-closethick', 'close'));
                close.addEventListener('mouseenter', () => close.classList.add('ui-state-hover'));
                close.addEventListener('mouseleave', () => close.classList.remove('ui-state-hover'));
                close.addEventListener('focus', () => close.classList.add('ui-state-focus'));
                close.addEventListener('blur', () => close.classList.remove('ui-state-focus'));
                close.addEventListener('click', event => {
                    event.preventDefault();
                    if (!this.options.disabled) this.close(this.options.revert);
                });
                header.append(close);
            }
            this.panel.prepend(header);
            if (!this.inline && this.options.draggable) {
                this.dragEnabled = true;
                dragPickerPopup(this.panel, header, this.options.containment, this.resolve, this.session.signal,
                    () => !this.options.disabled);
            }
            return header;
        }

        footer(content) {
            const footer = this.create('div', 'ui-dialog-buttonpane ui-widget-content');
            if (content) footer.append(content);
            if (!this.inline) {
                const actions = this.create('div', 'ui-dialog-buttonset');
                for (const [name, cancel] of [['cancel', true], ['ok', false]]) {
                    if (cancel && !this.options.showCancelButton) continue;
                    const button = this.create('button', 'ui-' + this.prefix + '-' + name);
                    button.type = 'button';
                    button.innerHTML = this.hooks.label(name);
                    button.addEventListener('click', () => this.close(cancel));
                    actions.append(button);
                }
                footer.append(actions);
            }
            this.panel.append(footer);
            this.adapter?.buttons?.(footer);
            return footer;
        }

        open(initial = false) {
            if (this.opened || this.opening || this.restoringFocus || this.lifetime.signal.aborted ||
                (!initial && this.options.disabled)) return;
            this.opening = true;
            this.previousFocus = this.document.activeElement;
            try {
                this.hooks.prepare();
                if (this.lifetime.signal.aborted) return;
                this.mount();
                if (this.lifetime.signal.aborted) return;
                if (!this.inline) this.openPopup();
                if (this.lifetime.signal.aborted) return;
                this.opened = true;
                this.button?.setAttribute('aria-expanded', 'true');
                if (!this.inline && this.options.modal) this.panel.focus();
                if (!initial) {
                    this.hooks.emit('open');
                    if (this.opened && !this.closing) this.hooks.repaint();
                }
            } catch (error) {
                this.teardown();
                this.opened = false;
                throw error;
            } finally {
                this.opening = false;
            }
        }

        openPopup() {
            const {host, document, window, panel, session: {signal}} = this;
            const stack = popupStacks.get(document) || [];
            popupStacks.set(document, stack);
            const zIndex = this.popupZIndex(stack);
            panel.style.zIndex = zIndex;
            stack.push(this);
            signal.addEventListener('abort', () => stack.splice(stack.indexOf(this), 1), {once: true});

            if (this.options.modal) {
                const classes = 'ui-widget-overlay ' + this.prefix + '-overlay' +
                    (this.adapter ? '' : ' ' + this.prefix + '-native-overlay');
                this.overlay = this.create('div', classes);
                this.overlay.style.zIndex = zIndex - 1;
                document.body.append(this.overlay);
                const resize = () => {
                    this.overlay.style.width = document.documentElement.scrollWidth + 'px';
                    this.overlay.style.height = document.documentElement.scrollHeight + 'px';
                };
                resize();
                window.addEventListener('resize', resize, {signal});
            }

            const position = () => this.positionPopup();
            panel.style.display = '';
            if (this.dragEnabled) position();
            else observePopupPosition(panel, position, signal);
            if (signal.aborted) return;
            panel.style.display = 'none';
            this.effect(true);

            const outside = event => {
                if (!this.opened || this.closing || this.overlay) return;
                if (event.target === host) return;
                if (event.composedPath().includes(panel)) {
                    if (document.activeElement === host && !this.uses('hideOn', 'focus')) host.blur();
                    return;
                }
                if (stack.at(-1) !== this || !this.options.closeOnOutside) return;
                if (this.button?.contains(event.target) ||
                    (this.uses('showOn', 'alt') && this.hooks.targets().some(field => field.contains(event.target)))) return;
                this.close(this.options.revert, {outside: true});
            };
            document.addEventListener('touchstart', outside, {signal});
            document.addEventListener('click', outside, {signal});
            document.addEventListener('keydown', event => {
                if (!this.opened || this.closing || stack.at(-1) !== this || event.defaultPrevented || event.isComposing) return;
                if ((event.key === 'Escape' || event.keyCode === 27) && this.options.closeOnEscape) {
                    event.preventDefault();
                    this.close(this.options.revert);
                } else if ((event.key === 'Enter' || event.keyCode === 13) && this.options.okOnEnter &&
                    !event.target.closest?.('button, a, textarea, select, [role=combobox]')) {
                    event.preventDefault();
                    this.close();
                } else if (event.key === 'Tab' && this.overlay) {
                    this.trapFocus(event);
                }
            }, {signal});
            if (!this.hostKeysBound) {
                this.hostKeysBound = true;
                this.listenToHostKey('keydown', event => {
                    if (!this.overlay && (event.key === 'Tab' || event.keyCode === 9)) this.close();
                });
                if (this.hooks.hostKeyUp) this.listenToHostKey('keyup', this.hooks.hostKeyUp);
            }
        }

        popupZIndex(stack) {
            let highest = 0;
            const z = element => Number.parseInt(this.window.getComputedStyle(element).zIndex, 10);
            for (let parent = this.host.parentElement; parent; parent = parent.parentElement) {
                const level = z(parent);
                if (level > highest) {
                    highest = level;
                    break;
                }
                if (Number.isNaN(level)) {
                    for (const sibling of parent.parentElement?.children || []) {
                        if (sibling !== parent) highest = Math.max(highest, z(sibling) || 0);
                    }
                }
            }
            for (const popup of stack) highest = Math.max(highest, Number(popup.panel.style.zIndex));
            return highest + 2;
        }

        positionPopup() {
            const {host, panel, document} = this;
            let placeholder;
            let anchor = host;
            if (!host.getClientRects().length && host.parentNode) {
                placeholder = this.create('div', '');
                host.before(placeholder);
                anchor = placeholder;
            }
            const position = this.options.position ? {...this.options.position} :
                {my: 'left top', at: 'left bottom', collision: 'flip'};
            if (!position.of || position.of === 'element') position.of = anchor;
            try {
                if (!this.adapter?.position?.(panel, position)) {
                    placePopup(panel, {...position, of: this.resolve(position.of), within: this.resolve(position.within)});
                }
            } finally {
                placeholder?.remove();
            }
        }

        trapFocus(event) {
            const controls = [...this.panel.querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex]')]
                .filter(control => !control.matches(':disabled') && control.tabIndex >= 0 && control.getClientRects().length);
            const first = controls[0] || this.panel;
            const last = controls.at(-1) || this.panel;
            if (!controls.includes(event.target) || event.target === (event.shiftKey ? first : last)) {
                event.preventDefault();
                (event.shiftKey ? last : first).focus();
            }
        }

        effect(show, complete) {
            this.animation?.cancel();
            const panel = this.panel;
            if (this.adapter?.effect?.(panel, show, this.options, complete)) return;
            if (show) panel.style.display = '';
            const finish = () => {
                if (!show) panel.style.display = 'none';
                complete?.();
            };
            const {showAnim, duration} = this.options;
            const milliseconds = ({fast: 200, slow: 600})[duration] ?? Number(duration);
            if (!panel.animate || this.window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
                !(milliseconds > 0) || !['fadeIn', 'slideDown'].includes(showAnim)) {
                finish();
                return;
            }
            const frames = showAnim === 'slideDown' ? [{clipPath: 'inset(0 0 100% 0)'}, {clipPath: 'inset(0)'}] :
                [{opacity: 0}, {opacity: 1}];
            this.animation = panel.animate(show ? frames : frames.reverse(), milliseconds);
            this.animation.onfinish = finish;
        }

        close(cancel = false, {outside = false} = {}) {
            if (!this.opened || this.closing || this.lifetime.signal.aborted) return;
            this.closing = true;
            try {
                this.hooks.finish(cancel, outside);
                if (this.lifetime.signal.aborted) return;
                this.hooks.emit(cancel ? 'cancel' : 'ok');
                if (this.lifetime.signal.aborted) return;
                this.hooks.afterFinish?.();
            } catch (error) {
                this.closing = false;
                throw error;
            }
            const restore = !outside && this.panel.contains(this.document.activeElement);
            const closingPanel = this.panel;
            this.session.abort();
            this.removeOverlay();
            this.effect(false, () => {
                if (this.lifetime.signal.aborted || this.panel !== closingPanel) return;
                this.teardown();
                this.opened = this.closing = false;
                this.button?.setAttribute('aria-expanded', 'false');
                if (restore && [this.document.body, this.previousFocus].includes(this.document.activeElement)) {
                    this.restoringFocus = true;
                    try { this.previousFocus?.focus(); }
                    finally { this.restoringFocus = false; }
                }
                this.hooks.emit('close');
            });
        }

        setDisabled(disabled) {
            this.options.disabled = disabled;
            this.host.disabled = disabled;
            if (this.button) {
                this.button.disabled = disabled;
                if (this.button === this.image) {
                    this.button.tabIndex = disabled ? -1 : 0;
                    this.button.setAttribute('aria-disabled', String(disabled));
                }
            }
            this.panel?.classList.toggle('ui-' + this.prefix + '-disabled', disabled);
            if (this.button) this.adapter?.refreshButtons?.(this.button);
        }

        removeOverlay() {
            this.overlay?.remove();
            this.overlay = null;
        }

        teardown() {
            this.session?.abort();
            this.removeOverlay();
            if (this.panel) this.remove(this.panel);
            this.panel = null;
        }

        remove(element) {
            if (this.adapter?.remove) this.adapter.remove(element);
            else element.remove();
        }

        destroy() {
            if (this.lifetime.signal.aborted) return;
            this.lifetime.abort();
            if (this.initiallyDisabled !== undefined) this.host.disabled = this.initiallyDisabled;
            this.animation?.cancel();
            if (this.panel) this.adapter?.stop?.(this.panel);
            this.opened = this.closing = false;
            this.teardown();
            if (this.button) this.remove(this.button);
            this.button = this.image = null;
        }
    }

    function emitPickerEvent(host, prefix, name, detail, callback, adapter) {
        const event = new host.ownerDocument.defaultView.CustomEvent(prefix + ':' + name, {
            detail, bubbles: true, cancelable: true
        });
        const accepted = host.dispatchEvent(event);
        const handled = adapter?.trigger ? adapter.trigger(name, detail) : callback?.call(host, event, detail);
        return handled !== false && accepted;
    }

    /*! Picker Core | Copyright (c) Martijn van der Lee | MIT */
    function createJQueryPickerAdapter($, host, groupSelector) {
        return {
            select(selector) {
              return $(selector).get();
            },
            listenForHostKey(type, handler, signal) {
              $(host).on(type, handler);
              signal.addEventListener('abort', () => $(host).off(type, handler), {once: true});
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
              const group = $(container).find(groupSelector);
              if ($.fn.controlgroup && $.fn.checkboxradio) group.controlgroup();
              else if ($.fn.buttonset) group.buttonset();
            },
            refreshButtons(container) {
              if ($.fn.button) $(container).find('button.ui-button').addBack('button.ui-button').button('refresh');
              if ($.fn.checkboxradio) $(container).find('input.ui-checkboxradio').checkboxradio('refresh');
              else if ($.fn.button) $(container).find('input.ui-button').button('refresh');
            }
        };
    }
    // END GENERATED PICKER CORE

    var _colorpicker_index = 0,

        _intToHex = function (dec) {
            var result = Math.round(dec).toString(16);
            if (result.length === 1) {
                result = ('0' + result);
            }
            return result.toLowerCase();
        },

        _contrastTextColor = function (color) {
            var rgb = color.getRGB(),
                linear = function (channel) {
                    return channel <= 0.04045
                        ? channel / 12.92
                        : Math.pow((channel + 0.055) / 1.055, 2.4);
                },
                luminance = 0.2126 * linear(rgb.r)
                    + 0.7152 * linear(rgb.g)
                    + 0.0722 * linear(rgb.b);

            return luminance > 0.179 ? '#000000' : '#ffffff';
        },

        _keycode = {
            isPrint: function (keycode) {
                return keycode == 32 // spacebar
                    || (keycode >= 48 && keycode <= 57) // number keys
                    || (keycode >= 65 && keycode <= 90) // letter keys
                    || (keycode >= 96 && keycode <= 111) // numpad keys
                    || (keycode >= 186 && keycode < 192) // ;=,-./` (in order)
                    || (keycode >= 219 && keycode < 222); // [\]' (in order)
            },
            isHex: function (keycode) {
                return (keycode >= 48 && keycode <= 57) // number keys
                    || (keycode >= 96 && keycode <= 105) // numpad keys
                    || (keycode >= 65 && keycode <= 70); // a-f
            }
        };

    function bindColorDrag(picker, control, layer, width, height, update) {
        picker.controlDrag.bind(control[0], layer[0], width, height, {
            signal: picker.shell.session.signal,
            enabled: () => picker.opened && !picker.shell.closing && !picker.options.disabled,
            update,
            finish: () => picker._callback('stop')
        });
    }

    const formatChannelGetters = {
        r: 'getRGB', g: 'getRGB', b: 'getRGB',
        h: 'getHSV', s: 'getHSV', v: 'getHSV',
        c: 'getCMYK', m: 'getCMYK', y: 'getCMYK', k: 'getCMYK',
        L: 'getLAB', A: 'getLAB', B: 'getLAB'
    };

    const registry = new function () {
        this.regional = {
            '': {
                ok: 'OK',
                cancel: 'Cancel',
                none: 'None',
                button: 'Color',
                title: 'Pick a color',
                transparent: 'Transparent',
                hsvH: 'H',
                hsvS: 'S',
                hsvV: 'V',
                rgbR: 'R',
                rgbG: 'G',
                rgbB: 'B',
                labL: 'L',
                labA: 'a',
                labB: 'b',
                hslH: 'H',
                hslS: 'S',
                hslL: 'L',
                cmykC: 'C',
                cmykM: 'M',
                cmykY: 'Y',
                cmykK: 'K',
                alphaA: 'A',
                opacity: 'A'
            }
        };

        this.swatchesNames = {
            'html': 'HTML'
        };

        this.swatches = {
            'html': [
                {name: 'black', r: 0, g: 0, b: 0},
                {name: 'dimgray', r: 0.4117647058823529, g: 0.4117647058823529, b: 0.4117647058823529},
                {name: 'gray', r: 0.5019607843137255, g: 0.5019607843137255, b: 0.5019607843137255},
                {name: 'darkgray', r: 0.6627450980392157, g: 0.6627450980392157, b: 0.6627450980392157},
                {name: 'silver', r: 0.7529411764705882, g: 0.7529411764705882, b: 0.7529411764705882},
                {name: 'lightgrey', r: 0.8274509803921568, g: 0.8274509803921568, b: 0.8274509803921568},
                {name: 'gainsboro', r: 0.8627450980392157, g: 0.8627450980392157, b: 0.8627450980392157},
                {name: 'whitesmoke', r: 0.9607843137254902, g: 0.9607843137254902, b: 0.9607843137254902},
                {name: 'white', r: 1, g: 1, b: 1},
                {name: 'rosybrown', r: 0.7372549019607844, g: 0.5607843137254902, b: 0.5607843137254902},
                {name: 'indianred', r: 0.803921568627451, g: 0.3607843137254902, b: 0.3607843137254902},
                {name: 'brown', r: 0.6470588235294118, g: 0.16470588235294117, b: 0.16470588235294117},
                {name: 'firebrick', r: 0.6980392156862745, g: 0.13333333333333333, b: 0.13333333333333333},
                {name: 'lightcoral', r: 0.9411764705882353, g: 0.5019607843137255, b: 0.5019607843137255},
                {name: 'maroon', r: 0.5019607843137255, g: 0, b: 0},
                {name: 'darkred', r: 0.5450980392156862, g: 0, b: 0},
                {name: 'red', r: 1, g: 0, b: 0},
                {name: 'snow', r: 1, g: 0.9803921568627451, b: 0.9803921568627451},
                {name: 'salmon', r: 0.9803921568627451, g: 0.5019607843137255, b: 0.4470588235294118},
                {name: 'mistyrose', r: 1, g: 0.8941176470588236, b: 0.8823529411764706},
                {name: 'tomato', r: 1, g: 0.38823529411764707, b: 0.2784313725490196},
                {name: 'darksalmon', r: 0.9137254901960784, g: 0.5882352941176471, b: 0.47843137254901963},
                {name: 'orangered', r: 1, g: 0.27058823529411763, b: 0},
                {name: 'coral', r: 1, g: 0.4980392156862745, b: 0.3137254901960784},
                {name: 'lightsalmon', r: 1, g: 0.6274509803921569, b: 0.47843137254901963},
                {name: 'sienna', r: 0.6274509803921569, g: 0.3215686274509804, b: 0.17647058823529413},
                {name: 'seashell', r: 1, g: 0.9607843137254902, b: 0.9333333333333333},
                {name: 'chocolate', r: 0.8235294117647058, g: 0.4117647058823529, b: 0.11764705882352941},
                {name: 'saddlebrown', r: 0.5450980392156862, g: 0.27058823529411763, b: 0.07450980392156863},
                {name: 'sandybrown', r: 0.9568627450980393, g: 0.6431372549019608, b: 0.3764705882352941},
                {name: 'peachpuff', r: 1, g: 0.8549019607843137, b: 0.7254901960784313},
                {name: 'peru', r: 0.803921568627451, g: 0.5215686274509804, b: 0.24705882352941178},
                {name: 'linen', r: 0.9803921568627451, g: 0.9411764705882353, b: 0.9019607843137255},
                {name: 'darkorange', r: 1, g: 0.5490196078431373, b: 0},
                {name: 'bisque', r: 1, g: 0.8941176470588236, b: 0.7686274509803922},
                {name: 'burlywood', r: 0.8705882352941177, g: 0.7215686274509804, b: 0.5294117647058824},
                {name: 'tan', r: 0.8235294117647058, g: 0.7058823529411765, b: 0.5490196078431373},
                {name: 'antiquewhite', r: 0.9803921568627451, g: 0.9215686274509803, b: 0.8431372549019608},
                {name: 'navajowhite', r: 1, g: 0.8705882352941177, b: 0.6784313725490196},
                {name: 'blanchedalmond', r: 1, g: 0.9215686274509803, b: 0.803921568627451},
                {name: 'papayawhip', r: 1, g: 0.9372549019607843, b: 0.8352941176470589},
                {name: 'orange', r: 1, g: 0.6470588235294118, b: 0},
                {name: 'moccasin', r: 1, g: 0.8941176470588236, b: 0.7098039215686275},
                {name: 'wheat', r: 0.9607843137254902, g: 0.8705882352941177, b: 0.7019607843137254},
                {name: 'oldlace', r: 0.9921568627450981, g: 0.9607843137254902, b: 0.9019607843137255},
                {name: 'floralwhite', r: 1, g: 0.9803921568627451, b: 0.9411764705882353},
                {name: 'goldenrod', r: 0.8549019607843137, g: 0.6470588235294118, b: 0.12549019607843137},
                {name: 'darkgoldenrod', r: 0.7215686274509804, g: 0.5254901960784314, b: 0.043137254901960784},
                {name: 'cornsilk', r: 1, g: 0.9725490196078431, b: 0.8627450980392157},
                {name: 'gold', r: 1, g: 0.8431372549019608, b: 0},
                {name: 'palegoldenrod', r: 0.9333333333333333, g: 0.9098039215686274, b: 0.6666666666666666},
                {name: 'khaki', r: 0.9411764705882353, g: 0.9019607843137255, b: 0.5490196078431373},
                {name: 'lemonchiffon', r: 1, g: 0.9803921568627451, b: 0.803921568627451},
                {name: 'darkkhaki', r: 0.7411764705882353, g: 0.7176470588235294, b: 0.4196078431372549},
                {name: 'beige', r: 0.9607843137254902, g: 0.9607843137254902, b: 0.8627450980392157},
                {name: 'lightgoldenrodyellow', r: 0.9803921568627451, g: 0.9803921568627451, b: 0.8235294117647058},
                {name: 'olive', r: 0.5019607843137255, g: 0.5019607843137255, b: 0},
                {name: 'yellow', r: 1, g: 1, b: 0},
                {name: 'lightyellow', r: 1, g: 1, b: 0.8784313725490196},
                {name: 'ivory', r: 1, g: 1, b: 0.9411764705882353},
                {name: 'olivedrab', r: 0.4196078431372549, g: 0.5568627450980392, b: 0.13725490196078433},
                {name: 'yellowgreen', r: 0.6039215686274509, g: 0.803921568627451, b: 0.19607843137254902},
                {name: 'darkolivegreen', r: 0.3333333333333333, g: 0.4196078431372549, b: 0.1843137254901961},
                {name: 'greenyellow', r: 0.6784313725490196, g: 1, b: 0.1843137254901961},
                {name: 'lawngreen', r: 0.48627450980392156, g: 0.9882352941176471, b: 0},
                {name: 'chartreuse', r: 0.4980392156862745, g: 1, b: 0},
                {name: 'darkseagreen', r: 0.5607843137254902, g: 0.7372549019607844, b: 0.5607843137254902},
                {name: 'forestgreen', r: 0.13333333333333333, g: 0.5450980392156862, b: 0.13333333333333333},
                {name: 'limegreen', r: 0.19607843137254902, g: 0.803921568627451, b: 0.19607843137254902},
                {name: 'lightgreen', r: 0.5647058823529412, g: 0.9333333333333333, b: 0.5647058823529412},
                {name: 'palegreen', r: 0.596078431372549, g: 0.984313725490196, b: 0.596078431372549},
                {name: 'darkgreen', r: 0, g: 0.39215686274509803, b: 0},
                {name: 'green', r: 0, g: 0.5019607843137255, b: 0},
                {name: 'lime', r: 0, g: 1, b: 0},
                {name: 'honeydew', r: 0.9411764705882353, g: 1, b: 0.9411764705882353},
                {name: 'mediumseagreen', r: 0.23529411764705882, g: 0.7019607843137254, b: 0.44313725490196076},
                {name: 'seagreen', r: 0.1803921568627451, g: 0.5450980392156862, b: 0.3411764705882353},
                {name: 'springgreen', r: 0, g: 1, b: 0.4980392156862745},
                {name: 'mintcream', r: 0.9607843137254902, g: 1, b: 0.9803921568627451},
                {name: 'mediumspringgreen', r: 0, g: 0.9803921568627451, b: 0.6039215686274509},
                {name: 'mediumaquamarine', r: 0.4, g: 0.803921568627451, b: 0.6666666666666666},
                {name: 'aquamarine', r: 0.4980392156862745, g: 1, b: 0.8313725490196079},
                {name: 'turquoise', r: 0.25098039215686274, g: 0.8784313725490196, b: 0.8156862745098039},
                {name: 'lightseagreen', r: 0.12549019607843137, g: 0.6980392156862745, b: 0.6666666666666666},
                {name: 'mediumturquoise', r: 0.2823529411764706, g: 0.8196078431372549, b: 0.8},
                {name: 'darkslategray', r: 0.1843137254901961, g: 0.30980392156862746, b: 0.30980392156862746},
                {name: 'paleturquoise', r: 0.6862745098039216, g: 0.9333333333333333, b: 0.9333333333333333},
                {name: 'teal', r: 0, g: 0.5019607843137255, b: 0.5019607843137255},
                {name: 'darkcyan', r: 0, g: 0.5450980392156862, b: 0.5450980392156862},
                {name: 'darkturquoise', r: 0, g: 0.807843137254902, b: 0.8196078431372549},
                {name: 'aqua', r: 0, g: 1, b: 1},
                {name: 'cyan', r: 0, g: 1, b: 1},
                {name: 'lightcyan', r: 0.8784313725490196, g: 1, b: 1},
                {name: 'azure', r: 0.9411764705882353, g: 1, b: 1},
                {name: 'cadetblue', r: 0.37254901960784315, g: 0.6196078431372549, b: 0.6274509803921569},
                {name: 'powderblue', r: 0.6901960784313725, g: 0.8784313725490196, b: 0.9019607843137255},
                {name: 'lightblue', r: 0.6784313725490196, g: 0.8470588235294118, b: 0.9019607843137255},
                {name: 'deepskyblue', r: 0, g: 0.7490196078431373, b: 1},
                {name: 'skyblue', r: 0.5294117647058824, g: 0.807843137254902, b: 0.9215686274509803},
                {name: 'lightskyblue', r: 0.5294117647058824, g: 0.807843137254902, b: 0.9803921568627451},
                {name: 'steelblue', r: 0.27450980392156865, g: 0.5098039215686274, b: 0.7058823529411765},
                {name: 'aliceblue', r: 0.9411764705882353, g: 0.9725490196078431, b: 1},
                {name: 'dodgerblue', r: 0.11764705882352941, g: 0.5647058823529412, b: 1},
                {name: 'slategray', r: 0.4392156862745098, g: 0.5019607843137255, b: 0.5647058823529412},
                {name: 'lightslategray', r: 0.4666666666666667, g: 0.5333333333333333, b: 0.6},
                {name: 'lightsteelblue', r: 0.6901960784313725, g: 0.7686274509803922, b: 0.8705882352941177},
                {name: 'cornflowerblue', r: 0.39215686274509803, g: 0.5843137254901961, b: 0.9294117647058824},
                {name: 'royalblue', r: 0.2549019607843137, g: 0.4117647058823529, b: 0.8823529411764706},
                {name: 'midnightblue', r: 0.09803921568627451, g: 0.09803921568627451, b: 0.4392156862745098},
                {name: 'lavender', r: 0.9019607843137255, g: 0.9019607843137255, b: 0.9803921568627451},
                {name: 'navy', r: 0, g: 0, b: 0.5019607843137255},
                {name: 'darkblue', r: 0, g: 0, b: 0.5450980392156862},
                {name: 'mediumblue', r: 0, g: 0, b: 0.803921568627451},
                {name: 'blue', r: 0, g: 0, b: 1},
                {name: 'ghostwhite', r: 0.9725490196078431, g: 0.9725490196078431, b: 1},
                {name: 'darkslateblue', r: 0.2823529411764706, g: 0.23921568627450981, b: 0.5450980392156862},
                {name: 'slateblue', r: 0.41568627450980394, g: 0.35294117647058826, b: 0.803921568627451},
                {name: 'mediumslateblue', r: 0.4823529411764706, g: 0.40784313725490196, b: 0.9333333333333333},
                {name: 'mediumpurple', r: 0.5764705882352941, g: 0.4392156862745098, b: 0.8588235294117647},
                {name: 'blueviolet', r: 0.5411764705882353, g: 0.16862745098039217, b: 0.8862745098039215},
                {name: 'indigo', r: 0.29411764705882354, g: 0, b: 0.5098039215686274},
                {name: 'darkorchid', r: 0.6, g: 0.19607843137254902, b: 0.8},
                {name: 'darkviolet', r: 0.5803921568627451, g: 0, b: 0.8274509803921568},
                {name: 'mediumorchid', r: 0.7294117647058823, g: 0.3333333333333333, b: 0.8274509803921568},
                {name: 'thistle', r: 0.8470588235294118, g: 0.7490196078431373, b: 0.8470588235294118},
                {name: 'plum', r: 0.8666666666666667, g: 0.6274509803921569, b: 0.8666666666666667},
                {name: 'violet', r: 0.9333333333333333, g: 0.5098039215686274, b: 0.9333333333333333},
                {name: 'purple', r: 0.5019607843137255, g: 0, b: 0.5019607843137255},
                {name: 'darkmagenta', r: 0.5450980392156862, g: 0, b: 0.5450980392156862},
                {name: 'magenta', r: 1, g: 0, b: 1},
                {name: 'fuchsia', r: 1, g: 0, b: 1},
                {name: 'orchid', r: 0.8549019607843137, g: 0.4392156862745098, b: 0.8392156862745098},
                {name: 'mediumvioletred', r: 0.7803921568627451, g: 0.08235294117647059, b: 0.5215686274509804},
                {name: 'deeppink', r: 1, g: 0.0784313725490196, b: 0.5764705882352941},
                {name: 'hotpink', r: 1, g: 0.4117647058823529, b: 0.7058823529411765},
                {name: 'palevioletred', r: 0.8588235294117647, g: 0.4392156862745098, b: 0.5764705882352941},
                {name: 'lavenderblush', r: 1, g: 0.9411764705882353, b: 0.9607843137254902},
                {name: 'crimson', r: 0.8627450980392157, g: 0.0784313725490196, b: 0.23529411764705882},
                {name: 'pink', r: 1, g: 0.7529411764705882, b: 0.796078431372549},
                {name: 'lightpink', r: 1, g: 0.7137254901960784, b: 0.7568627450980392}
            ]
        };

        function writeHsl(color, withAlpha) {
            const {h, s, l} = color.getHSL();
            const channels = `${h * 360},${s * 100}%,${l * 100}%`;
            return withAlpha ? `hsla(${channels},${color.getAlpha()})` : `hsl(${channels})`;
        }

        this.writers = {
            '#HEX': function (color, that) {
                return that._formatColor('#rxgxbx', color);
            }
            , '#HEX3': function (color, that) {
                var hex3 = registry.writers.HEX3(color);
                return hex3 === false ? false : '#' + hex3;
            }
            , 'HEX': function (color, that) {
                return that._formatColor('rxgxbx', color);
            }
            , 'HEX3': function (color, that) {
                var rgb = color.getRGB(),
                    r = Math.round(rgb.r * 255),
                    g = Math.round(rgb.g * 255),
                    b = Math.round(rgb.b * 255);

                if (((r >>> 4) === (r &= 0xf))
                    && ((g >>> 4) === (g &= 0xf))
                    && ((b >>> 4) === (b &= 0xf))) {
                    return r.toString(16) + g.toString(16) + b.toString(16);
                }
                return false;
            }
            , '#HEXA': function (color, that) {
                return that._formatColor('#rxgxbxax', color);
            }
            , '#HEXA4': function (color, that) {
                var hexa4 = registry.writers.HEXA4(color, that);
                return hexa4 === false ? false : '#' + hexa4;
            }
            , 'HEXA': function (color, that) {
                return that._formatColor('rxgxbxax', color);
            }
            , 'HEXA4': function (color, that) {
                var a = Math.round(color.getAlpha() * 255);

                if ((a >>> 4) === (a &= 0xf)) {
                    const rgb = registry.writers.HEX3(color, that);
                    return rgb === false ? false : rgb + a.toString(16);
                }
                return false;
            }
            , 'RGB': function (color, that) {
                return color.getAlpha() >= 1
                    ? that._formatColor('rgb(rd,gd,bd)', color)
                    : false;
            }
            , 'RGBA': function (color, that) {
                return that._formatColor('rgba(rd,gd,bd,af)', color);
            }
            , 'RGB%': function (color, that) {
                return color.getAlpha() >= 1
                    ? that._formatColor('rgb(rp%,gp%,bp%)', color)
                    : false;
            }
            , 'RGBA%': function (color, that) {
                return that._formatColor('rgba(rp%,gp%,bp%,af)', color);
            }
            , 'HSL': function (color) {
                return color.getAlpha() >= 1 ? writeHsl(color, false) : false;
            }
            , 'HSLA': function (color) {
                return writeHsl(color, true);
            }
            , 'HSL%': function (color) {
                return color.getAlpha() >= 1 ? writeHsl(color, false) : false;
            }
            , 'HSLA%': function (color) {
                return writeHsl(color, true);
            }
            , 'NAME': function (color, that) {
                return that._closestName(color);
            }
            , 'EXACT': function (color, that) {
                return that._exactName(color);
            }
        };

        this.parsers = {
            '': function (color) {
                if (color === '') {
                    return new registry.Color();
                }
            }
            , 'NAME': function (color, that) {
                var c = that._getSwatch((color).trim());
                if (c) {
                    return new registry.Color(c.r, c.g, c.b);
                }
            }
            , 'RGBA': function (color) {
                var m = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*(\d+(?:\.\d+)?)\s*)?\)$/.exec(color);
                if (m) {
                    return new registry.Color(
                        m[1] / 255,
                        m[2] / 255,
                        m[3] / 255,
                        parseFloat(m[4])
                    );
                }
            }
            , 'RGBA%': function (color) {
                var m = /^rgba?\(\s*(\d+(?:\.\d+)?)\%\s*,\s*(\d+(?:\.\d+)?)\%\s*,\s*(\d+(?:\.\d+)?)\%\s*(?:,\s*(\d+(?:\.\d+)?)\s*)?\)$/.exec(color);
                if (m) {
                    return new registry.Color(
                        m[1] / 100,
                        m[2] / 100,
                        m[3] / 100,
                        m[4] / 100
                    );
                }
            }
            , 'HSLA': function (color) {
                const css = /^hsla?\(\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*((?:\d+(?:\.\d+)?|\.\d+))%\s*,\s*((?:\d+(?:\.\d+)?|\.\d+))%\s*(?:,\s*((?:\d+(?:\.\d+)?|\.\d+))(%?)\s*)?\)$/.exec(color);
                if (css) {
                    const degrees = ((Number(css[1]) % 360) + 360) % 360;
                    const alpha = css[4] === undefined ? 1 : Number(css[4]) / (css[5] ? 100 : 1);
                    return new registry.Color().setHSL(degrees / 360, css[2] / 100, css[3] / 100).setAlpha(alpha);
                }

                // Keep accepting the legacy format with all three channels on a 0–255 scale.
                var m = /^hsla?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*(\d+(?:\.\d+)?)\s*)?\)$/.exec(color);
                if (m) {
                    return (new registry.Color()).setHSL(
                        m[1] / 255,
                        m[2] / 255,
                        m[3] / 255).setAlpha(m[4] === undefined ? 1 : Number(m[4]));
                }
            }
            , 'HSLA%': function (color) {
                var m = /^hsla?\(\s*(\d+(?:\.\d+)?)\%\s*,\s*(\d+(?:\.\d+)?)\%\s*,\s*(\d+(?:\.\d+)?)\%\s*(?:,\s*(\d+(?:\.\d+)?)\s*)?\)$/.exec(color);
                if (m) {
                    return (new registry.Color()).setHSL(
                        m[1] / 100,
                        m[2] / 100,
                        m[3] / 100).setAlpha(m[4] === undefined ? 1 : m[4] / 100);
                }
            }
            , '#HEX': function (color) {
                var m = /^#([a-fA-F0-9]{2})([a-fA-F0-9]{2})([a-fA-F0-9]{2})$/.exec(color);
                if (m) {
                    return new registry.Color(
                        parseInt(m[1], 16) / 255,
                        parseInt(m[2], 16) / 255,
                        parseInt(m[3], 16) / 255
                    );
                }
            }
            , '#HEX3': function (color) {
                var m = /^#([a-fA-F0-9])([a-fA-F0-9])([a-fA-F0-9])$/.exec(color);
                if (m) {
                    return new registry.Color(
                        parseInt(String(m[1]) + m[1], 16) / 255,
                        parseInt(String(m[2]) + m[2], 16) / 255,
                        parseInt(String(m[3]) + m[3], 16) / 255
                    );
                }
            }
            , 'HEX': function (color) {
                var m = /^([a-fA-F0-9]{2})([a-fA-F0-9]{2})([a-fA-F0-9]{2})$/.exec(color);
                if (m) {
                    return new registry.Color(
                        parseInt(m[1], 16) / 255,
                        parseInt(m[2], 16) / 255,
                        parseInt(m[3], 16) / 255
                    );
                }
            }
            , 'HEX3': function (color) {
                var m = /^([a-fA-F0-9])([a-fA-F0-9])([a-fA-F0-9])$/.exec(color);
                if (m) {
                    return new registry.Color(
                        parseInt(String(m[1]) + m[1], 16) / 255,
                        parseInt(String(m[2]) + m[2], 16) / 255,
                        parseInt(String(m[3]) + m[3], 16) / 255
                    );
                }
            }
            , '#HEXA': function (color) {
                var m = /^#([a-fA-F0-9]{2})([a-fA-F0-9]{2})([a-fA-F0-9]{2})([a-fA-F0-9]{2})$/.exec(color);
                if (m) {
                    return new registry.Color(
                        parseInt(m[1], 16) / 255,
                        parseInt(m[2], 16) / 255,
                        parseInt(m[3], 16) / 255,
                        parseInt(m[4], 16) / 255
                    );
                }
            }
            , '#HEXA4': function (color) {
                var m = /^#([a-fA-F0-9])([a-fA-F0-9])([a-fA-F0-9])([a-fA-F0-9])$/.exec(color);
                if (m) {
                    return new registry.Color(
                        parseInt(String(m[1]) + m[1], 16) / 255,
                        parseInt(String(m[2]) + m[2], 16) / 255,
                        parseInt(String(m[3]) + m[3], 16) / 255,
                        parseInt(String(m[4]) + m[4], 16) / 255
                    );
                }
            }
            , 'HEXA': function (color) {
                var m = /^([a-fA-F0-9]{2})([a-fA-F0-9]{2})([a-fA-F0-9]{2})([a-fA-F0-9]{2})$/.exec(color);
                if (m) {
                    return new registry.Color(
                        parseInt(m[1], 16) / 255,
                        parseInt(m[2], 16) / 255,
                        parseInt(m[3], 16) / 255,
                        parseInt(m[4], 16) / 255
                    );
                }
            }
            , 'HEXA4': function (color) {
                var m = /^([a-fA-F0-9])([a-fA-F0-9])([a-fA-F0-9])([a-fA-F0-9])$/.exec(color);
                if (m) {
                    return new registry.Color(
                        parseInt(String(m[1]) + m[1], 16) / 255,
                        parseInt(String(m[2]) + m[2], 16) / 255,
                        parseInt(String(m[3]) + m[3], 16) / 255,
                        parseInt(String(m[4]) + m[4], 16) / 255
                    );
                }
            }
        };

        this.partslists = {
            'full': ['header', 'map', 'bar', 'hex', 'hsv', 'rgb', 'alpha', 'lab', 'cmyk', 'preview', 'swatches', 'footer'],
            'popup': ['map', 'bar', 'hex', 'hsv', 'rgb', 'alpha', 'preview', 'footer'],
            'draggable': ['header', 'map', 'bar', 'hex', 'hsv', 'rgb', 'alpha', 'preview', 'footer'],
            'inline': ['map', 'bar', 'hex', 'hsv', 'rgb', 'alpha', 'preview']
        };

        this.limits = {
            'websafe': function (color) {
                color.limit(6);
            },
            'nibble': function (color) {
                color.limit(16);
            },
            'binary': function (color) {
                color.limit(2);
            },
            'name': function (color, that) {
                var swatch = that._getSwatch(that._closestName(color));
                color.setRGB(swatch.r, swatch.g, swatch.b);
            }
        };

        this.parts = {
            header: function (inst) {
                this.init = () => inst.shell.header();
            },

            map: function (inst) {
                var that = this,
                    part = null,
                    pointer, width, height, layers = {},
                    _updateDrag, _keydown, _html;

                _updateDrag = function (point, previousPoint) {
                    if (previousPoint && point.pageX === previousPoint.pageX && point.pageY === previousPoint.pageY) return;

                    var offset = layers.p.offset(),
                        x = point.pageX - offset.left,
                        y = point.pageY - offset.top;

                    x = Math.max(0, Math.min(x / width, 1));
                    y = Math.max(0, Math.min(y / height, 1));

                    // interpret values
                    switch (inst.mode) {
                        case 'h':
                            inst.color.setHSV(null, x, 1 - y);
                            break;

                        case 's':
                        case 'a':
                            inst.color.setHSV(x, null, 1 - y);
                            break;

                        case 'v':
                            inst.color.setHSV(x, 1 - y, null);
                            break;

                        case 'r':
                            inst.color.setRGB(null, 1 - y, x);
                            break;

                        case 'g':
                            inst.color.setRGB(1 - y, null, x);
                            break;

                        case 'b':
                            inst.color.setRGB(x, 1 - y, null);
                            break;
                    }

                    inst._change(false);
                };

                _keydown = function (event) {
                    var x_channel_map = {
                            'h': 's',
                            's': 'h',
                            'v': 'h',
                            'r': 'b',
                            'g': 'b',
                            'b': 'r',
                            'a': 'h'
                        },
                        x_change = {
                            37: -1,
                            39: 1,
                        },
                        y_channel_map = {
                            'h': 'v',
                            's': 'v',
                            'v': 's',
                            'r': 'g',
                            'g': 'r',
                            'b': 'g',
                            'a': 'v'
                        },
                        y_change = {
                            38: 1,
                            40: -1
                        },
                        set = {
                            35: 0,
                            36: 1
                        },
                        change, value;

                    if (typeof x_change[event.which] !== 'undefined') {
                        event.preventDefault();
                        value = inst.color.getChannel(x_channel_map[inst.mode]) * width;
                        change = x_change[event.which];
                        if (event.shiftKey) {
                            change *= 10;
                        } else if (event.ctrlKey || event.metaKey) {
                            change *= width;
                        }
                        inst.color.setChannel(x_channel_map[inst.mode], (value + change) / width);
                        inst._change(false);
                    } else if (typeof y_change[event.which] !== 'undefined') {
                        event.preventDefault();
                        value = inst.color.getChannel(y_channel_map[inst.mode]) * height;
                        change = y_change[event.which];
                        if (event.shiftKey) {
                            change *= 10;
                        } else if (event.ctrlKey || event.metaKey) {
                            change *= height;
                        }
                        inst.color.setChannel(y_channel_map[inst.mode], (value + change) / height);
                        inst._change(false);
                    } else if (typeof set[event.which] !== 'undefined') {
                        event.preventDefault();
                        inst.color.setChannel(x_channel_map[inst.mode], 1 - set[event.which]);
                        inst.color.setChannel(y_channel_map[inst.mode], set[event.which]);
                        inst._change(false);
                    }
                };

                _html = function () {
                    var html = '<div class="ui-colorpicker-map ui-colorpicker-map-' + (inst.options.part.map.size || 256) + ' ui-colorpicker-border" tabindex="0">'
                        + '<span class="ui-colorpicker-map-layer-1">&nbsp;</span>'
                        + '<span class="ui-colorpicker-map-layer-2">&nbsp;</span>'
                        + (inst.options.alpha ? '<span class="ui-colorpicker-map-layer-alpha">&nbsp;</span>' : '')
                        + '<span class="ui-colorpicker-map-layer-pointer"><span class="ui-colorpicker-map-pointer"></span></span></div>';
                    return html;
                };

                this.init = function () {
                    part = nodes(_html()).appendTo(nodes('.ui-colorpicker-map-container', inst.dialog));

                    part.on('keydown', _keydown);

                    // cache
                    layers[1] = nodes('.ui-colorpicker-map-layer-1', part);
                    layers[2] = nodes('.ui-colorpicker-map-layer-2', part);
                    layers.a = nodes('.ui-colorpicker-map-layer-alpha', part);
                    layers.p = nodes('.ui-colorpicker-map-layer-pointer', part);
                    width = layers.p.width();
                    height = layers.p.height();
                    bindColorDrag(inst, part, layers.p, width, height, _updateDrag);

                    pointer = nodes('.ui-colorpicker-map-pointer', part);
                };

                this.update = function () {
                    var step = ((inst.options.part.map.size || 256) * 65 / 64);

                    switch (inst.mode) {
                        case 'h':
                            layers[1].css({'background-position': '0 0', 'opacity': ''}).show();
                            layers[2].hide();
                            break;

                        case 's':
                        case 'a':
                            layers[1].css({'background-position': '0 ' + (-step) + 'px', 'opacity': ''}).show();
                            layers[2].css({'background-position': '0 ' + (-step * 2) + 'px', 'opacity': ''}).show();
                            break;

                        case 'v':
                            part.css('background-color', 'black');
                            layers[1].css({'background-position': '0 ' + (-step * 3) + 'px', 'opacity': ''}).show();
                            layers[2].hide();
                            break;

                        case 'r':
                            layers[1].css({'background-position': '0 ' + (-step * 4) + 'px', 'opacity': ''}).show();
                            layers[2].css({'background-position': '0 ' + (-step * 5) + 'px', 'opacity': ''}).show();
                            break;

                        case 'g':
                            layers[1].css({'background-position': '0 ' + (-step * 6) + 'px', 'opacity': ''}).show();
                            layers[2].css({'background-position': '0 ' + (-step * 7) + 'px', 'opacity': ''}).show();
                            break;

                        case 'b':
                            layers[1].css({'background-position': '0 ' + (-step * 8) + 'px', 'opacity': ''}).show();
                            layers[2].css({'background-position': '0 ' + (-step * 9) + 'px', 'opacity': ''}).show();
                            break;
                    }

                    that.repaint();
                };

                this.repaint = function () {
                    var x = 0,
                        y = 0;

                    switch (inst.mode) {
                        case 'h':
                            var hsv = inst.color.getHSV();
                            x = hsv.s * width;
                            y = (1 - hsv.v) * width;
                            part.css('background-color', inst.color.copy().setHSV(null, 1, 1).toCSS());
                            break;

                        case 's':
                        case 'a':
                            var hsv = inst.color.getHSV();
                            x = hsv.h * width;
                            y = (1 - hsv.v) * width;
                            layers[2].css('opacity', 1 - hsv.s);
                            break;

                        case 'v':
                            var hsv = inst.color.getHSV();
                            x = hsv.h * width;
                            y = (1 - hsv.s) * width;
                            layers[1].css('opacity', hsv.v);
                            break;

                        case 'r':
                            var rgb = inst.color.getRGB();
                            x = rgb.b * width;
                            y = (1 - rgb.g) * width;
                            layers[2].css('opacity', rgb.r);
                            break;

                        case 'g':
                            var rgb = inst.color.getRGB();
                            x = rgb.b * width;
                            y = (1 - rgb.r) * width;
                            layers[2].css('opacity', rgb.g);
                            break;

                        case 'b':
                            var rgb = inst.color.getRGB();
                            x = rgb.r * width;
                            y = (1 - rgb.g) * width;
                            layers[2].css('opacity', rgb.b);
                            break;
                    }

                    if (inst.options.alpha) {
                        layers.a.css('opacity', 1 - inst.color.getAlpha());
                    }

                    pointer.css({
                        'left': x - 7,
                        'top': y - 7
                    });
                };

                this.disable = function (disable) {
                    part[disable ? 'off' : 'on']('keydown', _keydown);
                };
            },

            bar: function (inst) {
                var that = this,
                    part = null,
                    pointer, width, height, layers = {},
                    _updateDrag, _keydown, _html;

                _updateDrag = function (point, previousPoint) {
                    if (previousPoint && point.pageY === previousPoint.pageY) return;

                    var offset = layers.p.offset(),
                        y = point.pageY - offset.top;

                    y = Math.max(0, Math.min(y / height, 1));

                    // interpret values
                    switch (inst.mode) {
                        case 'h':
                            inst.color.setHSV(1 - y, null, null);
                            break;

                        case 's':
                            inst.color.setHSV(null, 1 - y, null);
                            break;

                        case 'v':
                            inst.color.setHSV(null, null, 1 - y);
                            break;

                        case 'r':
                            inst.color.setRGB(1 - y, null, null);
                            break;

                        case 'g':
                            inst.color.setRGB(null, 1 - y, null);
                            break;

                        case 'b':
                            inst.color.setRGB(null, null, 1 - y);
                            break;

                        case 'a':
                            inst.color.setAlpha(1 - y);
                            break;
                    }

                    inst._change(false);
                };

                _keydown = function (event) {
                    var steps = {
                            38: 1,
                            40: -1,
                            33: 10,
                            34: -10
                        },
                        set = {
                            35: 0,
                            36: 1
                        },
                        step, value;

                    if (typeof steps[event.which] !== 'undefined') {
                        event.preventDefault();
                        value = inst.color.getChannel(inst.mode) * height;
                        step = steps[event.which];
                        if (event.shiftKey) {
                            step *= 10;
                        } else if (event.ctrlKey || event.metaKey) {
                            step *= height;
                        }
                        inst.color.setChannel(inst.mode, (value + step) / height);
                        inst._change(false);
                    } else if (typeof set[event.which] !== 'undefined') {
                        event.preventDefault();
                        inst.color.setChannel(inst.mode, set[event.which]);
                        inst._change(false);
                    }
                };

                _html = function () {
                    var html = '<div class="ui-colorpicker-bar ui-colorpicker-bar-' + (inst.options.part.bar.size || 256) + '  ui-colorpicker-border" tabindex="0">'
                        + '<span class="ui-colorpicker-bar-layer-1">&nbsp;</span>'
                        + '<span class="ui-colorpicker-bar-layer-2">&nbsp;</span>'
                        + '<span class="ui-colorpicker-bar-layer-3">&nbsp;</span>'
                        + '<span class="ui-colorpicker-bar-layer-4">&nbsp;</span>';

                    if (inst.options.alpha) {
                        html += '<span class="ui-colorpicker-bar-layer-alpha">&nbsp;</span>'
                            + '<span class="ui-colorpicker-bar-layer-alphabar">&nbsp;</span>';
                    }

                    html += '<span class="ui-colorpicker-bar-layer-pointer"><span class="ui-colorpicker-bar-pointer"></span></span></div>';

                    return html;
                };

                this.init = function () {
                    part = nodes(_html()).appendTo(nodes('.ui-colorpicker-bar-container', inst.dialog));

                    part.on('keydown', _keydown);

                    // cache
                    layers[1] = nodes('.ui-colorpicker-bar-layer-1', part);
                    layers[2] = nodes('.ui-colorpicker-bar-layer-2', part);
                    layers[3] = nodes('.ui-colorpicker-bar-layer-3', part);
                    layers[4] = nodes('.ui-colorpicker-bar-layer-4', part);
                    layers.a = nodes('.ui-colorpicker-bar-layer-alpha', part);
                    layers.ab = nodes('.ui-colorpicker-bar-layer-alphabar', part);
                    layers.p = nodes('.ui-colorpicker-bar-layer-pointer', part);
                    width = layers.p.width();
                    height = layers.p.height();
                    bindColorDrag(inst, part, layers.p, width, height, _updateDrag);

                    pointer = nodes('.ui-colorpicker-bar-pointer', part);
                };

                this.update = function () {
                    var step = ((inst.options.part.bar.size || 256) * 65 / 64);

                    switch (inst.mode) {
                        case 'h':
                        case 's':
                        case 'v':
                        case 'r':
                        case 'g':
                        case 'b':
                            layers.a.show();
                            layers.ab.hide();
                            break;

                        case 'a':
                            layers.a.hide();
                            layers.ab.show();
                            break;
                    }

                    switch (inst.mode) {
                        case 'h':
                            layers[1].css({'background-position': '0 0', 'opacity': ''}).show();
                            layers[2].hide();
                            layers[3].hide();
                            layers[4].hide();
                            break;

                        case 's':
                            layers[1].css({'background-position': '0 ' + (-step) + 'px', 'opacity': ''}).show();
                            layers[2].css({'background-position': '0 ' + (-step * 2) + 'px', 'opacity': ''}).show();
                            layers[3].hide();
                            layers[4].hide();
                            break;

                        case 'v':
                            layers[1].css({'background-position': '0 ' + (-step * 2) + 'px', 'opacity': ''}).show();
                            layers[2].hide();
                            layers[3].hide();
                            layers[4].hide();
                            break;

                        case 'r':
                            layers[1].css({'background-position': '0 ' + (-step * 6) + 'px', 'opacity': ''}).show();
                            layers[2].css({'background-position': '0 ' + (-step * 5) + 'px', 'opacity': ''}).show();
                            layers[3].css({'background-position': '0 ' + (-step * 3) + 'px', 'opacity': ''}).show();
                            layers[4].css({'background-position': '0 ' + (-step * 4) + 'px', 'opacity': ''}).show();
                            break;

                        case 'g':
                            layers[1].css({'background-position': '0 ' + (-step * 10) + 'px', 'opacity': ''}).show();
                            layers[2].css({'background-position': '0 ' + (-step * 9) + 'px', 'opacity': ''}).show();
                            layers[3].css({'background-position': '0 ' + (-step * 7) + 'px', 'opacity': ''}).show();
                            layers[4].css({'background-position': '0 ' + (-step * 8) + 'px', 'opacity': ''}).show();
                            break;

                        case 'b':
                            layers[1].css({'background-position': '0 ' + (-step * 14) + 'px', 'opacity': ''}).show();
                            layers[2].css({'background-position': '0 ' + (-step * 13) + 'px', 'opacity': ''}).show();
                            layers[3].css({'background-position': '0 ' + (-step * 11) + 'px', 'opacity': ''}).show();
                            layers[4].css({'background-position': '0 ' + (-step * 12) + 'px', 'opacity': ''}).show();
                            break;

                        case 'a':
                            layers[1].hide();
                            layers[2].hide();
                            layers[3].hide();
                            layers[4].hide();
                            break;
                    }

                    that.repaint();
                };

                this.repaint = function () {
                    var y = 0;

                    switch (inst.mode) {
                        case 'h':
                            y = (1 - inst.color.getHSV().h) * height;
                            break;

                        case 's':
                            var hsv = inst.color.getHSV();
                            y = (1 - hsv.s) * height;
                            layers[2].css('opacity', 1 - hsv.v);
                            part.css('background-color', inst.color.copy().setHSV(null, 1, null).toCSS());
                            break;

                        case 'v':
                            y = (1 - inst.color.getHSV().v) * height;
                            part.css('background-color', inst.color.copy().setHSV(null, null, 1).toCSS());
                            break;

                        case 'r':
                            var rgb = inst.color.getRGB();
                            y = (1 - rgb.r) * height;
                            layers[2].css('opacity', Math.max(0, (rgb.b - rgb.g)));
                            layers[3].css('opacity', Math.max(0, (rgb.g - rgb.b)));
                            layers[4].css('opacity', Math.min(rgb.b, rgb.g));
                            break;

                        case 'g':
                            var rgb = inst.color.getRGB();
                            y = (1 - rgb.g) * height;
                            layers[2].css('opacity', Math.max(0, (rgb.b - rgb.r)));
                            layers[3].css('opacity', Math.max(0, (rgb.r - rgb.b)));
                            layers[4].css('opacity', Math.min(rgb.r, rgb.b));
                            break;

                        case 'b':
                            var rgb = inst.color.getRGB();
                            y = (1 - rgb.b) * height;
                            layers[2].css('opacity', Math.max(0, (rgb.r - rgb.g)));
                            layers[3].css('opacity', Math.max(0, (rgb.g - rgb.r)));
                            layers[4].css('opacity', Math.min(rgb.r, rgb.g));
                            break;

                        case 'a':
                            y = (1 - inst.color.getAlpha()) * height;
                            part.css('background-color', inst.color.copy().toCSS());
                            break;
                    }

                    if (inst.mode !== 'a') {
                        layers.a.css('opacity', 1 - inst.color.getAlpha());
                    }

                    pointer.css('top', y - 3);
                };

                this.disable = function (disable) {
                    part[disable ? 'off' : 'on']('keydown', _keydown);
                };
            },

            preview: function (inst) {
                var that = this,
                    part = null,
                    both,
                    initial, initial_alpha,
                    current, current_alpha,
                    _html,
                    onclick = function () {
                        inst.color = inst.currentColor.copy();
                        inst._change();
                    };

                _html = function () {
                    return '<div class="ui-colorpicker-preview ui-colorpicker-border">'
                        + '<div class="ui-colorpicker-preview-initial"><div class="ui-colorpicker-preview-initial-alpha"></div></div>'
                        + '<div class="ui-colorpicker-preview-current"><div class="ui-colorpicker-preview-current-alpha"></div></div>'
                        + '</div>';
                };

                this.init = function () {
                    part = nodes(_html()).appendTo(nodes('.ui-colorpicker-preview-container', inst.dialog));

                    nodes('.ui-colorpicker-preview-initial', part).on('click', onclick);

                    // cache
                    initial = nodes('.ui-colorpicker-preview-initial', part);
                    initial_alpha = nodes('.ui-colorpicker-preview-initial-alpha', part);
                    current = nodes('.ui-colorpicker-preview-current', part);
                    current_alpha = nodes('.ui-colorpicker-preview-current-alpha', part);
                    both = nodes('.ui-colorpicker-preview-initial-alpha, .ui-colorpicker-preview-current-alpha', part);
                };

                this.update = function () {
                    both[inst.options.alpha ? 'show' : 'hide']();

                    this.repaint();
                };

                this.repaint = function () {
                    initial.css('background-color', inst.currentColor.set ? inst.currentColor.toCSS() : '').attr('title', inst.currentColor.set ? inst.currentColor.toCSS() : '');
                    initial_alpha.css('opacity', 1 - inst.currentColor.getAlpha());
                    current.css('background-color', inst.color.set ? inst.color.toCSS() : '').attr('title', inst.color.set ? inst.color.toCSS() : '');
                    current_alpha.css('opacity', 1 - inst.color.getAlpha());
                };

                this.disable = function (disable) {
                    nodes('.ui-colorpicker-preview-initial', part)[disable ? 'off' : 'on']('click', onclick);
                };
            },

            hsv: function (inst) {
                var that = this,
                    part = null,
                    inputs = {},
                    _html;

                _html = function () {
                    var html = '';

                    if (inst.options.hsv) {
                        const modeId = 'colorpicker-mode-' + inst.colorpicker_index;
                        html += '<div class="ui-colorpicker-hsv-h"><input class="ui-colorpicker-mode" type="radio" value="h" id="' + modeId + '-h"/><label for="' + modeId + '-h">'
                            + inst._getRegional('hsvH')
                            + '</label><input class="ui-colorpicker-number" type="number" min="0" max="360" size="10"/><span class="ui-colorpicker-unit">&deg;</span></div>'
                            + '<div class="ui-colorpicker-hsv-s"><input class="ui-colorpicker-mode" type="radio" value="s" id="' + modeId + '-s"/><label for="' + modeId + '-s">'
                            + inst._getRegional('hsvS')
                            + '</label><input class="ui-colorpicker-number" type="number" min="0" max="100" size="10"/><span class="ui-colorpicker-unit">%</span></div>'
                            + '<div class="ui-colorpicker-hsv-v"><input class="ui-colorpicker-mode" type="radio" value="v" id="' + modeId + '-v"/><label for="' + modeId + '-v">'
                            + inst._getRegional('hsvV')
                            + '</label><input class="ui-colorpicker-number" type="number" min="0" max="100" size="10"/><span class="ui-colorpicker-unit">%</span></div>';
                    }

                    return '<div class="ui-colorpicker-hsv">' + html + '</div>';
                };

                this.init = function () {
                    part = nodes(_html()).appendTo(nodes('.ui-colorpicker-hsv-container', inst.dialog));

                    nodes('.ui-colorpicker-mode', part).click(function () {
                        inst.mode = nodes(this).val();
                        inst._updateAllParts();
                    });

                    inputs.h = nodes('.ui-colorpicker-hsv-h .ui-colorpicker-number', part);
                    inputs.s = nodes('.ui-colorpicker-hsv-s .ui-colorpicker-number', part);
                    inputs.v = nodes('.ui-colorpicker-hsv-v .ui-colorpicker-number', part);

                    nodes('.ui-colorpicker-number', part).on('input change keyup', function () {
                        inst.color.setHSV(
                            inputs.h.val() / 360,
                            inputs.s.val() / 100,
                            inputs.v.val() / 100
                        );
                        inst._change();
                    });
                };

                this.repaint = function () {
                    var hsv = inst.color.getHSV();
                    inputs.h.val(Math.round(hsv.h * 360));
                    inputs.s.val(Math.round(hsv.s * 100));
                    inputs.v.val(Math.round(hsv.v * 100));
                };

                this.update = function () {
                    nodes('.ui-colorpicker-mode', part).each(function () {
                        var $this = nodes(this);
                        $this.prop('checked', $this.val() === inst.mode);
                    });
                    this.repaint();
                };

                this.disable = function (disable) {
                    nodes(':input', part).prop('disabled', disable);
                };
            },

            rgb: function (inst) {
                var that = this,
                    part = null,
                    inputs = {},
                    _html;

                _html = function () {
                    var html = '';

                    if (inst.options.rgb) {
                        const modeId = 'colorpicker-mode-' + inst.colorpicker_index;
                        html += '<div class="ui-colorpicker-rgb-r"><input class="ui-colorpicker-mode" type="radio" value="r" id="' + modeId + '-r"/><label for="' + modeId + '-r">' + inst._getRegional('rgbR') + '</label><input class="ui-colorpicker-number" type="number" min="0" max="255"/></div>'
                            + '<div class="ui-colorpicker-rgb-g"><input class="ui-colorpicker-mode" type="radio" value="g" id="' + modeId + '-g"/><label for="' + modeId + '-g">' + inst._getRegional('rgbG') + '</label><input class="ui-colorpicker-number" type="number" min="0" max="255"/></div>'
                            + '<div class="ui-colorpicker-rgb-b"><input class="ui-colorpicker-mode" type="radio" value="b" id="' + modeId + '-b"/><label for="' + modeId + '-b">' + inst._getRegional('rgbB') + '</label><input class="ui-colorpicker-number" type="number" min="0" max="255"/></div>';
                    }

                    return '<div class="ui-colorpicker-rgb">' + html + '</div>';
                };

                this.init = function () {
                    part = nodes(_html()).appendTo(nodes('.ui-colorpicker-rgb-container', inst.dialog));

                    nodes('.ui-colorpicker-mode', part).click(function () {
                        inst.mode = nodes(this).val();
                        inst._updateAllParts();
                    });

                    inputs.r = nodes('.ui-colorpicker-rgb-r .ui-colorpicker-number', part);
                    inputs.g = nodes('.ui-colorpicker-rgb-g .ui-colorpicker-number', part);
                    inputs.b = nodes('.ui-colorpicker-rgb-b .ui-colorpicker-number', part);

                    nodes('.ui-colorpicker-number', part).on('input change keyup', function () {
                        var r = nodes('.ui-colorpicker-rgb-r .ui-colorpicker-number', part).val();
                        inst.color.setRGB(
                            inputs.r.val() / 255,
                            inputs.g.val() / 255,
                            inputs.b.val() / 255
                        );

                        inst._change();
                    });
                };

                this.repaint = function () {
                    var rgb = inst.color.getRGB();
                    inputs.r.val(Math.round(rgb.r * 255));
                    inputs.g.val(Math.round(rgb.g * 255));
                    inputs.b.val(Math.round(rgb.b * 255));
                };

                this.update = function () {
                    nodes('.ui-colorpicker-mode', part).each(function () {
                        var $this = nodes(this);
                        $this.prop('checked', $this.val() === inst.mode);
                    });
                    this.repaint();
                };

                this.disable = function (disable) {
                    nodes(':input', part).prop('disabled', disable);
                };
            },

            lab: function (inst) {
                var that = this,
                    part = null,
                    inputs = {},
                    html = function () {
                        var html = '';

                        if (inst.options.hsv) {
                            html += '<div class="ui-colorpicker-lab-l"><label>' + inst._getRegional('labL') + '</label><input class="ui-colorpicker-number" type="number" min="0" max="100"/></div>'
                                + '<div class="ui-colorpicker-lab-a"><label>' + inst._getRegional('labA') + '</label><input class="ui-colorpicker-number" type="number" min="-128" max="127"/></div>'
                                + '<div class="ui-colorpicker-lab-b"><label>' + inst._getRegional('labB') + '</label><input class="ui-colorpicker-number" type="number" min="-128" max="127"/></div>';
                        }

                        return '<div class="ui-colorpicker-lab">' + html + '</div>';
                    };

                this.init = function () {
                    var data = 0;

                    part = nodes(html()).appendTo(nodes('.ui-colorpicker-lab-container', inst.dialog));

                    inputs.l = nodes('.ui-colorpicker-lab-l .ui-colorpicker-number', part);
                    inputs.a = nodes('.ui-colorpicker-lab-a .ui-colorpicker-number', part);
                    inputs.b = nodes('.ui-colorpicker-lab-b .ui-colorpicker-number', part);

                    nodes('.ui-colorpicker-number', part).on('input change keyup', function (event) {
                        inst.color.setLAB(
                            parseInt(inputs.l.val(), 10) / 100,
                            (parseInt(inputs.a.val(), 10) + 128) / 255,
                            (parseInt(inputs.b.val(), 10) + 128) / 255
                        );
                        inst._change();
                    });
                };

                this.repaint = function () {
                    var lab = inst.color.getLAB();
                    inputs.l.val(Math.round(lab.l * 100));
                    inputs.a.val(Math.round(lab.a * 255) - 128);
                    inputs.b.val(Math.round(lab.b * 255) - 128);
                };

                this.update = this.repaint;

                this.disable = function (disable) {
                    nodes(':input', part).prop('disabled', disable);
                };
            },

            cmyk: function (inst) {
                var that = this,
                    part = null,
                    inputs = {},
                    html = function () {
                        var html = '';

                        if (inst.options.hsv) {
                            html += '<div class="ui-colorpicker-cmyk-c"><label>' + inst._getRegional('cmykC') + '</label><input class="ui-colorpicker-number" type="number" min="0" max="100"/><span class="ui-colorpicker-unit">%</span></div>'
                                + '<div class="ui-colorpicker-cmyk-m"><label>' + inst._getRegional('cmykM') + '</label><input class="ui-colorpicker-number" type="number" min="0" max="100"/><span class="ui-colorpicker-unit">%</span></div>'
                                + '<div class="ui-colorpicker-cmyk-y"><label>' + inst._getRegional('cmykY') + '</label><input class="ui-colorpicker-number" type="number" min="0" max="100"/><span class="ui-colorpicker-unit">%</span></div>'
                                + '<div class="ui-colorpicker-cmyk-k"><label>' + inst._getRegional('cmykK') + '</label><input class="ui-colorpicker-number" type="number" min="0" max="100"/><span class="ui-colorpicker-unit">%</span></div>';
                        }

                        return '<div class="ui-colorpicker-cmyk">' + html + '</div>';
                    };

                this.init = function () {
                    part = nodes(html()).appendTo(nodes('.ui-colorpicker-cmyk-container', inst.dialog));

                    inputs.c = nodes('.ui-colorpicker-cmyk-c .ui-colorpicker-number', part);
                    inputs.m = nodes('.ui-colorpicker-cmyk-m .ui-colorpicker-number', part);
                    inputs.y = nodes('.ui-colorpicker-cmyk-y .ui-colorpicker-number', part);
                    inputs.k = nodes('.ui-colorpicker-cmyk-k .ui-colorpicker-number', part);

                    nodes('.ui-colorpicker-number', part).on('input change keyup', function (event) {
                        inst.color.setCMYK(
                            parseInt(inputs.c.val(), 10) / 100,
                            parseInt(inputs.m.val(), 10) / 100,
                            parseInt(inputs.y.val(), 10) / 100,
                            parseInt(inputs.k.val(), 10) / 100
                        );
                        inst._change();
                    });
                };

                this.repaint = function () {
                    var cmyk = inst.color.getCMYK();
                    inputs.c.val(Math.round(cmyk.c * 100));
                    inputs.m.val(Math.round(cmyk.m * 100));
                    inputs.y.val(Math.round(cmyk.y * 100));
                    inputs.k.val(Math.round(cmyk.k * 100));
                };

                this.update = this.repaint;

                this.disable = function (disable) {
                    nodes(':input', part).prop('disabled', disable);
                };
            },

            alpha: function (inst) {
                var that = this,
                    part = null,
                    input,
                    html = function () {
                        var html = '';

                        if (inst.options.alpha) {
                            const modeId = 'colorpicker-mode-' + inst.colorpicker_index + '-a';
                            html += '<div class="ui-colorpicker-a"><input class="ui-colorpicker-mode" name="mode" type="radio" value="a" id="' + modeId + '"/>';

                            if (inst.integration) {
                                html += '<label for="' + modeId + '">' + inst._getRegional('alphaA') + '</label><input class="ui-colorpicker-number" type="number" min="0" max="100"/><span class="ui-colorpicker-unit">%</span></div>';
                            } else {
                                const opacityId = 'colorpicker-opacity-' + inst.colorpicker_index;
                                const opacityLabelId = opacityId + '-label';
                                html += '<label id="' + opacityLabelId + '" for="' + modeId + '">' + inst._getRegional('opacity') + '</label>'
                                    + '<input id="' + opacityId + '" aria-labelledby="' + opacityLabelId + '" class="ui-colorpicker-number" type="number" min="0" max="100"/><span class="ui-colorpicker-unit">%</span></div>';
                            }
                        }

                        return '<div class="ui-colorpicker-alpha">' + html + '</div>';
                    };

                this.init = function () {
                    part = nodes(html()).appendTo(nodes('.ui-colorpicker-alpha-container', inst.dialog));

                    nodes('.ui-colorpicker-mode', part).click(function () {
                        inst.mode = nodes(this).val();
                        inst._updateAllParts();
                    });

                    input = nodes('.ui-colorpicker-a .ui-colorpicker-number', part);

                    nodes('.ui-colorpicker-number', part).on('input change keyup', function () {
                        inst.color.setAlpha(input.val() / 100);
                        inst._change();
                    });
                };

                this.update = function () {
                    nodes('.ui-colorpicker-mode', part).each(function () {
                        nodes(this).prop('checked', nodes(this).val() === inst.mode);
                    });
                    this.repaint();
                };

                this.repaint = function () {
                    input.val(Math.round(inst.color.getAlpha() * 100));
                };

                this.disable = function (disable) {
                    nodes(':input', part).prop('disabled', disable);
                };
            },

            hex: function (inst) {
                var that = this,
                    part = null,
                    inputs = {},
                    parseHex = function (color) {
                        var c,
                            m;

                        // {#}rgb
                        m = /^#?([a-fA-F0-9]{1,3})$/.exec(color);
                        if (m) {
                            c = parseInt(m[1], 16);
                            return new registry.Color(
                                ((c >> 8) & 0xF) / 15,
                                ((c >> 4) & 0xF) / 15,
                                (c & 0xF) / 15
                            );
                        }

                        // {#}rrggbb
                        m = /^#?([a-fA-F0-9]{1,6})$/.exec(color);
                        if (m) {
                            c = parseInt(m[1], 16);
                            return new registry.Color(
                                ((c >> 16) & 0xFF) / 255,
                                ((c >> 8) & 0xFF) / 255,
                                (c & 0xFF) / 255
                            );
                        }

                        return new registry.Color();
                    },
                    html = function () {
                        var html = '';

                        if (inst.options.alpha) {
                            html += '<input class="ui-colorpicker-hex-alpha" type="text" maxlength="2" size="2"/>';
                        }

                        html += '<input class="ui-colorpicker-hex-input" type="text" maxlength="6" size="6"/>';

                        return '<div class="ui-colorpicker-hex"><label>#</label>' + html + '</div>';
                    };

                this.init = function () {
                    part = nodes(html()).appendTo(nodes('.ui-colorpicker-hex-container', inst.dialog));

                    inputs.color = nodes('.ui-colorpicker-hex-input', part);
                    inputs.alpha = nodes('.ui-colorpicker-hex-alpha', part);

                    function restrictHex(event) {
                        if (!event.ctrlKey && !event.metaKey && !_keycode.isHex(event.which) && _keycode.isPrint(event.which)) {
                            event.preventDefault();
                        }
                    }

                    inputs.color.on('keydown', restrictHex);

                    // repeat here makes the invalid input disappear faster
                    inputs.color.on('change', function () {
                        if (/[^a-fA-F0-9]/.test(inputs.color.val())) {
                            inputs.color.val(inputs.color.val().replace(/[^a-fA-F0-9]/g, ''));
                        }
                    });

                    inputs.color.on('change keyup', function () {
                        // repeat here makes sure that the invalid input doesn't get parsed
                        inst.color = parseHex(inputs.color.val()).setAlpha(inst.color.getAlpha());
                        inst._change();
                    });

                    inputs.alpha.on('keydown', restrictHex);

                    inputs.alpha.on('change', function () {
                        if (/[^a-fA-F0-9]/.test(inputs.alpha.val())) {
                            inputs.alpha.val(inputs.alpha.val().replace(/[^a-fA-F0-9]/g, ''));
                        }
                    });

                    inputs.alpha.on('change keyup', function () {
                        inst.color.setAlpha(parseInt(inputs.alpha.val(), 16) / 255);
                        inst._change();
                    });
                };

                this.repaint = function () {
                    if (!inputs.color.is(':focus')) {
                        inputs.color.val(inst.color.toHex(true));
                    }

                    if (!inputs.alpha.is(':focus')) {
                        inputs.alpha.val(_intToHex(inst.color.getAlpha() * 255));
                    }
                };

                this.update = this.repaint;

                this.disable = function (disable) {
                    nodes(':input', part).prop('disabled', disable);
                };
            },

            swatches: function (inst) {
                var that = this,
                    part = null,
                    html = function () {
                        var html = '';

                        inst._eachSwatch(function (name, color) {
                            var c = new registry.Color(color.r, color.g, color.b),
                                css = c.toCSS();
                            html += '<div class="ui-colorpicker-swatch" style="background-color:' + css + '" title="' + name + '"></div>';
                        });

                        return '<div class="ui-colorpicker-swatches ui-colorpicker-border" style="width:' + inst.options.swatchesWidth + 'px">' + html + '</div>';
                    },
                    onclick = function () {
                        inst.color = inst._parseColor(nodes(this).css('background-color')) || new registry.Color();
                        inst._change();
                    };

                this.init = function () {
                    part = nodes(html());
                    nodes('.ui-colorpicker-swatches-container', inst.dialog).html(part);
                    nodes('.ui-colorpicker-swatch', part).on('click', onclick);
                };

                this.disable = function (disable) {
                    nodes('.ui-colorpicker-swatch', part)[disable ? 'off' : 'on']('click', onclick);
                };
            },

            footer: function (inst) {
                let part;
                const id = 'ui-colorpicker-special-' + inst.colorpicker_index;
                const idTransparent = 'ui-colorpicker-special-transparent-' + inst.colorpicker_index;
                const idNone = 'ui-colorpicker-special-none-' + inst.colorpicker_index;

                this.init = function () {
                    const choices = inst.host.ownerDocument.createElement('div');
                    choices.className = 'ui-colorpicker-buttonset';
                    const addChoice = (name, controlId) => {
                        const control = inst.host.ownerDocument.createElement('input');
                        control.type = 'radio';
                        control.name = id;
                        control.id = controlId;
                        control.className = 'ui-colorpicker-special-' + name;
                        const label = inst.host.ownerDocument.createElement('label');
                        label.htmlFor = controlId;
                        label.textContent = inst._getRegional(name);
                        choices.append(control, label);
                    };
                    if (inst.integration && inst.options.alpha) addChoice('transparent', idTransparent);
                    if (!inst.inline && inst.options.showNoneButton) addChoice('none', idNone);
                    part = nodes(inst.shell.footer(choices.childElementCount ? choices : null));

                    nodes('.ui-colorpicker-special-color', part).click(function () {
                        inst._change();
                    });

                    nodes('#' + idNone, part).click(function () {
                        inst.color.set = false;
                        inst._change();
                    });

                    nodes('#' + idTransparent, part).click(function () {
                        inst.color.setAlpha(0);
                        inst._change();
                    });
                };

                this.repaint = function () {
                    nodes('.ui-colorpicker-special-none', part).prop('checked', !inst.color.set);
                    nodes('.ui-colorpicker-special-transparent', part).prop('checked', inst.color.set && inst.color.getAlpha() === 0);
                    nodes('.ui-colorpicker-ok', part).prop('disabled', !inst.changed || inst.options.disabled);
                    inst.integration?.refreshButtons(part[0]);
                };

                this.update = function () {
                };

                this.disable = function (disabled) {
                    nodes('input, button', part).prop('disabled', disabled);
                    if (!disabled) {
                        nodes('.ui-colorpicker-ok', part).prop('disabled', !inst.changed);
                    }
                    inst.integration?.refreshButtons(part[0]);
                };
            }
        };

        this.Color = function () {
            var spaces = {
                    rgb: {r: 0, g: 0, b: 0},
                    hsv: {h: 0, s: 0, v: 0},
                    hsl: {h: 0, s: 0, l: 0},
                    lab: {l: 0, a: 0, b: 0},
                    cmyk: {c: 0, m: 0, y: 0, k: 1}
                },
                a = 1,
                illuminant = [0.9504285, 1, 1.0889],	// CIE-L*ab D65/2' 1931
                args = arguments,
                _clip = function (v) {
                    if (isNaN(v) || v === null) {
                        return 0;
                    }
                    if (typeof v == 'string') {
                        v = parseInt(v, 10);
                    }
                    return Math.max(0, Math.min(v, 1));
                },
                _hexify = function (number) {
                    var number = Math.round(number),
                        digits = '0123456789abcdef',
                        lsd = number % 16,
                        msd = (number - lsd) / 16,
                        hexified = digits.charAt(msd) + digits.charAt(lsd);
                    return hexified;
                },
                _rgb_to_xyz = function (rgb) {
                    var r = (rgb.r > 0.04045) ? Math.pow((rgb.r + 0.055) / 1.055, 2.4) : rgb.r / 12.92,
                        g = (rgb.g > 0.04045) ? Math.pow((rgb.g + 0.055) / 1.055, 2.4) : rgb.g / 12.92,
                        b = (rgb.b > 0.04045) ? Math.pow((rgb.b + 0.055) / 1.055, 2.4) : rgb.b / 12.92;

                    return {
                        x: r * 0.4124 + g * 0.3576 + b * 0.1805,
                        y: r * 0.2126 + g * 0.7152 + b * 0.0722,
                        z: r * 0.0193 + g * 0.1192 + b * 0.9505
                    };
                },
                _xyz_to_rgb = function (xyz) {
                    var rgb = {
                        r: xyz.x * 3.2406 + xyz.y * -1.5372 + xyz.z * -0.4986,
                        g: xyz.x * -0.9689 + xyz.y * 1.8758 + xyz.z * 0.0415,
                        b: xyz.x * 0.0557 + xyz.y * -0.2040 + xyz.z * 1.0570
                    };

                    rgb.r = (rgb.r > 0.0031308) ? 1.055 * Math.pow(rgb.r, (1 / 2.4)) - 0.055 : 12.92 * rgb.r;
                    rgb.g = (rgb.g > 0.0031308) ? 1.055 * Math.pow(rgb.g, (1 / 2.4)) - 0.055 : 12.92 * rgb.g;
                    rgb.b = (rgb.b > 0.0031308) ? 1.055 * Math.pow(rgb.b, (1 / 2.4)) - 0.055 : 12.92 * rgb.b;

                    return rgb;
                },
                _rgb_to_hsv = function (rgb) {
                    var minVal = Math.min(rgb.r, rgb.g, rgb.b),
                        maxVal = Math.max(rgb.r, rgb.g, rgb.b),
                        delta = maxVal - minVal,
                        del_R, del_G, del_B,
                        hsv = {
                            h: 0,
                            s: 0,
                            v: maxVal
                        };

                    if (delta === 0) {
                        hsv.h = 0;
                        hsv.s = 0;
                    } else {
                        hsv.s = delta / maxVal;

                        del_R = (((maxVal - rgb.r) / 6) + (delta / 2)) / delta;
                        del_G = (((maxVal - rgb.g) / 6) + (delta / 2)) / delta;
                        del_B = (((maxVal - rgb.b) / 6) + (delta / 2)) / delta;

                        if (rgb.r === maxVal) {
                            hsv.h = del_B - del_G;
                        } else if (rgb.g === maxVal) {
                            hsv.h = (1 / 3) + del_R - del_B;
                        } else if (rgb.b === maxVal) {
                            hsv.h = (2 / 3) + del_G - del_R;
                        }

                        if (hsv.h < 0) {
                            hsv.h += 1;
                        } else if (hsv.h > 1) {
                            hsv.h -= 1;
                        }
                    }

                    return hsv;
                },
                _hsv_to_rgb = function (hsv) {
                    var rgb = {
                            r: 0,
                            g: 0,
                            b: 0
                        },
                        var_h,
                        var_i,
                        var_1,
                        var_2,
                        var_3;

                    if (hsv.s === 0) {
                        rgb.r = rgb.g = rgb.b = hsv.v;
                    } else {
                        var_h = hsv.h === 1 ? 0 : hsv.h * 6;
                        var_i = Math.floor(var_h);
                        var_1 = hsv.v * (1 - hsv.s);
                        var_2 = hsv.v * (1 - hsv.s * (var_h - var_i));
                        var_3 = hsv.v * (1 - hsv.s * (1 - (var_h - var_i)));

                        if (var_i === 0) {
                            rgb.r = hsv.v;
                            rgb.g = var_3;
                            rgb.b = var_1;
                        } else if (var_i === 1) {
                            rgb.r = var_2;
                            rgb.g = hsv.v;
                            rgb.b = var_1;
                        } else if (var_i === 2) {
                            rgb.r = var_1;
                            rgb.g = hsv.v;
                            rgb.b = var_3;
                        } else if (var_i === 3) {
                            rgb.r = var_1;
                            rgb.g = var_2;
                            rgb.b = hsv.v;
                        } else if (var_i === 4) {
                            rgb.r = var_3;
                            rgb.g = var_1;
                            rgb.b = hsv.v;
                        } else {
                            rgb.r = hsv.v;
                            rgb.g = var_1;
                            rgb.b = var_2;
                        }
                    }

                    return rgb;
                },
                _rgb_to_hsl = function (rgb) {
                    var minVal = Math.min(rgb.r, rgb.g, rgb.b),
                        maxVal = Math.max(rgb.r, rgb.g, rgb.b),
                        delta = maxVal - minVal,
                        del_R, del_G, del_B,
                        hsl = {
                            h: 0,
                            s: 0,
                            l: (maxVal + minVal) / 2
                        };

                    if (delta === 0) {
                        hsl.h = 0;
                        hsl.s = 0;
                    } else {
                        hsl.s = hsl.l < 0.5 ? delta / (maxVal + minVal) : delta / (2 - maxVal - minVal);

                        del_R = (((maxVal - rgb.r) / 6) + (delta / 2)) / delta;
                        del_G = (((maxVal - rgb.g) / 6) + (delta / 2)) / delta;
                        del_B = (((maxVal - rgb.b) / 6) + (delta / 2)) / delta;

                        if (rgb.r === maxVal) {
                            hsl.h = del_B - del_G;
                        } else if (rgb.g === maxVal) {
                            hsl.h = (1 / 3) + del_R - del_B;
                        } else if (rgb.b === maxVal) {
                            hsl.h = (2 / 3) + del_G - del_R;
                        }

                        if (hsl.h < 0) {
                            hsl.h += 1;
                        } else if (hsl.h > 1) {
                            hsl.h -= 1;
                        }
                    }

                    return hsl;
                },
                _hsl_to_rgb = function (hsl) {
                    var var_1,
                        var_2,
                        hue_to_rgb = function (v1, v2, vH) {
                            if (vH < 0) {
                                vH += 1;
                            }
                            if (vH > 1) {
                                vH -= 1;
                            }
                            if ((6 * vH) < 1) {
                                return v1 + (v2 - v1) * 6 * vH;
                            }
                            if ((2 * vH) < 1) {
                                return v2;
                            }
                            if ((3 * vH) < 2) {
                                return v1 + (v2 - v1) * ((2 / 3) - vH) * 6;
                            }
                            return v1;
                        };

                    if (hsl.s === 0) {
                        return {
                            r: hsl.l,
                            g: hsl.l,
                            b: hsl.l
                        };
                    }

                    var_2 = (hsl.l < 0.5) ? hsl.l * (1 + hsl.s) : (hsl.l + hsl.s) - (hsl.s * hsl.l);
                    var_1 = 2 * hsl.l - var_2;

                    return {
                        r: hue_to_rgb(var_1, var_2, hsl.h + (1 / 3)),
                        g: hue_to_rgb(var_1, var_2, hsl.h),
                        b: hue_to_rgb(var_1, var_2, hsl.h - (1 / 3))
                    };
                },
                _xyz_to_lab = function (xyz) {
                    var x = xyz.x / illuminant[0],
                        y = xyz.y / illuminant[1],
                        z = xyz.z / illuminant[2];

                    x = (x > 0.008856) ? Math.pow(x, (1 / 3)) : (7.787 * x) + (16 / 116);
                    y = (y > 0.008856) ? Math.pow(y, (1 / 3)) : (7.787 * y) + (16 / 116);
                    z = (z > 0.008856) ? Math.pow(z, (1 / 3)) : (7.787 * z) + (16 / 116);

                    return {
                        l: ((116 * y) - 16) / 100,	// [0,100]
                        a: ((500 * (x - y)) + 128) / 255,	// [-128,127]
                        b: ((200 * (y - z)) + 128) / 255	// [-128,127]
                    };
                },
                _lab_to_xyz = function (lab) {
                    var lab2 = {
                            l: lab.l * 100,
                            a: (lab.a * 255) - 128,
                            b: (lab.b * 255) - 128
                        },
                        xyz = {
                            x: 0,
                            y: (lab2.l + 16) / 116,
                            z: 0
                        };

                    xyz.x = lab2.a / 500 + xyz.y;
                    xyz.z = xyz.y - lab2.b / 200;

                    xyz.x = (Math.pow(xyz.x, 3) > 0.008856) ? Math.pow(xyz.x, 3) : (xyz.x - 16 / 116) / 7.787;
                    xyz.y = (Math.pow(xyz.y, 3) > 0.008856) ? Math.pow(xyz.y, 3) : (xyz.y - 16 / 116) / 7.787;
                    xyz.z = (Math.pow(xyz.z, 3) > 0.008856) ? Math.pow(xyz.z, 3) : (xyz.z - 16 / 116) / 7.787;

                    xyz.x *= illuminant[0];
                    xyz.y *= illuminant[1];
                    xyz.z *= illuminant[2];

                    return xyz;
                },
                _rgb_to_cmy = function (rgb) {
                    return {
                        c: 1 - (rgb.r),
                        m: 1 - (rgb.g),
                        y: 1 - (rgb.b)
                    };
                },
                _cmy_to_rgb = function (cmy) {
                    return {
                        r: 1 - (cmy.c),
                        g: 1 - (cmy.m),
                        b: 1 - (cmy.y)
                    };
                },
                _cmy_to_cmyk = function (cmy) {
                    var K = 1;

                    if (cmy.c < K) {
                        K = cmy.c;
                    }
                    if (cmy.m < K) {
                        K = cmy.m;
                    }
                    if (cmy.y < K) {
                        K = cmy.y;
                    }

                    if (K === 1) {
                        return {
                            c: 0,
                            m: 0,
                            y: 0,
                            k: 1
                        };
                    }

                    return {
                        c: (cmy.c - K) / (1 - K),
                        m: (cmy.m - K) / (1 - K),
                        y: (cmy.y - K) / (1 - K),
                        k: K
                    };
                },
                _cmyk_to_cmy = function (cmyk) {
                    return {
                        c: cmyk.c * (1 - cmyk.k) + cmyk.k,
                        m: cmyk.m * (1 - cmyk.k) + cmyk.k,
                        y: cmyk.y * (1 - cmyk.k) + cmyk.k
                    };
                };

            this.set = false;

            this.setAlpha = function (_a) {
                if (_a !== null) {
                    a = _clip(_a);
                }
                this.set = true;

                return this;
            };

            this.getAlpha = function () {
                return a;
            };

            this.setRGB = function (r, g, b) {
                spaces = {rgb: this.getRGB()};
                if (r !== null) {
                    spaces.rgb.r = _clip(r);
                }
                if (g !== null) {
                    spaces.rgb.g = _clip(g);
                }
                if (b !== null) {
                    spaces.rgb.b = _clip(b);
                }
                this.set = true;

                return this;
            };

            this.getChannel = function (channel) {
                switch (channel) {
                    case 'h':
                    case 's':
                    case 'v':
                        return this.getHSV()[channel];

                    case 'r':
                    case 'g':
                    case 'b':
                        return this.getRGB()[channel];

                    case 'a':
                        return this.getAlpha();
                }

                return null;
            };

            this.setChannel = function (channel, value) {
                switch (channel) {
                    case 'h':
                        return this.setHSV(value, null, null);

                    case 's':
                        return this.setHSV(null, value, null);

                    case 'v':
                        return this.setHSV(null, null, value);

                    case 'r':
                        return this.setRGB(value, null, null);

                    case 'g':
                        return this.setRGB(null, value, null);

                    case 'b':
                        return this.setRGB(null, null, value);

                    case 'a':
                        return this.setAlpha(value);
                }

                return this;
            };

            this.setHSV = function (h, s, v) {
                spaces = {hsv: this.getHSV()};
                if (h !== null) {
                    spaces.hsv.h = _clip(h);
                }
                if (s !== null) {
                    spaces.hsv.s = _clip(s);
                }
                if (v !== null) {
                    spaces.hsv.v = _clip(v);
                }
                this.set = true;

                return this;
            };

            this.setHSL = function (h, s, l) {
                spaces = {hsl: this.getHSL()};
                if (h !== null) {
                    spaces.hsl.h = _clip(h);
                }
                if (s !== null) {
                    spaces.hsl.s = _clip(s);
                }
                if (l !== null) {
                    spaces.hsl.l = _clip(l);
                }
                this.set = true;

                return this;
            };

            this.setLAB = function (l, a, b) {
                spaces = {lab: this.getLAB()};
                if (l !== null) {
                    spaces.lab.l = _clip(l);
                }
                if (a !== null) {
                    spaces.lab.a = _clip(a);
                }
                if (b !== null) {
                    spaces.lab.b = _clip(b);
                }
                this.set = true;

                return this;
            };

            this.setCMYK = function (c, m, y, k) {
                spaces = {cmyk: this.getCMYK()};
                if (c !== null) {
                    spaces.cmyk.c = _clip(c);
                }
                if (m !== null) {
                    spaces.cmyk.m = _clip(m);
                }
                if (y !== null) {
                    spaces.cmyk.y = _clip(y);
                }
                if (k !== null) {
                    spaces.cmyk.k = _clip(k);
                }
                this.set = true;

                return this;
            };

            this.getRGB = function () {
                if (!spaces.rgb) {
                    spaces.rgb = spaces.lab ? _xyz_to_rgb(_lab_to_xyz(spaces.lab))
                        : spaces.hsv ? _hsv_to_rgb(spaces.hsv)
                            : spaces.hsl ? _hsl_to_rgb(spaces.hsl)
                                : spaces.cmyk ? _cmy_to_rgb(_cmyk_to_cmy(spaces.cmyk))
                                    : {r: 0, g: 0, b: 0};
                    spaces.rgb.r = _clip(spaces.rgb.r);
                    spaces.rgb.g = _clip(spaces.rgb.g);
                    spaces.rgb.b = _clip(spaces.rgb.b);
                }
                return merge({}, spaces.rgb);
            };

            this.getHSV = function () {
                if (!spaces.hsv) {
                    spaces.hsv = spaces.lab ? _rgb_to_hsv(this.getRGB())
                        : spaces.rgb ? _rgb_to_hsv(spaces.rgb)
                            : spaces.hsl ? _rgb_to_hsv(this.getRGB())
                                : spaces.cmyk ? _rgb_to_hsv(this.getRGB())
                                    : {h: 0, s: 0, v: 0};
                    spaces.hsv.h = _clip(spaces.hsv.h);
                    spaces.hsv.s = _clip(spaces.hsv.s);
                    spaces.hsv.v = _clip(spaces.hsv.v);
                }
                return merge({}, spaces.hsv);
            };

            this.getHSL = function () {
                if (!spaces.hsl) {
                    spaces.hsl = spaces.rgb ? _rgb_to_hsl(spaces.rgb)
                        : spaces.hsv ? _rgb_to_hsl(this.getRGB())
                            : spaces.cmyk ? _rgb_to_hsl(this.getRGB())
                                : spaces.hsv ? _rgb_to_hsl(this.getRGB())
                                    : {h: 0, s: 0, l: 0};
                    spaces.hsl.h = _clip(spaces.hsl.h);
                    spaces.hsl.s = _clip(spaces.hsl.s);
                    spaces.hsl.l = _clip(spaces.hsl.l);
                }
                return merge({}, spaces.hsl);
            };

            this.getCMYK = function () {
                if (!spaces.cmyk) {
                    spaces.cmyk = spaces.rgb ? _cmy_to_cmyk(_rgb_to_cmy(spaces.rgb))
                        : spaces.hsv ? _cmy_to_cmyk(_rgb_to_cmy(this.getRGB()))
                            : spaces.hsl ? _cmy_to_cmyk(_rgb_to_cmy(this.getRGB()))
                                : spaces.lab ? _cmy_to_cmyk(_rgb_to_cmy(this.getRGB()))
                                    : {c: 0, m: 0, y: 0, k: 1};
                    spaces.cmyk.c = _clip(spaces.cmyk.c);
                    spaces.cmyk.m = _clip(spaces.cmyk.m);
                    spaces.cmyk.y = _clip(spaces.cmyk.y);
                    spaces.cmyk.k = _clip(spaces.cmyk.k);
                }
                return merge({}, spaces.cmyk);
            };

            this.getLAB = function () {
                if (!spaces.lab) {
                    spaces.lab = spaces.rgb ? _xyz_to_lab(_rgb_to_xyz(spaces.rgb))
                        : spaces.hsv ? _xyz_to_lab(_rgb_to_xyz(this.getRGB()))
                            : spaces.hsl ? _xyz_to_lab(_rgb_to_xyz(this.getRGB()))
                                : spaces.cmyk ? _xyz_to_lab(_rgb_to_xyz(this.getRGB()))
                                    : {l: 0, a: 0, b: 0};
                    spaces.lab.l = _clip(spaces.lab.l);
                    spaces.lab.a = _clip(spaces.lab.a);
                    spaces.lab.b = _clip(spaces.lab.b);
                }
                return merge({}, spaces.lab);
            };

            this.getChannels = function () {
                const rgb = this.getRGB();
                const alpha = this.getAlpha();
                const hsv = this.getHSV();
                const cmyk = this.getCMYK();
                const lab = this.getLAB();

                return {
                    r: rgb.r, g: rgb.g, b: rgb.b, a: alpha,
                    h: hsv.h, s: hsv.s, v: hsv.v,
                    c: cmyk.c, m: cmyk.m, y: cmyk.y, k: cmyk.k,
                    L: lab.l, A: lab.a, B: lab.b
                };
            };

            this.getSpaces = function () {
                return merge({}, spaces);
            };

            this.distance = function (color) {
                var space = 'lab',
                    getter = 'get' + space.toUpperCase(),
                    a = this[getter](),
                    b = color[getter](),
                    distance = 0,
                    channel;

                for (channel in a) {
                    distance += Math.pow(a[channel] - b[channel], 2);
                }

                return distance;
            };

            this.equals = function (color) {
                if (color) {
                    var a = this.getRGB(),
                        b = color.getRGB();

                    return this.set === color.set
                        && this.getAlpha() === color.getAlpha()
                        && a.r === b.r
                        && a.g === b.g
                        && a.b === b.b;
                }
                return false;
            };

            this.limit = function (steps) {
                steps -= 1;
                var rgb = this.getRGB();
                this.setRGB(
                    Math.round(rgb.r * steps) / steps,
                    Math.round(rgb.g * steps) / steps,
                    Math.round(rgb.b * steps) / steps
                );
            };

            this.toHex = function () {
                var rgb = this.getRGB();
                return _hexify(rgb.r * 255) + _hexify(rgb.g * 255) + _hexify(rgb.b * 255);
            };

            this.toCSS = function () {
                return '#' + this.toHex();
            };

            this.copy = function () {
                var color = new registry.Color(this.getSpaces(), this.getAlpha());
                color.set = this.set;
                return color;
            };

            // Construct
            if (args.length === 2) {
                spaces = args[0];
                this.setAlpha(args[1] === 0 ? 0 : args[1] || 1);
                this.set = true;
            }
            if (args.length > 2) {
                this.setRGB(args[0], args[1], args[2]);
                this.setAlpha(args[3] === 0 ? 0 : args[3] || 1);
                this.set = true;
            }
        };
    }();

    function ColorPicker(element, options, integration) {
        if (!element || element.nodeType !== 1) {
            throw new TypeError('ColorPicker requires a DOM element');
        }
        this.host = element;
        this.element = nodes(element);
        this.options = merge({}, ColorPicker.prototype.options, options);
        this.integration = integration;
        this.controlDrag = new PickerDragSession();
        this.shell = new PickerDialog(element, this.options, {
            prefix: 'colorpicker',
            inline: !this.element.is('input') && this.options.inline !== false,
            adapter: integration,
            resolve: value => nodes(value)[0],
            hooks: {
                label: key => this._getRegional(key),
                targets: () => this._altFields(),
                triggerCreated: () => this._setImageBackground(),
                prepare: () => this._prepareDialog(),
                render: panel => this._renderParts(panel),
                repaint: () => this._repaintAllParts(),
                hostKeyUp: this.element.is('input') ? () => this._onInputKeyUp() : undefined,
                finish: (cancel, outside) => this._finishEdit(cancel, outside),
                afterFinish: () => { this.changed = false; },
                emit: name => this._callback(name)
            }
        });
        integration?.attach(this);
        this._create();
    }

    Object.defineProperties(ColorPicker.prototype, Object.getOwnPropertyDescriptors({
        options: {
            alpha: false,    // Show alpha controls and mode
            altAlpha: true,   // change opacity of altField as well?
            altContrast: false,    // use black or white text for contrast with the selected color.
            altField: '',     // selector for DOM elements which change background color on change.
            altOnChange: true,   // true to update on each change, false to update only on close.
            altProperties: 'background-color', // comma separated list of any of 'background-color', 'color', 'border-color', 'outline-color'
            autoOpen: false,    // Open dialog automatically upon creation
            buttonClass: null,   // If set, the button will get this/these classname(s).
            buttonColorize: false,
            buttonImage: 'images/ui-colorpicker.png',
            buttonImageOnly: false,
            buttonText: null,   // Text on the button and/or title of button image.
            cancelOnExit: false, // Should we revert to original value if user clicks outside?
            closeOnEscape: true,   // Close the dialog when the escape key is pressed.
            closeOnOutside: true,   // Close the dialog when clicking outside the dialog (not for inline)
            color: '#00FF00',  // Initial color (for inline only)
            colorFormat: 'HEX',    // Format string for output color format
            disabled: false,    // Disable or enable the colorpicker initially
            draggable: true,   // Make popup dialog draggable if header is visible.
            containment: null,   // Constrains dragging to within the bounds of the specified element or region.
            duration: 'fast',
            hideOn: 'button', // 'focus', 'click', 'button', 'alt', 'all'
            hsv: true,   // Show HSV controls and modes
            inline: true,   // Show any divs as inline by default
            inlineFrame: true,   // Show a border and background when inline.
            layout: {
                map: [0, 0, 1, 5], // Left, Top, Width, Height (in table cells).
                bar: [1, 0, 1, 5],
                preview: [2, 0, 1, 1],
                hsv: [2, 1, 1, 1],
                rgb: [2, 2, 1, 1],
                alpha: [2, 3, 1, 1],
                hex: [2, 4, 1, 1],
                lab: [3, 1, 1, 1],
                cmyk: [3, 2, 1, 2],
                swatches: [4, 0, 1, 5]
            },
            limit: '',     // Limit color "resolution": '', 'websafe', 'nibble', 'binary', 'name'
            modal: false,    // Modal dialog?
            mode: 'h',    // Initial editing mode, h, s, v, r, g, b or a
            okOnEnter: false,    // Close (with OK) when pressing the enter key
            parts: '',     // leave empty for automatic selection
            part: {
                map: {size: 256},
                bar: {size: 256}
            },      // options per part
            position: null,
            regional: '',
            revert: false,    // Revert color upon non
            rgb: true,   // Show RGB controls and modes
            showAnim: 'fadeIn',
            showCancelButton: true,
            showNoneButton: false,
            showCloseButton: true,
            showOn: 'focus click alt',    // 'focus', 'click', 'button', 'alt', 'all'
            showOptions: {},
            swatches: null,   // null for default or kv-object or names swatches set
            swatchesWidth: 84,     // width (in number of pixels) of swatches box.
            title: null,

            cancel: null,
            close: null,
            init: null,
            ok: null,
            open: null,
            select: null,
            stop: null,
            ready: null
        },

        _create: function () {
            this.colorpicker_index = _colorpicker_index++;
            this.changed = false;
            this.mode = this.options.mode;

            if (this.inline) {
                this.shell.open(true);
            } else {
                this._setColor(this.element.is('input') ? this.element.val() : this.options.color);
                this._callback('init');
                if (this.shell.lifetime.signal.aborted) return this;
                this.shell.bindTriggers();
                if (this.options.autoOpen) this.open();
            }
            if (this.shell.lifetime.signal.aborted) return this;
            if (this.element.is(':disabled') || this.options.disabled) this.disable();
            this._callback('ready');
            return this;
        },

        get panel() { return this.shell.panel; },
        get dialog() { return this.panel ? nodes(this.panel) : null; },
        get button() { return this.shell.button ? nodes(this.shell.button) : null; },
        get image() { return this.shell.image ? nodes(this.shell.image) : null; },
        get opened() { return this.shell.opened; },
        get inline() { return this.shell.inline; },

        changeColor: function (color, stoppedChanging = true) {
            this.color = color;
            this._change(stoppedChanging);
        },

        option: function (name, value) {
            if (arguments.length === 0) return merge({}, this.options);
            if (typeof name === 'string') {
                if (arguments.length === 1) return this.options[name];
                this._setOption(name, value);
            } else {
                each(name, (key, option) => this._setOption(key, option));
            }
            return this;
        },

        _setOption: function (key, value) {
            switch (key) {
                case 'disabled':
                    this[value ? 'disable' : 'enable']();
                    break;

                case 'swatches':
                    this.options.swatches = value;
                    if (this.parts && this.parts.swatches) this.parts.swatches.init();
                    break;
            }

            this.options[key] = value;
            if (key === 'color') {
                if (!this.integration) this.setColor(value);
                else if (!this.inline && !this.element.is('input')) this._setColor(value);
            }
        },

        enable: function () {
            this.shell.setDisabled(false);
            callPickerParts(this.parts, 'disable', false);
        },

        disable: function () {
            this.controlDrag.stop();
            this.shell.setDisabled(true);
            callPickerParts(this.parts, 'disable', true);
        },

        _setImageBackground: function () {
            if (this.image && this.options.buttonColorize) {
                this.image.css('background-color', this.color.set ? this._formatColor('RGBA', this.color) : '');
            }
        },

        _altFields: function () {
            const field = this.options.altField;
            return nodes(this.integration ? this.integration.select(field) : field);
        },

        /**
         * If an alternate field is specified, set it according to the current color.
         */
        _setAltField: function () {
            if (this.options.altField && this.options.altProperties) {
                var $altField = this._altFields(),
                    index,
                    property,
                    properties = this.options.altProperties.split(',');

                for (index = 0; index < properties.length; ++index) {
                    property = (properties[index]).trim();
                    switch (property) {
                        case 'color':
                        case 'fill':
                        case 'stroke':
                        case 'background-color':
                        case 'backgroundColor':
                        case 'outline-color':
                        case 'border-color':
                            $altField.css(property, this.color.set ? this.color.toCSS() : '');
                            break;
                    }
                }

                if (this.options.altContrast) {
                    $altField.css('color', this.color.set ? _contrastTextColor(this.color) : '');
                }

                this.options.altAlpha &&
                $altField.css('opacity', this.color.set ? this.color.getAlpha() : '');
            }
        },

        _setColor: function (text) {
            this.color = this._parseColor(text) || new registry.Color();
            this.currentColor = this.color.copy();

            this._setImageBackground();
            if (this.options.altOnChange) this._setAltField();
        },

        setColor: function (text) {
            this._setColor(text);
            this._change();
        },

        getColor: function (format) {
            return this._formatColor(format || this.options.colorFormat, this.color);
        },

        _prepareDialog: function () {
            if (this.inline) this._setColor(this.options.color);
            else if (this.element.is('input')) this._setColor(this.element.val());
        },

        _renderParts: function (panel) {
            this.parts = createPickerParts(this.options.parts, registry.partslists, registry.parts, this.inline, this);
            const table = nodes(renderPartsTable(this.options.layout, this.parts, 'ui-colorpicker')).appendTo(panel);
            if (this.options.inlineFrame) table.addClass('ui-dialog-content ui-widget-content');
            callPickerParts(this.parts, 'init');
            this._updateAllParts();
            if (this.options.disabled) this.disable();
        },

        _onInputKeyUp: function () {
            const color = this._parseColor(this.element.val());
            if (color && !this.color.equals(color)) {
                this.color = color;
                this._change();
            }
        },

        open: function () {
            this.shell.open();
        },

        close: function (cancel) {
            this.shell.close(cancel);
        },

        _finishEdit: function (cancel, outside) {
            this.controlDrag.stop();
            if (outside && this.options.cancelOnExit) {
                this.color = this.currentColor.copy();
                this._change();
                if (this.shell.lifetime.signal.aborted) return;
            }
            if (cancel) {
                this.color = this.currentColor.copy();
                this._change();
                if (this.shell.lifetime.signal.aborted) return;
            } else {
                this.currentColor = this.color.copy();
            }
            if (!this.options.altOnChange) this._setAltField();
        },

        destroy: function () {
            this.controlDrag.stop();
            this.shell.destroy();
        },

        _trigger: function (name, data) {
            return emitPickerEvent(this.host, 'colorpicker', name, data, this.options[name], this.integration);
        },

        _callback: function (callback) {
            var that = this,
                data,
                lab;

            if (that.color.set) {
                data = {
                    formatted: that._formatColor(that.options.colorFormat, that.color),
                    colorPicker: that
                };

                data.hex = that.color.toHex();
                data.css = that.color.toCSS();
                data.a = that.color.getAlpha();
                data.rgb = that.color.getRGB();
                data.hsv = that.color.getHSV();
                data.cmyk = that.color.getCMYK();
                data.hsl = that.color.getHSL();

                lab = that.color.getLAB();
                lab.a = (lab.a * 2) - 1;
                lab.b = (lab.b * 2) - 1;
                data.lab = lab;

                return that._trigger(callback, data);
            } else {
                return that._trigger(callback, {
                    formatted: '',
                    colorPicker: that
                });
            }
        },

        _updateAllParts: function () {
            callPickerParts(this.parts, 'update');
        },

        _repaintAllParts: function () {
            callPickerParts(this.parts, 'repaint');
        },

        _change: function (stoppedChanging /* = true */) {
            // Limit color palette
            if (this.color.set && this.options.limit && registry.limits[this.options.limit]) {
                registry.limits[this.options.limit](this.color, this);
            }

            // Set changed if different from starting color
            this.changed = !this.color.equals(this.currentColor);

            // update input element content
            if (this.element.is('input')) {
                if (!this.color.set) {
                    if (this.element.val() !== '') {
                        this.element.val('').change();
                    }
                } else if (!this.color.equals(this._parseColor(this.element.val()))) {
                    this.element.val(this._formatColor(this.options.colorFormat, this.color)).change();
                }
            }
            if (!this.inline) this._setImageBackground();

            // Set the alt field
            if (this.options.altOnChange) this._setAltField();

            // update color option
            this.options.color = this.color.set ? this.color.toCSS() : '';

            if (this.opened) {
                this._repaintAllParts();
            }

            // callbacks
            this._callback('select');

            if (typeof stoppedChanging === 'undefined' ? true : !!stoppedChanging) {
                this._callback('stop');
            }
        },

        _getRegional: function (name) {
            return registry.regional[this.options.regional]?.[name] ?? registry.regional[''][name];
        },

        _getSwatches: function () {
            if (typeof (this.options.swatches) === 'string') {
                return registry.swatches[this.options.swatches];
            }

            if (isPlainObject(this.options.swatches)) {
                return this.options.swatches;
            }

            return registry.swatches.html;
        },

        _eachSwatch: function (callback) {
            var currentSwatches = this._getSwatches(),
                name;
            each(currentSwatches, function (nameOrIndex, swatch) {
                name = Array.isArray(currentSwatches) ? swatch.name : nameOrIndex;
                return callback(name, swatch);
            });
        },

        _getSwatch: function (name) {
            var swatch = false;

            this._eachSwatch(function (swatchName, current) {
                if (swatchName.toLowerCase() == name.toLowerCase()) {
                    swatch = current;
                    return false;
                }
            });

            return swatch;
        },

        _parseFormat: function (format, text) {
            const decimal = '([0-9]+(?:\\.[0-9]*)?|\\.[0-9]+)';
            var typeRegexps = {
                    x: '([0-9a-fA-F]{2})',
                    d: '([12]?[0-9]{1,2})',
                    f: decimal,
                    p: decimal
                },
                typeConverters = {
                    x: function (v) {
                        return parseInt(v, 16) / 255.;
                    }
                    , d: function (v) {
                        return v / 255.;
                    }
                    , f: Number
                    , p: function (v) {
                        return v * 0.01;
                    }
                },
                setters = {
                    r: 'setRGB'
                    , g: 'setRGB'
                    , b: 'setRGB'
                    , h: 'setHSV'
                    , s: 'setHSV'
                    , v: 'setHSV'
                    , c: 'setCMYK'
                    , m: 'setCMYK'
                    , y: 'setCMYK'
                    , k: 'setCMYK'
                    , L: 'setLAB'
                    , A: 'setLAB'
                    , B: 'setLAB'
                },
                setterChannels = {
                    setRGB: ['r', 'g', 'b']
                    , setHSV: ['h', 's', 'v']
                    , setCMYK: ['c', 'm', 'y', 'k']
                    , setLAB: ['L', 'A', 'B']
                },
                channels = [],
                converters = [],
                setter = null,
                pattern;

            pattern = format.replace(/\\?[argbhsvcmykLAB][xdfp]|[.*+?^$(){}|[\]\\]/g, function (variable) {
                if (variable.length === 1) {
                    return '\\' + variable;
                }
                if (variable.startsWith('\\')) {
                    return variable.slice(1);
                }

                var channel = variable.charAt(0),
                    type = variable.charAt(1);

                channels.push(channel);
                converters.push(typeConverters[type]);
                if (setters[channel]) {
                    setter = setters[channel];
                }

                return typeRegexps[type];
            });

            if (!setter) return;

            const channelIndices = setterChannels[setter].map(channel => channels.indexOf(channel));
            if (channelIndices.includes(-1)) return;

            const values = new RegExp('^' + pattern + '$').exec(text);
            if (!values) return;

            const args = channelIndices.map(index => converters[index](values[index + 1]));
            const color = new registry.Color();
            color[setter](...args);

            const alphaIndex = channels.indexOf('a');
            if (alphaIndex !== -1) color.setAlpha(converters[alphaIndex](values[alphaIndex + 1]));
            return color;
        },

        _parseColor: function (text) {
            var that = this,
                color;

            var formats = Array.isArray(that.options.colorFormat)
                ? that.options.colorFormat
                : [that.options.colorFormat];

            each(formats, function (index, format) {
                if (registry.parsers[format]) {
                    color = registry.parsers[format](text, that);
                } else {
                    color = that._parseFormat(format, text);
                }

                if (color) {
                    return false;
                }
            });

            if (!color) {
                // fallback; check all registered parsers
                each(registry.parsers, function (name, parser) {
                    color = parser(text, that);
                    if (color) {
                        return false;
                    }
                });
            }

            if (color) {
                return color;
            }

            return false;
        },

        _exactName: function (color) {
            var name = false;

            this._eachSwatch(function (n, swatch) {
                if (color.equals(new registry.Color(swatch.r, swatch.g, swatch.b))) {
                    name = n;
                    return false;
                }
            });

            return name;
        },

        _closestName: function (color) {
            var rgb = color.getRGB(),
                distance = null,
                name = false,
                d;

            this._eachSwatch(function (n, swatch) {
                d = color.distance(new registry.Color(swatch.r, swatch.g, swatch.b));
                if (d < distance || distance === null) {
                    name = n;
                    if (d <= 1e-20) { // effectively 0 by maximum rounding error
                        return false; // can't get much closer than 0
                    }
                    distance = d; // safety net
                }
            });

            return name;
        },

        _formatColor: function (formats, color) {
            var that = this,
                text = null,
                types = {
                    'x': function (v) {
                        return _intToHex(v * 255);
                    }
                    , 'd': function (v) {
                        return Math.round(v * 255);
                    }
                    , 'f': function (v) {
                        return v;
                    }
                    , 'p': function (v) {
                        return v * 100.;
                    }
                };

            if (!Array.isArray(formats)) {
                formats = [formats];
            }

            each(formats, function (index, format) {
                if (registry.writers[format]) {
                    text = registry.writers[format](color, that);
                    return (text === false);
                } else {
                    const spaces = {};
                    text = format.replace(/\\?[argbhsvcmykLAB][xdfp]/g, function (m) {
                        if (m.match(/^\\/)) {
                            return m.slice(1);
                        }
                        const channel = m.charAt(0);
                        const convert = types[m.charAt(1)];
                        if (channel === 'a') return convert(color.getAlpha());

                        const getter = formatChannelGetters[channel];
                        spaces[getter] ??= color[getter]();
                        return convert(spaces[getter][channel.toLowerCase()]);
                    });
                    return false;
                }
            });

            return text;
        }
    }));

    ColorPicker._createJQueryPickerAdapter = createJQueryPickerAdapter;

    return Object.assign(ColorPicker, registry);
}));
