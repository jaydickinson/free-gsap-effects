/**
 * Loading Screen Counter
 *
 * Numerals the size of the screen count the page's real load progress. At 100
 * the hole in the last zero opens onto the page, and the view flies through it.
 *
 * @plugins none (GSAP core only)
 * @techniques load-sequence, count-up, mask-reveal, page-transition
 */

/* The numerals are drawn here, not set in a font, for three reasons: the
   counter never waits for a webfont, it can be stretched to any screen without
   thinning its strokes, and the script knows exactly where the hole in the
   zero is.

   A glyph is drawn on a grid where one unit is one stroke. w and h are the
   numeral's size in strokes, so a wider cell gets a wider numeral, not a
   distorted one. Each function returns two paths: one to fill, one to stroke. */
const GLYPHS = (function buildGlyphs() {
    /* A line through points of [x, y, corner radius]. */
    function line(points, closed) {
        const n = points.length;
        const along = function (from, to, distance) {
            const dx = to[0] - from[0];
            const dy = to[1] - from[1];
            const length = Math.hypot(dx, dy) || 1;
            return (from[0] + dx / length * distance) + ' ' + (from[1] + dy / length * distance);
        };
        return points.map(function (p, i) {
            const command = i ? 'L' : 'M';
            const r = p[2] || 0;
            const isEnd = !closed && (i === 0 || i === n - 1);
            if (isEnd || !r) return command + p[0] + ' ' + p[1];
            const before = points[(i - 1 + n) % n];
            const after = points[(i + 1) % n];
            return command + along(p, before, r)
                + 'C' + along(p, before, r * 0.36) + ' ' + along(p, after, r * 0.36) + ' ' + along(p, after, r);
        }).join('') + (closed ? 'Z' : '');
    }

    /* The corner radius of the round numerals, on the centre of the stroke. */
    function bend(w, h) { return Math.min((w - 1) / 2, h / 4, 1.3); }

    const glyphs = {
        1: function (w, h) {
            return [line([[0, 1.35], [w - 1, 0], [w, 0], [w, h], [w - 1, h], [w - 1, 1.55], [0, 2.45]], true), ''];
        },
        2: function (w, h) {
            const r = bend(w, h);
            const turn = Math.min(r, h * 0.48 - 0.5 - r);
            return ['', line([[0.5, h * 0.36], [0.5, 0.5, r], [w - 0.5, 0.5, r], [w - 0.5, h * 0.48, turn],
                [0.5, h - 1.2, 0.6], [0.5, h - 0.5], [w, h - 0.5]])];
        },
        3: function (w, h) {
            const r = bend(w, h);
            const waist = [w - 0.5, h / 2, r * 0.75];
            return ['', line([[0.5, h * 0.34], [0.5, 0.5, r], [w - 0.5, 0.5, r], waist, [w * 0.42, h / 2]])
                + line([[w * 0.42, h / 2], waist, [w - 0.5, h - 0.5, r], [0.5, h - 0.5, r], [0.5, h * 0.66]])];
        },
        4: function (w, h) {
            const stem = w - 1.45;
            const bar = h - 2;
            return [line([[stem, 0], [stem + 1, 0], [stem + 1, h], [stem, h]], true)
                + line([[0, bar], [w, bar], [w, bar + 1], [0, bar + 1]], true)
                + line([[stem - 0.15, 0], [stem + 0.9, 0], [1.1, bar + 0.1], [0, bar + 0.1]], true), ''];
        },
        5: function (w, h) {
            const r = bend(w, h);
            const waist = h / 2 - 0.25;
            return ['', line([[w - 0.15, 0.5], [0.5, 0.5], [0.5, waist], [w - 0.5, waist, r],
                [w - 0.5, h - 0.5, r], [0.5, h - 0.5, r], [0.5, h * 0.68]])];
        },
        6: function (w, h) {
            const r = bend(w, h);
            const waist = h / 2 - 0.15;
            return ['', line([[w - 0.5, h * 0.34], [w - 0.5, 0.5, r], [0.5, 0.5, r], [0.5, h - 0.5, r],
                [w - 0.5, h - 0.5, r], [w - 0.5, waist, r], [0.5, waist]])];
        },
        7: function (w, h) {
            return [line([[0, 0], [w, 0], [w, 1.1], [1.45, h], [0.35, h], [w - 1.2, 1], [0, 1]], true), ''];
        },
        8: function (w, h) {
            const r = bend(w, h);
            const waist = r * 0.8;
            return ['', line([[0.5, 0.5, r], [w - 0.5, 0.5, r], [w - 0.5, h / 2, waist], [0.5, h / 2, waist]], true)
                + line([[0.5, h / 2, waist], [w - 0.5, h / 2, waist], [w - 0.5, h - 0.5, r], [0.5, h - 0.5, r]], true)];
        },
        9: function (w, h) {
            const r = bend(w, h);
            const waist = h / 2 + 0.15;
            return ['', line([[0.5, h * 0.66], [0.5, h - 0.5, r], [w - 0.5, h - 0.5, r], [w - 0.5, 0.5, r],
                [0.5, 0.5, r], [0.5, waist, r], [w - 0.5, waist]])];
        },
        /* The hole in the zero, on its own, because it is also the door. */
        hole: function (w, h) {
            const r = Math.min((w - 2) / 2, (h - 2) / 2, 0.85);
            return line([[1, 1, r], [w - 1, 1, r], [w - 1, h - 1, r], [1, h - 1, r]], true);
        }
    };
    glyphs[0] = function (w, h) {
        const r = Math.min(w / 2, h / 2, 1.75);
        return [line([[0, 0, r], [w, 0, r], [w, h, r], [0, h, r]], true) + glyphs.hole(w, h), ''];
    };
    return glyphs;
})();

/* Runs straight away if the page is already parsed, and waits for it if not. */
(function onReady(init) {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})(function initLoadingCounter() {
    const html = document.documentElement;
    const overlay = document.querySelector('[data-loading-counter]');

    /* GSAP blocked or missing: give the page back at once. */
    if (!overlay || typeof gsap === 'undefined') {
        html.dataset.counter = 'done';
        document.dispatchEvent(new CustomEvent('loading-counter:complete', { detail: { skipped: true } }));
        return;
    }

    // ============================================
    // OPTIONS
    // ============================================
    function seconds(value, fallback) {
        const n = parseFloat(value);
        return n >= 0 ? n : fallback;
    }
    const CONFIG = {
        min: seconds(overlay.dataset.counterMin, 1.6),    // shortest count
        max: seconds(overlay.dataset.counterMax, 8),      // stop waiting for slow files
        once: overlay.dataset.counterOnce === 'true'      // once per browser session
    };
    const SEEN_KEY = 'loading-counter-seen';              // the head snippet reads this too
    const STEP = 0.24;   // seconds between numbers: slow enough to read, and not a flicker
    const GAP = 0.018;   // space round and between the numerals, as a share of the short side
    const ZERO = 3.3;    // width of a numeral, in strokes
    const ONE = 1.75;    // width of the 1 in 100, in strokes

    const heroes = gsap.utils.toArray('[data-counter-hero]');
    const reveals = gsap.utils.toArray('[data-counter-reveal]');
    const buttons = gsap.utils.toArray('[data-counter-replay]');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

    // ============================================
    // REAL PROGRESS: eager images, fonts, window load
    // ============================================
    let settled = 0;
    const tasks = Array.from(document.images)
        .filter(function (img) { return img.loading !== 'lazy'; })
        .map(function (img) {
            const loaded = img.complete ? Promise.resolve() : new Promise(function (resolve) {
                img.addEventListener('load', resolve, { once: true });
                img.addEventListener('error', resolve, { once: true });
            });
            /* Decoded as well as downloaded, so the photo is ready to paint. */
            return loaded.then(function () { return img.decode && img.decode(); });
        });
    if (document.fonts) tasks.push(document.fonts.ready);
    tasks.push(new Promise(function (resolve) {
        if (document.readyState === 'complete') resolve();
        else window.addEventListener('load', resolve, { once: true });
    }));
    const settle = function () { settled++; };
    tasks.forEach(function (task) { Promise.resolve(task).then(settle, settle); });

    // ============================================
    // DRAWING
    // ============================================
    const SVG = 'http://www.w3.org/2000/svg';
    function make(name, parent, className) {
        const el = document.createElementNS(SVG, name);
        if (className) el.setAttribute('class', className);
        parent.appendChild(el);
        return el;
    }
    const svg = make('svg', overlay, 'counter__art');
    svg.setAttribute('aria-hidden', 'true');
    const scene = make('g', svg);
    const ground = make('path', scene, 'counter__ground');
    ground.setAttribute('fill-rule', 'evenodd');
    /* A plug of ground colour in the hole. Sliding it up behind the zero
       uncovers the page; on a ground of the same colour nobody sees it go. */
    const plug = make('path', scene, 'counter__ground');

    /* Hundreds, tens, units. Each holds two numerals: one arriving, one leaving. */
    const cells = [1, 0, 0].map(function (digit) {
        const slot = function () {
            const g = make('g', scene, 'counter__ink');
            return { g: g, fill: make('path', g), stroke: make('path', g, 'counter__stroke') };
        };
        return { digit: digit, last: digit, roll: 1, now: slot(), old: slot() };
    });

    const status = document.createElement('p');
    status.className = 'counter__status';
    status.setAttribute('role', 'status');
    overlay.appendChild(status);

    /* Everything on screen is drawn from these four numbers and the size of
       the window, so a resize at any moment only has to draw again. */
    const state = { hundred: 0, open: 0, fly: 0 };

    function drawSlot(slot, digit, box, x, y) {
        const paths = GLYPHS[digit](box.w / box.sx, box.h / box.sy);
        slot.fill.setAttribute('d', paths[0]);
        slot.fill.setAttribute('fill-rule', digit === 0 ? 'evenodd' : 'nonzero');
        slot.stroke.setAttribute('d', paths[1]);
        slot.g.setAttribute('transform', 'translate(' + x + ' ' + y + ') scale(' + box.sx + ' ' + box.sy + ')');
    }

    /* Where the three numerals sit. Wide screens: one row, the full height.
       Tall screens: two rows, and the last numeral has the lower one to itself.
       As q goes from 0 to 1 the first row makes room for the 1,
       which arrives from beyond the left edge. */
    function layout(W, H, q) {
        const gap = Math.max(8, Math.min(W, H) * GAP);
        const stacked = W / H < 0.85;
        const h = stacked ? (H - gap * 3) / 2 : H - gap * 2;
        const boxes = [];

        function box(x, y, units, sx) {
            /* sx and sy are the stroke widths across and down. */
            return { x: x, y: y, w: units * sx, h: h, sx: sx, sy: Math.min(sx * 0.78, h * 0.19) };
        }
        const wide = stacked ? 1 : 2;   // full-width numerals sharing the first row
        const sx = (W - gap * (wide + 1 + q)) / (ONE * q + ZERO * wide);
        const start = gap + (ONE * sx + gap) * q;
        boxes.push(box(start - gap - ONE * sx, gap, ONE, sx));
        for (let i = 0; i < wide; i++) boxes.push(box(start + i * (ZERO * sx + gap), gap, ZERO, sx));
        if (stacked) boxes.push(box(gap, gap * 2 + h, ZERO, (W - gap * 2) / ZERO));
        return { boxes: boxes, stacked: stacked };
    }

    function render() {
        const W = overlay.clientWidth;
        const H = overlay.clientHeight;
        if (!W || !H) return;
        const plan = layout(W, H, state.hundred);

        cells.forEach(function (cell, i) {
            const box = plan.boxes[i];
            /* Rows roll sideways and columns roll upwards, so a numeral always
               leaves by the edge of the screen and never crosses another. */
            const dx = plan.stacked ? W : 0;
            const dy = plan.stacked ? 0 : H;
            const left = 1 - cell.roll;
            drawSlot(cell.now, cell.digit, box, box.x + dx * left, box.y + dy * left);
            if (cell.roll < 1) drawSlot(cell.old, cell.last, box, box.x - dx * cell.roll, box.y - dy * cell.roll);
            cell.old.g.style.display = cell.roll < 1 ? '' : 'none';
        });
        cells[0].now.g.style.display = state.hundred ? '' : 'none';

        /* The hole, in screen pixels. The opening in the ground is cut a little
           larger and hides under the numeral, so the photo meets clean ink. */
        const last = plan.boxes[2];
        const cx = last.x + last.w / 2;
        const cy = last.y + last.h / 2;
        const hole = function (grow) {
            const place = function (_, x, y) {
                return (cx + (x * last.sx + last.x - cx) * grow).toFixed(2) + ' '
                    + (cy + (y * last.sy + last.y - cy) * grow).toFixed(2);
            };
            return GLYPHS.hole(last.w / last.sx, last.h / last.sy).replace(/(-?[\d.e-]+) (-?[\d.e-]+)/g, place);
        };
        const isOpen = state.open > 0;
        ground.setAttribute('d', 'M0 0H' + W + 'V' + H + 'H0Z' + (isOpen ? hole(1.05) : ''));
        plug.style.display = isOpen && state.open < 1 ? '' : 'none';
        if (isOpen && state.open < 1) {
            plug.setAttribute('d', hole(1.1));
            plug.setAttribute('transform', 'translate(0 ' + -state.open * last.h + ')');
        }

        /* The view drifts towards the middle of the window as it flies, so the
           ink clears both sides together. How far to fly: until an ellipse
           inside the hole, by then centred, reaches the window's corners.
           Zooming by a power keeps the speed even. */
        const across = last.w / 2 - last.sx;
        const down = last.h / 2 - last.sy;
        const zoom = Math.pow(Math.hypot(W / 2 / across, H / 2 / down), state.fly);
        const drift = state.fly * state.fly;
        const x = cx + (W / 2 - cx) * drift - cx * zoom;
        const y = cy + (H / 2 - cy) * drift - cy * zoom;
        scene.setAttribute('transform', 'translate(' + x + ' ' + y + ') scale(' + zoom + ')');
    }

    // ============================================
    // SEQUENCE
    // ============================================
    const ctx = gsap.context(function () {});
    const api = { done: false, replay: play, revert: revert };
    let sequence = null;
    let covered = [];
    let focusBack = null;
    let running = false;
    let began, value, shown, lastStep;

    /* While the page is covered it cannot be tabbed to, clicked or read out. */
    function cover() {
        uncover();
        covered = Array.from(document.body.children).filter(function (el) {
            return el !== overlay && !el.inert && !/^(SCRIPT|STYLE|TEMPLATE)$/.test(el.tagName);
        });
        covered.forEach(function (el) { el.inert = true; });
    }
    function uncover() {
        covered.forEach(function (el) { el.inert = false; });
        covered = [];
    }

    function rollTo(number, duration) {
        const digits = [1, Math.floor(number / 10) % 10, number % 10];
        cells.forEach(function (cell, i) {
            if (cell.digit === digits[i]) return;
            cell.last = cell.digit;
            cell.digit = digits[i];
            gsap.fromTo(cell, { roll: 0 }, { roll: 1, duration: duration, ease: 'power3.out', overwrite: true });
        });
    }

    /* Runs every frame while counting. The number chases whichever is lower:
       what has really loaded, or the minimum time. It stops at 99 until both
       are complete, and it cannot go down. */
    function count(time, delta) {
        const elapsed = (performance.now() - began) / 1000;
        const loaded = elapsed >= CONFIG.max ? 1 : settled / tasks.length;
        const allowed = CONFIG.min ? Math.min(1, elapsed / CONFIG.min) : 1;
        const target = Math.min(loaded, allowed) * 100;
        value += Math.max(0, target - value) * (1 - Math.exp(-delta / 90));

        if (elapsed - lastStep >= STEP) {
            if (target >= 100) {
                gsap.ticker.remove(count);
                ctx.add(open);
            } else if (Math.min(99, Math.floor(value)) > shown) {
                shown = Math.min(99, Math.floor(value));
                lastStep = elapsed;
                ctx.add(function () { rollTo(shown, STEP * 0.9); });
            }
        }
        render();
    }

    /* 100, a look through the hole, then the flight. */
    function open() {
        rollTo(0, 0.34);
        sequence = gsap.timeline({ onUpdate: render });
        sequence
            .to(state, { hundred: 1, duration: 0.5, ease: 'power3.inOut' }, 0.04)
            .to(state, { open: 1, duration: 0.3, ease: 'power2.inOut' }, 0.4)
            .add('push', 0.86)
            .to(state, { fly: 1, duration: 1, ease: 'power2.in' }, 'push')
            .call(finish, null, 'push+=1');

        if (heroes.length) {
            sequence.to(heroes, { scale: 1, duration: 1.4, ease: 'power2.inOut', clearProps: 'transform,transformOrigin,willChange' }, 'push');
        }
        if (reveals.length) {
            sequence.to(reveals, {
                y: 0, opacity: 1, duration: 0.7, stagger: 0.07, ease: 'power3.out', clearProps: 'transform,opacity'
            }, 'push+=0.66');
        }
    }

    /* The photo waits slightly enlarged and settles towards the hole, so what
       you see in the window stays put. Set up at the start rather than at 100:
       the browser then prepares the enlarged photo while the count is running,
       not in the frame where the hole opens. */
    function aimHeroes() {
        const last = layout(overlay.clientWidth, overlay.clientHeight, 1).boxes[2];
        heroes.forEach(function (hero) {
            gsap.set(hero, { scale: 1 });
            const rect = hero.getBoundingClientRect();
            const x = last.x + last.w / 2 - rect.left;
            const y = last.y + last.h / 2 - rect.top;
            gsap.set(hero, { scale: 1.12, transformOrigin: x + 'px ' + y + 'px', willChange: 'transform' });
        });
    }

    function onResize() {
        if (!state.fly) aimHeroes();
        render();
    }

    function complete(skipped) {
        api.done = true;
        html.dataset.counter = 'done';
        document.dispatchEvent(new CustomEvent('loading-counter:complete', { detail: { skipped: skipped } }));
    }

    function finish() {
        if (!running) return;
        running = false;
        gsap.ticker.remove(count);
        window.removeEventListener('resize', onResize);
        uncover();
        if (CONFIG.once) {
            try { sessionStorage.setItem(SEEN_KEY, '1'); } catch (e) { /* storage blocked */ }
        }
        status.textContent = 'Page loaded';
        complete(false);
        if (focusBack && focusBack.isConnected) focusBack.focus({ preventScroll: true });
        focusBack = null;
    }

    /* Drop everything mid-sequence and leave the page as it was written. */
    function stop() {
        gsap.ticker.remove(count);
        if (sequence) sequence.kill();
        sequence = null;
        gsap.killTweensOf(cells);
        gsap.set(heroes.concat(reveals), { clearProps: 'transform,transformOrigin,willChange,opacity' });
    }

    function play() {
        if (reduced.matches) return;
        /* A second replay restarts, and still returns focus to the button. */
        if (!running) focusBack = document.activeElement !== document.body ? document.activeElement : null;
        stop();
        running = true;
        api.done = false;
        began = performance.now();
        value = 0;
        shown = 0;
        lastStep = 0;
        Object.assign(state, { hundred: 0, open: 0, fly: 0 });
        cells.forEach(function (cell, i) { cell.digit = cell.last = i ? 0 : 1; cell.roll = 1; });

        html.dataset.counter = 'running';
        cover();
        status.textContent = 'Loading';
        ctx.add(function () {
            if (reveals.length) gsap.set(reveals, { y: 32, opacity: 0 });
            aimHeroes();
        });
        render();
        window.addEventListener('resize', onResize);
        gsap.ticker.add(count);
    }

    /* Replay buttons are written with the hidden attribute, and only appear
       when there is a working sequence behind them. */
    function showButtons() {
        buttons.forEach(function (button) { button.hidden = reduced.matches; });
    }

    /* Reduced motion switched on halfway through: go straight to the page. */
    function onMotionChange() {
        showButtons();
        if (reduced.matches && running) {
            stop();
            finish();
        }
    }

    function revert() {
        const wasRunning = running;
        stop();
        running = false;
        uncover();
        window.removeEventListener('resize', onResize);
        reduced.removeEventListener('change', onMotionChange);
        buttons.forEach(function (button) {
            button.removeEventListener('click', play);
            button.hidden = true;
        });
        ctx.revert();
        svg.remove();
        status.remove();
        html.dataset.counter = 'done';
        if (wasRunning && focusBack && focusBack.isConnected) focusBack.focus({ preventScroll: true });
        if (window.loadingCounter === api) delete window.loadingCounter;
    }

    // ============================================
    // START
    // ============================================
    window.loadingCounter = api;
    buttons.forEach(function (button) { button.addEventListener('click', play); });
    showButtons();
    reduced.addEventListener('change', onMotionChange);

    /* The head snippet has already said "done" for a repeat visit, for reduced
       motion, or because this script arrived too late to be welcome. */
    let seen = false;
    try { seen = CONFIG.once && !!sessionStorage.getItem(SEEN_KEY); } catch (e) { /* storage blocked */ }
    if (html.dataset.counter === 'done' || seen || reduced.matches) complete(true);
    else play();
});
