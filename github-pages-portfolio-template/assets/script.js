/**
 * GitHub Pages Portfolio
 *
 * One script for every page. The graph: measures the page and draws the main
 * line, and any branches, behind it. The commits: a range input that changes a
 * project's screen from one version to the next. The rest is small: the copy
 * button, and the line between one page and another.
 *
 * Nothing here knows how many projects or commits there are, or what they are
 * called. Add, remove or reorder them in the page and the graph follows. A page
 * with none of them still gets its line.
 *
 * The page is measured and drawn before GSAP is needed. Without GSAP, or with
 * reduced motion on, the graph is drawn complete and versions change at once.
 *
 * @plugins ScrollTrigger
 */
(function onReady(init) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})(function initPortfolio() {

    /* How far down the window the line is drawn to, as a share of its height. */
    const DRAW_AT = 0.8;
    /* Rows the screen is cut into when a version changes, and how much later
       than the first row each one starts. */
    const ROW_DELAY = [0.1, 0.3, 0, 0.22, 0.42, 0.14, 0.34, 0.05, 0.26];
    const ROW_SPREAD = 0.42;
    /* Share of the scroll between two commits that rests on one of them. */
    const HOLD = 0.4;

    const root = document.documentElement;
    const page = document.querySelector('[data-graph]');
    if (!page) return;
    root.classList.add('js-ready');

    const SVG = 'http://www.w3.org/2000/svg';
    const phone = window.matchMedia('(max-width: 899px)');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const undo = [];
    /* live: the drawing follows the scroll. motion: GSAP is running it.
       settled: skip the opening animation, because the visitor came from
       another page of this site or went back to this one. */
    let live = !reduce.matches;
    let motion = false;
    let settled = root.classList.contains('is-settled');
    let alive = true;
    let context = null;

    const clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
    const listen = function (el, type, fn) {
        el.addEventListener(type, fn);
        undo.push(function () { el.removeEventListener(type, fn); });
    };
    const make = function (tag, className, parent) {
        const el = document.createElement(tag);
        el.className = className;
        parent.appendChild(el);
        undo.push(function () { el.remove(); });
        return el;
    };

    // ======================================================================
    // LETTER STEMS
    // The main line grows out of an upright stroke in the name and ends as an
    // upright stroke in the contact heading. Both are found by drawing each
    // letter to a small canvas and looking for columns that are solid ink, so
    // any name and any font will do.
    // ======================================================================

    const SIZE = 320;          /* letter size on the canvas */
    const WIDE = SIZE * 1.8;
    const BASE = SIZE * 1.3;   /* where its baseline sits */
    const PAD = SIZE * 0.2;
    const canvas = document.createElement('canvas');
    canvas.width = WIDE;
    canvas.height = BASE;
    const pen = canvas.getContext('2d', { willReadFrequently: true });
    const known = {};

    /* Upright strokes in one letter, in em: { x: centre, w: width, y: end }.
       y is the distance of the stroke's end above the baseline. With loose set
       it settles for wherever the letter touches the baseline (or its own top),
       for names like Voss that have no upright strokes at all. */
    function letterStems(letter, font, fromTop, loose) {
        const key = letter + fromTop + loose + font;
        if (known[key]) return known[key];
        pen.font = '400 ' + SIZE + 'px ' + font;
        pen.clearRect(0, 0, WIDE, BASE);
        pen.fillText(letter, PAD, BASE);
        const data = pen.getImageData(0, 0, WIDE, BASE).data;
        const ink = function (x, y) { return data[(y * WIDE + x) * 4 + 3] > 127; };
        const found = known[key] = [];
        /* How far the ink runs, left to right, through one point. */
        const run = function (x, y) {
            let a = x;
            let b = x;
            while (a > 0 && ink(a - 1, y)) a--;
            while (b < WIDE - 1 && ink(b + 1, y)) b++;
            return b - a + 1;
        };
        let edge = BASE - 4;
        if (fromTop) {
            edge = 0;
            while (edge < BASE && !data.subarray(edge * WIDE * 4, (edge + 1) * WIDE * 4).some(Boolean)) edge++;
            edge += 4;
        }
        let start = -1;
        for (let x = 0; x <= WIDE; x++) {
            let solid = false;
            if (x < WIDE && loose) {
                solid = ink(x, edge);
            } else if (x < WIDE && fromTop) {
                let top = 0;
                while (top < BASE && !ink(x, top)) top++;
                solid = BASE - top > SIZE * 0.62;
                for (let y = top; solid && y < top + SIZE * 0.42; y++) solid = ink(x, y);
            } else if (x < WIDE) {
                solid = true;
                for (let y = BASE - 4; solid && y > BASE - SIZE * 0.24; y--) solid = ink(x, y);
            }
            if (solid && start < 0) start = x;
            if (!solid && start >= 0) {
                const width = loose ? Math.min((x - start) / SIZE, 0.2) : (x - start) / SIZE;
                const centre = (start + x) >> 1;
                let y = BASE;
                if (fromTop) { y = 0; while (!ink(centre, y)) y++; }
                /* Slanted strokes overlap themselves for a few columns. A real
                   upright is no wider than that somewhere along its length. */
                let upright = loose;
                for (let k = 0.04; !upright && k < (fromTop ? 0.4 : 0.23); k += 0.02) {
                    const row = Math.round(fromTop ? y + k * SIZE : BASE - k * SIZE);
                    upright = run(centre, row) < (x - start) * 1.12;
                }
                if (upright && width > 0.05 && width < 0.36) {
                    found.push({ x: ((start + x) / 2 - PAD) / SIZE, w: width, y: (BASE - y) / SIZE });
                }
                start = -1;
            }
        }
        return found;
    }

    /* The stem nearest to x in the last line of an element, in page pixels. */
    function findStem(el, x, fromTop, origin) {
        const line = el && Array.from(el.querySelectorAll('span')).pop();
        const text = line && line.firstChild;
        if (!text || text.nodeType !== 3) return null;
        const style = getComputedStyle(line);
        const size = parseFloat(style.fontSize);
        const range = document.createRange();
        let best = null;
        for (let i = 0, loose = false; i < text.length; i++) {
            const letter = text.data[i];
            if (!letter.trim()) continue;
            range.setStart(text, i);
            range.setEnd(text, i + 1);
            const box = range.getBoundingClientRect();
            const stems = letterStems(letter, style.fontFamily, fromTop, loose);
            pen.font = '400 ' + SIZE + 'px ' + style.fontFamily;
            const metrics = pen.measureText(letter);
            const rise = metrics.fontBoundingBoxAscent / (metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent);
            const baseline = box.top + box.height * rise - origin.top;
            stems.forEach(function (stem) {
                /* Drawing on from the right-hand stroke of a u makes it a y. */
                if (!fromTop && !loose && stem.x > metrics.width / SIZE * 0.6) return;
                const at = { x: box.left - origin.left + stem.x * size, w: stem.w * size, y: baseline - stem.y * size, loose: loose };
                if (!best || Math.abs(at.x - x) < Math.abs(best.x - x) - 1) best = at;
            });
            /* No upright stroke, or only one far along the line: go round
               again and take the lowest point of the first letter. */
            const far = !fromTop && best && best.x > origin.width * 0.2;
            if (i === text.length - 1 && (!best || far) && !loose) { loose = true; best = null; i = -1; }
        }
        return best;
    }

    /* Names wider than the estimate in the stylesheet are scaled down to fit.
       With data-fit="each" every line is sized by itself. */
    function fitLines(el) {
        if (!el) return;
        const rows = Array.from(el.querySelectorAll('span'));
        const room = el.parentElement.clientWidth - parseFloat(getComputedStyle(el.parentElement).paddingLeft) * 2;
        const shrink = function (box, widest) {
            if (widest > room) box.style.fontSize = parseFloat(getComputedStyle(box).fontSize) * room / widest + 'px';
        };
        if (el.dataset.fit === 'each') {
            rows.forEach(function (row) { row.style.fontSize = ''; shrink(row, row.offsetWidth); });
        } else {
            el.style.fontSize = '';
            shrink(el, Math.max.apply(null, rows.map(function (row) { return row.offsetWidth; })));
        }
    }

    // ======================================================================
    // GRAPH
    // ======================================================================

    const nameEl = page.querySelector('[data-stem-from]');
    const endEl = page.querySelector('[data-stem-to]');
    const button = page.querySelector('[data-line-to]');
    const intro = page.querySelector('[data-intro]');
    const lanes = Array.from(page.querySelectorAll('[data-lane]'));
    const strips = Array.from(page.querySelectorAll('[data-strip]')).map(function (el) { return { el: el, drawn: 0, byScroll: el.dataset.strip === 'scroll' }; });
    const draw = { tip: 0 };
    let lines = [];
    let marks = [];
    let posts = [];       /* the upright stretches of the main line */
    let lineWidth = 0;
    let firstY = 0;

    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', 'graph');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    page.insertBefore(svg, page.firstChild);
    undo.push(function () { svg.remove(); });

    /* Sides alternate in page order, whatever the markup says. */
    lanes.forEach(function (el, i) { el.dataset.side = i % 2 ? 'right' : 'left'; });

    /* Quarter turn of radius r. Turning right-hand or left-hand is the sweep. */
    const turn = function (r, sweep, x, y) { return 'A' + r + ' ' + r + ' 0 0 ' + sweep + ' ' + x + ' ' + y; };

    function addPath(d, color, width) {
        const el = document.createElementNS(SVG, 'path');
        el.setAttribute('d', d);
        el.setAttribute('stroke', color);
        el.setAttribute('stroke-width', width);
        svg.appendChild(el);
        return el;
    }

    /* Works out, for points along a path, how far down the page the drawing
       has to be for that point to show. Upright parts show as you reach them.
       Inside a span, sideways travel is given a share of the scroll as well, so
       a line crossing the page is seen to cross it. A span can also be told to
       finish early, by a third number. */
    function trackPath(el, spans) {
        const length = el.getTotalLength();
        const count = Math.max(8, Math.ceil(length / 14));
        const points = [];
        for (let i = 0; i <= count; i++) points.push(el.getPointAtLength(length * i / count));
        const need = points.map(function (p) { return p.y; });
        spans.forEach(function (span) {
            const inside = [];
            points.forEach(function (p, i) { if (p.y >= span[0] - 0.5 && p.y <= span[1] + 0.5) inside.push(i); });
            const cost = [0];
            for (let k = 1; k < inside.length; k++) {
                const a = points[inside[k - 1]];
                const b = points[inside[k]];
                cost.push(cost[k - 1] + Math.abs(b.y - a.y) + Math.abs(b.x - a.x) * 0.25);
            }
            const total = cost[cost.length - 1] || 1;
            inside.forEach(function (i, k) { need[i] = span[0] + ((span[2] || span[1]) - span[0]) * cost[k] / total; });
        });
        for (let i = 1; i < need.length; i++) need[i] = Math.max(need[i], need[i - 1]);
        return { el: el, length: length, need: need, points: points };
    }

    function paint() {
        const tip = live ? draw.tip : Infinity;
        lines.forEach(function (line) {
            const need = line.need;
            const last = need.length - 1;
            let shown = 1;
            if (tip < need[last]) {
                let lo = 0;
                let hi = last;
                while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (need[mid] <= tip) lo = mid; else hi = mid; }
                shown = tip <= need[0] ? 0 : (lo + clamp((tip - need[lo]) / (need[hi] - need[lo] || 1), 0, 1)) / last;
            }
            if (shown === line.shown) return;
            line.shown = shown;
            line.el.style.visibility = shown ? '' : 'hidden';
            line.el.style.strokeDasharray = shown < 1 ? line.length * shown + ' ' + (line.length + 9) : '';
        });
        marks.forEach(function (mark) { mark.el.classList.toggle('is-on', tip >= mark.need); });
        strips.forEach(function (strip) {
            if (!strip.byScroll) return;
            /* Out as the line passes, back in as it goes back up. Never left
               halfway, because there are words on it. */
            const out = tip >= strip.y ? 1 : 0;
            if (out === strip.out) return;
            strip.out = out;
            if (motion && strip.drawn >= 0) {
                gsap.to(strip, { drawn: out, duration: 0.7, ease: 'power3.out', overwrite: true, onUpdate: paintStrip, onUpdateParams: [strip] });
            } else {
                strip.drawn = out;
                paintStrip(strip);
            }
        });
    }

    /* A short ribbon is part SVG (the bend) and part HTML (the strip).
       drawn runs 0 to 1 over the two together. */
    function paintStrip(strip) {
        if (!strip.path) return;
        const done = live ? strip.drawn : 1;
        const width = strip.el.offsetWidth;
        const reach = done * (strip.length + width);
        strip.path.style.strokeDasharray = Math.min(reach, strip.length) + ' ' + (strip.length + 9);
        strip.path.style.visibility = done ? '' : 'hidden';
        strip.el.style.clipPath = done === 1 ? 'none' : 'inset(0 ' + (width - Math.max(0, reach - strip.length)) + 'px 0 0)';
    }

    function layout() {
        const small = phone.matches;
        page.style.removeProperty('--lane');
        fitLines(nameEl);
        fitLines(endEl);
        /* The introduction sits beside the last line of the name if it fits. */
        if (intro && nameEl) {
            intro.classList.remove('is-below');
            const line = Array.from(nameEl.querySelectorAll('span')).pop().getBoundingClientRect();
            intro.classList.toggle('is-below', !small && line.right + 24 > intro.getBoundingClientRect().left);
        }

        const origin = page.getBoundingClientRect();
        const width = page.clientWidth;
        const middle = function (el) { const r = el.getBoundingClientRect(); return r.top - origin.top + r.height / 2; };
        const top = function (el) { return el.getBoundingClientRect().top - origin.top; };
        const probe = function (name) {
            svg.style.width = 'var(' + name + ')';
            const value = parseFloat(getComputedStyle(svg).width);
            svg.style.width = '';
            return value;
        };

        /* Move the lane under the letter, unless that letter is far along. */
        const stem = findStem(nameEl, 0, false, origin);
        /* Joined to the point of a V, the line would make it a Y. It starts
           just underneath instead. */
        if (stem && stem.loose) { stem.y += probe('--rib') * 0.45; stem.w = probe('--rib') * 1.2; }
        if (stem && stem.x < width * (small ? 0.16 : 0.12)) page.style.setProperty('--lane', stem.x.toFixed(2) + 'px');

        const left = probe('--lane');
        const right = width - left;
        const bend = probe('--bend');
        const main = stem ? clamp(stem.w, probe('--rib') * 0.8, probe('--rib') * 1.7) : probe('--rib');
        const rib = Math.min(probe('--rib'), main);
        const ink = getComputedStyle(root).getPropertyValue('--ink').trim() || '#111219';

        svg.textContent = '';
        lines = [];
        posts = [];
        lineWidth = main;

        // ------------------------------------------------------ main line

        const firstStrip = strips[0] && top(strips[0].el);
        let x = stem ? stem.x : left;
        /* A letter thinner than the line widens into it over a short neck. */
        const thin = stem && stem.w < main - 1;
        const neck = thin ? main * 2 : 0;
        if (thin) {
            const y0 = stem.y - 3;
            const y1 = stem.y + neck;
            const a = stem.w / 2;
            const b = main / 2;
            addPath('M' + (x - a) + ' ' + y0 + 'C' + (x - a) + ' ' + (y0 + neck * 0.5) + ' ' + (x - b) + ' ' + (y1 - neck * 0.5) + ' ' + (x - b) + ' ' + y1 +
                'H' + (x + b) + 'C' + (x + b) + ' ' + (y1 - neck * 0.5) + ' ' + (x + a) + ' ' + (y0 + neck * 0.5) + ' ' + (x + a) + ' ' + y0 + 'Z', 'none', 0).style.fill = ink;
        }
        let d = 'M' + x + ' ' + (stem ? stem.y + (neck ? neck - 1 : -3) : 0);
        const spans = [];
        let postTop = stem ? stem.y + (neck || -3) : 0;
        const post = function (y) { posts.push({ x: x, top: postTop, bottom: y }); };
        firstY = stem ? stem.y : 0;

        /* Down to y, over to the next lane, and on down. */
        const cross = function (to, y, radius) {
            const gap = Math.abs(to - x);
            if (gap < 0.5) return;
            const r = Math.min(radius, gap / 2);
            const dir = to > x ? 1 : -1;
            d += 'V' + (y - r) + turn(r, dir > 0 ? 0 : 1, x + dir * r, y) + 'H' + (to - dir * r) + turn(r, dir > 0 ? 1 : 0, to, y + r);
            spans.push([y - r, y + r]);
            post(y - r);
            postTop = y + r;
            x = to;
        };

        if (stem && Math.abs(stem.x - left) > 0.5) {
            const below = intro && (small || intro.classList.contains('is-below'))
                ? top(intro) + parseFloat(getComputedStyle(intro).paddingTop) : firstStrip;
            const space = (below || stem.y + bend * 2) - stem.y;
            cross(left, stem.y + space * 0.45, space * 0.42);
        }
        if (!small) lanes.forEach(function (el) { cross(el.dataset.side === 'left' ? left : right, top(el), bend); });

        if (endEl) endEl.style.translate = '';
        const end = findStem(endEl, left, true, origin);
        const ending = page.querySelector('[data-line-end]');
        const slide = end ? (left - main / 2) - (end.x - end.w / 2) : 0;
        if (end && Math.abs(end.x - left) < main * 1.5 && endEl.getBoundingClientRect().left + endEl.querySelector('span').offsetWidth + slide < width - 4) {
            if (!small) cross(left, top(ending), bend);
            /* Nearly there already: slide the heading a few pixels so that the
               left edge of its letter meets the left edge of the line. */
            endEl.style.translate = slide.toFixed(2) + 'px 0';
            end.x = x;
        }
        if (button && !button.hidden) {
            /* Round a last corner and into the side of the button. */
            const box = button.getBoundingClientRect();
            const y = middle(button);
            const to = box.left - origin.left + box.height / 2;
            const r = Math.max(4, Math.min(bend, to - x, (y - firstY) * 0.8));
            post(y - r);
            d += 'V' + (y - r) + turn(r, 0, x + r, y) + 'H' + Math.max(to, x + r);
            spans.push([y - r, y + 1, y]);
        } else if (end) {
            cross(end.x, small ? end.y - 26 : top(ending), small ? 16 : bend);
            post(end.y + 3);
            d += 'V' + (end.y + 3);
        } else {
            const foot = ending ? top(ending) : page.offsetHeight;
            post(foot);
            d += 'V' + foot;
        }

        // ------------------------------------------------ short ribbons

        strips.slice().reverse().forEach(function (strip) {
            const box = strip.el.getBoundingClientRect();
            /* The browser draws boxes on whole pixels, so the bend has to be on
               them too or the join shows. */
            const high = Math.round(box.top - origin.top);
            const deep = Math.round(box.bottom - origin.top) - high;
            const y = high + deep / 2;
            const from = box.left - origin.left;
            const wide = deep > main * 0.98;
            const edge = left + main / 2 - 1;
            const lead = Math.min(from - edge, deep * 0.6) * 0.9;
            const r = Math.min(bend, from - left, y - firstY);
            strip.path = addPath(wide
                ? 'M' + edge + ' ' + (y - lead / 2) + 'H' + (from + 1)
                : 'M' + left + ' ' + (y - r) + turn(r, 0, left + r, y) + 'H' + (from + 1),
            getComputedStyle(strip.el).getPropertyValue('--c'), deep + (wide ? lead : 0));
            strip.length = strip.path.getTotalLength();
            strip.y = y;
            if (wide) {
                /* Wider than the line it leaves, as on phones: a plain bar,
                   trimmed to a shape that curves out of the line's edge. */
                const above = y - deep / 2;
                const below = y + deep / 2;
                const trim = document.createElementNS(SVG, 'clipPath');
                const shape = document.createElementNS(SVG, 'path');
                trim.id = 'trim-' + strips.indexOf(strip);
                shape.setAttribute('d', 'M' + edge + ' ' + (above - lead) + turn(lead, 0, edge + lead, above) + 'H' + (from + 2) + 'V' + below +
                    'H' + (edge + lead) + turn(lead, 1, edge, below - lead) + 'Z');
                trim.appendChild(shape);
                svg.appendChild(trim);
                strip.path.setAttribute('clip-path', 'url(#' + trim.id + ')');
            }
            if (strip.byScroll) { strip.out = strip.drawn = -1; }
            else paintStrip(strip);
        });

        // ----------------------------------------------------- branches

        projects.forEach(function (project) {
            const run = project.run.getBoundingClientRect();
            if (!project.turn) {
                /* No branch: these commits sit on the main line itself. */
                project.beads.forEach(function (bead, i) {
                    bead.need = run.top - origin.top + run.height * (i + 0.5) / project.count;
                });
                project.knobMark.need = project.beads[0].need;
                project.runLength = run.height;
                render(project);
                return;
            }
            const yr = middle(project.run);
            const yt = middle(project.turn);
            let path;
            let from;
            let to;
            if (small) {
                const next = probe('--lane-2');
                const back = (yt - yr) / 2;
                const start = top(project.el) + 10;
                const drop = bend * 2.2;
                from = start;
                to = yt + bend;
                path = 'M' + left + ' ' + start + 'C' + left + ' ' + (start + drop * 0.55) + ' ' + next + ' ' + (start + drop * 0.45) + ' ' + next + ' ' + (start + drop) +
                    'V' + (yr - bend) + turn(bend, 0, next + bend, yr) + 'H' + (run.right - origin.left) +
                    'A' + back + ' ' + back + ' 0 0 1 ' + (run.right - origin.left) + ' ' + yt +
                    'H' + (left + bend) + turn(bend, 0, left, to);
            } else {
                const y1 = Math.min(yr, yt);
                const y2 = Math.max(yr, yt);
                const r = Math.min(bend, (y2 - y1) / 2);
                const home = project.el.dataset.side === 'left' ? left : right;
                const far = home === left ? right : left;
                const s = home === left ? 1 : -1;
                const a = s > 0 ? 0 : 1;
                from = y1 - bend;
                to = y2 + bend;
                path = 'M' + home + ' ' + from + turn(bend, a, home + s * bend, y1) +
                    'H' + (far - s * r) + turn(r, 1 - a, far, y1 + r) + 'V' + (y2 - r) + turn(r, 1 - a, far - s * r, y2) +
                    'H' + (home + s * bend) + turn(bend, a, home, to);
            }
            const line = trackPath(addPath(path, project.color, rib), [[from, to, small || yr > yt ? yr - Math.min(140, (yr - from) / 2) : to]]);
            lines.push(line);
            project.beads.forEach(function (bead, i) {
                const at = run.left - origin.left + run.width * (i + 0.5) / project.count;
                const k = line.points.findIndex(function (p) { return Math.abs(p.y - yr) < 1 && p.x >= at; });
                bead.need = line.need[k < 0 ? line.need.length - 1 : k];
            });
            project.knobMark.need = project.beads[0].need;
            project.runLength = run.width;
            render(project);
        });

        lines.push(trackPath(addPath(d, ink, main), spans));

        paint();
    }

    // ======================================================================
    // COMMITS
    // project.at is the position along the branch: 0 is the first commit, 1 the
    // second, and 0.5 is halfway between them, with half of the screen changed.
    // ======================================================================

    const projects = Array.from(page.querySelectorAll('[data-project]')).map(function (el) {
        const project = {
            el: el,
            run: el.querySelector('[data-run]'),
            turn: el.querySelector('[data-turn]'),
            now: el.querySelector('[data-now]'),
            screen: el.querySelector('[data-screen]'),
            versions: Array.from(el.querySelectorAll('.version')),
            commits: Array.from(el.querySelectorAll('.commit')),
            color: getComputedStyle(el).getPropertyValue('--c').trim(),
            upright: el.dataset.axis === 'y',
            pick: null,
            beads: [], runLength: 0, current: -1, held: false, touched: false
        };
        project.count = project.versions.length;
        /* What the page shows with nothing moving: the one marked current. */
        project.rest = Math.max(0, project.versions.findIndex(function (v) { return v.classList.contains('is-current'); }));
        project.at = project.rest;
        el.style.setProperty('--n', project.count);
        return project;
    }).filter(function (project) { return project.count && project.run; });

    /* Outline of the changed part of the screen: one step per row. */
    function steps(p, lead) {
        const n = ROW_DELAY.length;
        let shape = 'polygon(0 0';
        for (let i = 0; i < n; i++) {
            let edge = clamp(p * (1 + ROW_SPREAD) - ROW_DELAY[i], 0, 1);
            edge = clamp(edge + lead * Math.min(1, edge * 8, (1 - edge) * 8), 0, 1) * 100;
            shape += ',' + edge.toFixed(2) + '% ' + (i / n * 100).toFixed(3) + '%,' + edge.toFixed(2) + '% ' + ((i + 1) / n * 100).toFixed(3) + '%';
        }
        return shape + ',0 100%)';
    }

    function render(project) {
        const at = clamp(project.at, 0, project.count - 1);
        const base = Math.min(Math.floor(at + 0.0005), project.count - 1);
        const part = Math.max(0, at - base);
        const moving = part > 0.0005;

        project.versions.forEach(function (el, i) {
            const shown = i === base || (moving && i === base + 1);
            el.style.visibility = shown ? 'visible' : 'hidden';
            el.style.zIndex = i === base ? 1 : 3;
            el.style.clipPath = moving && i === base + 1 ? steps(part, 0) : 'none';
        });
        project.wipe.style.visibility = moving ? 'visible' : 'hidden';
        project.wipe.style.zIndex = 2;
        if (moving) project.wipe.style.clipPath = steps(part, 0.045);

        project.knob.style.transform = (project.upright ? 'translateY(' : 'translateX(') + (project.runLength * (at + 0.5) / project.count).toFixed(2) + 'px)';

        /* After a click the label changes at once, ahead of HEAD. */
        const current = project.pick === null ? Math.round(at) : project.pick;
        if (current === project.current) return;
        project.current = current;
        project.commits.forEach(function (el, i) {
            el.classList.toggle('is-current', i === current);
            if (i === current) el.setAttribute('aria-current', 'true');
            else el.removeAttribute('aria-current');
        });
        if (project.now && project.commits[current]) project.now.innerHTML = project.commits[current].innerHTML;
    }

    /* What the slider says aloud. */
    function say(project, step) {
        const label = project.commits[step];
        if (project.range && label) project.range.setAttribute('aria-valuetext', label.querySelector('b').textContent);
    }

    /* Move to a commit. quick is for following a pointer. */
    function goTo(project, target, quick) {
        say(project, Math.round(target));
        project.pick = null;
        if (!motion) {
            project.at = Math.round(target);
            render(project);
            return;
        }
        if (!quick) project.pick = Math.round(target);
        render(project);
        const distance = Math.abs(target - project.at);
        context.add(function () {
            gsap.to(project, {
                at: target,
                duration: quick ? 0.22 : 0.45 + Math.min(0.7, distance * 0.3),
                ease: 'power2.out',
                overwrite: true,
                onUpdate: render,
                onUpdateParams: [project]
            });
        });
    }

    projects.forEach(function (project) {
        const run = project.run;
        project.wipe = make('div', 'wipe', project.screen);

        if (project.count > 1) {
            const range = make('input', 'range', run);
            range.type = 'range';
            range.min = 0;
            range.max = project.count - 1;
            range.step = 1;
            range.value = project.rest;
            range.setAttribute('aria-label', 'Commit shown for ' + project.el.querySelector('h2').textContent);
            project.range = range;
            say(project, project.rest);
            if (project.upright) {
                range.setAttribute('aria-orientation', 'vertical');
                /* Browsers disagree on which way the arrows go when upright. */
                listen(range, 'keydown', function (event) {
                    const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
                    if (!by) return;
                    event.preventDefault();
                    project.touched = true;
                    range.value = Number(range.value) + by;
                    goTo(project, Number(range.value));
                });
            }

            /* In the hand the range moves freely; let go and it is whole steps
               again, which puts it on the nearest commit. */
            let before = 0;
            const letGo = function (event) {
                if (!project.held) return;
                project.held = false;
                run.classList.remove('is-held');
                /* A cancel means the finger was scrolling the page, not
                   dragging, so put back what was there. */
                const target = event.type === 'pointercancel' ? before : Math.round(Number(range.value));
                range.step = 1;
                range.value = target;
                goTo(project, target);
            };
            listen(range, 'pointerdown', function (event) {
                if (event.button) return;
                project.held = project.touched = true;
                before = Math.round(Number(range.value));
                range.step = 'any';
                run.classList.add('is-held');
            });
            listen(range, 'input', function () {
                project.touched = true;
                goTo(project, Number(range.value), project.held);
            });
            listen(window, 'pointerup', letGo);
            listen(window, 'pointercancel', letGo);
            listen(range, 'blur', letGo);
        }

        for (let i = 0; i < project.count; i++) {
            const bead = make('span', 'bead', run);
            bead.style.setProperty('--i', i);
            const mark = { el: bead, need: 0 };
            project.beads.push(mark);
            marks.push(mark);
        }
        project.knob = make('span', 'knob' + (project.count > 1 ? '' : ' is-single'), run);
        project.knob.setAttribute('aria-hidden', 'true');
        project.knob.innerHTML = '<i>HEAD</i>';
        project.knobMark = { el: project.knob, need: 0 };
        marks.push(project.knobMark);

        project.commits.forEach(function (link, i) {
            const bead = project.beads[i] && project.beads[i].el;
            const warm = function () { if (bead) bead.classList.add('is-hot'); };
            const cool = function () { if (bead) bead.classList.remove('is-hot'); };
            listen(link, 'pointerenter', warm);
            listen(link, 'pointerleave', cool);
            listen(link, 'focus', warm);
            listen(link, 'blur', cool);
            /* A click moves HEAD and nothing else, so it should not leave a
               focus ring behind. Tab still reaches the link as usual. */
            listen(link, 'mousedown', function (event) { event.preventDefault(); });
            /* Without script the commits are links to the images, and a click
               with a modifier key still opens one in a new tab. */
            listen(link, 'click', function (event) {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                project.touched = true;
                if (project.range) project.range.value = i;
                goTo(project, i);
            });
        });
    });

    // ======================================================================
    // MENU
    // The bar sticks with CSS alone. This gives it a background once the page
    // has moved, and shows the name in it once the big name has gone by.
    // ======================================================================

    const bar = page.querySelector('[data-top]');
    const dress = function () {
        bar.classList.toggle('is-over', window.scrollY > 2);
        bar.classList.toggle('is-past', !!nameEl && nameEl.getBoundingClientRect().bottom < bar.offsetHeight);
    };
    if (bar) {
        dress();
        listen(window, 'scroll', dress);
        listen(window, 'resize', dress);
        undo.push(function () { bar.classList.remove('is-over', 'is-past'); });
    }

    /* Links within the page glide, so it is clear which way they went. */
    listen(page, 'click', function (event) {
        const link = event.target.closest('a[href^="#"]');
        if (!link || event.defaultPrevented || reduce.matches || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const id = link.hash.slice(1);
        const place = id === 'top' ? page : document.getElementById(id);
        if (!place) return;
        event.preventDefault();
        if (location.hash !== link.hash) history.pushState(null, '', link.hash);
        if (id === 'top') window.scrollTo({ top: 0, behavior: 'smooth' });
        else place.scrollIntoView({ behavior: 'smooth' });
        /* The keyboard carries on from where the page went. */
        place.setAttribute('tabindex', '-1');
        place.focus({ preventScroll: true });
    });

    // ======================================================================
    // START
    // ======================================================================

    let frame = 0;
    let seen = '';
    const measure = function () { return page.clientWidth + 'x' + page.offsetHeight; };
    const relayout = function () {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(function () {
            if (!alive || measure() === seen) return;
            layout();
            seen = measure();
            if (motion) ScrollTrigger.refresh();
            else if (live && settled) place();
        });
    };

    /* How far down the page the line is drawn for the current scroll position.
       The opening is drawn to the foot of the window, and the line reaches the
       end of the page when the scroll does. */
    function tipNow() {
        const tall = window.innerHeight;
        const limit = Math.max(1, root.scrollHeight - tall);
        const share = DRAW_AT + (1 - DRAW_AT) * clamp(window.scrollY / limit, 0, 1);
        return Math.max(tall, window.scrollY + tall * share) - (page.getBoundingClientRect().top + window.scrollY);
    }

    const follow = function () {
        const target = tipNow();
        if (target === draw.target) return;
        draw.target = target;
        gsap.to(draw, { tip: target, duration: 0.6, ease: 'power2.out', overwrite: true, onUpdate: paint });
    };

    /* Where the middle of a screen is, as a share of the window's height, when
       its commits start and finish moving. Where the commits are under the
       screen, that waits until they show. */
    function reach(project) {
        if (project.upright) return phone.matches ? [0.88, 0.52] : [0.72, 0.32];
        return phone.matches || project.el.dataset.side === 'right' ? [0.64, 0.26] : [0.74, 0.34];
    }

    /* What that is measured on. On a phone the picture of earlier work stays
       still while the jobs go past it, so there it is the list of jobs. On wider
       windows the two share a middle, so it does for both. */
    function gauge(project) {
        return project.upright ? project.run : project.screen;
    }

    /* Scroll progress through a project to a place on its branch. Each commit
       is held for a while, and the change to the next happens in between. */
    function commitAt(progress, count) {
        const place = progress * (count - 1);
        const from = Math.min(Math.floor(place), count - 2);
        const part = clamp((place - from - HOLD / 2) / (1 - HOLD), 0, 1);
        return from + part;
    }

    /* Put everything where the scroll position says it belongs, at once. This
       is what the page looks like on arrival from another page and on Back. */
    function place() {
        draw.tip = draw.target = tipNow();
        projects.forEach(function (project) {
            if (project.touched || project.count < 2) return;
            const box = gauge(project).getBoundingClientRect();
            const span = reach(project);
            const progress = (span[0] - (box.top + box.height / 2) / window.innerHeight) / (span[0] - span[1]);
            project.pick = null;
            project.goal = Math.round(commitAt(clamp(progress, 0, 1), project.count));
            project.at = project.goal;
            project.range.value = project.goal;
            say(project, project.goal);
            render(project);
        });
        strips.forEach(function (strip) {
            if (strip.byScroll) return;
            strip.drawn = 1;
            paintStrip(strip);
        });
        paint();
    }

    /* Put a project where the scroll says. The slider follows, so its value is
       right for the keyboard and for screen readers. */
    function scrubTo(project, target) {
        if (project.touched || target === project.goal) return;
        project.goal = target;
        project.pick = null;
        const step = Math.round(target);
        project.range.value = step;
        say(project, step);
        gsap.to(project, {
            at: target, duration: 0.4, ease: 'power2.out', overwrite: true,
            onUpdate: render, onUpdateParams: [project]
        });
    }

    /* Nothing moving: the graph complete, each project on its resting commit. */
    function still() {
        live = motion = false;
        root.classList.add('graph-still');
        projects.forEach(function (project) {
            project.scroll = null;
            project.pick = null;
            project.at = project.touched && project.range ? Math.round(Number(project.range.value)) : project.rest;
            if (project.range) project.range.value = project.at;
            say(project, project.at);
            render(project);
        });
        strips.forEach(paintStrip);
        lines.forEach(function (line) { line.shown = -1; });
        paint();
    }

    function startMotion() {
        live = motion = true;
        root.classList.remove('graph-still');
        if (settled) place();
        else {
            strips.forEach(function (strip, i) {
                if (strip.byScroll) return;
                strip.drawn = 0;
                paintStrip(strip);
                gsap.to(strip, {
                    drawn: 1, duration: 1.25, delay: 0.15 + i * 0.11, ease: 'power3.inOut',
                    onUpdate: paintStrip, onUpdateParams: [strip]
                });
            });
        }
        settled = true;

        /* Scrolling down takes each project from its first commit to its last,
           and scrolling up takes it back. Moving HEAD by hand overrides that
           until the project has left the window. */
        projects.forEach(function (project) {
            if (project.count < 2) return;
            const sync = function (self) { scrubTo(project, commitAt(self.progress, project.count)); };
            const land = function (self) { scrubTo(project, Math.round(commitAt(self.progress, project.count))); };
            project.scroll = ScrollTrigger.create({
                trigger: gauge(project),
                start: function () { return 'center ' + reach(project)[0] * 100 + '%'; },
                end: function () { return 'center ' + reach(project)[1] * 100 + '%'; },
                onUpdate: sync,
                onRefresh: land
            });
            ScrollTrigger.create({
                trigger: project.el,
                start: 'top bottom',
                end: 'bottom top',
                onToggle: function (self) {
                    if (self.isActive) return;
                    project.touched = false;
                    project.goal = null;
                    land(project.scroll);
                }
            });
        });

        /* Scrolling can stop halfway through a change. Finish it, whichever
           way is nearer, so a screen is never left in two versions. */
        const settle = function () {
            projects.forEach(function (project) {
                if (project.scroll && project.goal !== null) scrubTo(project, Math.round(project.goal));
            });
        };
        ScrollTrigger.addEventListener('scrollEnd', settle);

        ScrollTrigger.create({ start: 0, end: 'max', onUpdate: context ? context.add(null, follow) : follow, onRefresh: follow });
        follow();

        return function stopMotion() {
            ScrollTrigger.removeEventListener('scrollEnd', settle);
            still();
        };
    }

    /* Measure and draw. This needs the fonts but not GSAP, and normally runs
       before the first paint (see blocking="render" in the page's head). */
    let started = false;
    function start() {
        if (!alive || started) return;
        started = true;
        layout();
        seen = measure();
        if (!live) still();
        else if (settled) place();
        else { draw.tip = firstY; paint(); }
        if (begun) begin();

        /* Fetch and decode every version of a project a screen or so before it
           arrives, so the first change does not wait for a picture. */
        const near = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                near.unobserve(entry.target);
                entry.target.querySelectorAll('img').forEach(function (img) {
                    img.loading = 'eager';
                    img.decode().catch(function () {});
                });
            });
        }, { rootMargin: '120% 0px' });
        projects.forEach(function (project) { near.observe(project.screen); });
        undo.push(function () { near.disconnect(); });

        const observer = new ResizeObserver(relayout);
        observer.observe(page);
        undo.push(function () { observer.disconnect(); });
    }

    /* Hand over to GSAP once it has loaded, or settle for a still page. */
    let begun = false;
    function begin() {
        begun = true;
        if (!alive || !started || context) return;
        if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') { still(); return; }
        gsap.registerPlugin(ScrollTrigger);
        context = gsap.context(function () { return teardown; });
        /* window.gsapContext.revert() removes everything this file added. */
        window.gsapContext = context;
        context.add(function () {
            gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', startMotion);
        });
    }

    // ======================================================================
    // COPY BUTTON
    // ======================================================================

    const copyButton = page.querySelector('[data-copy]');
    if (copyButton) {
        const address = copyButton.dataset.copy;
        const status = page.querySelector('[role="status"]');
        let timer = 0;
        const done = function () {
            clearTimeout(timer);
            copyButton.classList.add('is-done');
            status.classList.remove('is-manual');
            status.textContent = '';
            requestAnimationFrame(function () { status.textContent = 'Copied ' + address; });
            timer = setTimeout(function () {
                copyButton.classList.remove('is-done');
                status.textContent = '';
            }, 2600);
        };
        /* No clipboard, or not allowed: show the address, selected, and try
           the old way. If that fails too it is there to copy by hand. */
        const byHand = function () {
            status.classList.add('is-manual');
            status.textContent = 'Copy this: ';
            const text = status.appendChild(document.createElement('span'));
            text.textContent = address;
            const selection = window.getSelection();
            selection.selectAllChildren(text);
            let worked = false;
            try { worked = document.execCommand('copy'); } catch (error) { /* left selected */ }
            if (!worked) return;
            selection.removeAllRanges();
            done();
        };
        copyButton.hidden = false;
        undo.push(function () { clearTimeout(timer); copyButton.hidden = true; copyButton.classList.remove('is-done'); });
        listen(copyButton, 'click', function () {
            if (navigator.clipboard) navigator.clipboard.writeText(address).then(done, byHand);
            else byHand();
        });
        /* The heading breaks the address over two lines. Copied by hand, it
           should still come out in one piece. */
        listen(document, 'copy', function (event) {
            if (String(window.getSelection()).replace(/\s/g, '') !== address) return;
            event.clipboardData.setData('text/plain', address);
            event.preventDefault();
        });
    }

    // ======================================================================
    // BETWEEN PAGES
    // The browser runs the transition (@view-transition in style.css). For as
    // long as it lasts, a plain block stands in for the stretch of main line in
    // the window, on the old page and on the new, and the browser moves one to
    // the other.
    // ======================================================================

    let block = null;
    function dropBlock() {
        if (block) block.remove();
        block = null;
    }
    function standIn() {
        dropBlock();
        if (!started) return;
        const box = page.getBoundingClientRect();
        const tip = live ? draw.tip : Infinity;
        let best = null;
        posts.forEach(function (post) {
            /* Pages open with the line on the left, so only that side counts. */
            if (post.x > box.width / 2) return;
            const top = Math.max(0, post.top + box.top);
            const bottom = Math.min(window.innerHeight, Math.min(post.bottom, tip) + box.top);
            if (bottom - top > 60 && (!best || bottom - top > best.height)) best = { x: post.x, top: top, height: bottom - top };
        });
        if (!best) return;
        block = document.createElement('div');
        block.className = 'main-line';
        block.setAttribute('aria-hidden', 'true');
        block.style.cssText = 'left:' + (box.left + best.x - lineWidth / 2) + 'px;top:' + best.top + 'px;width:' + lineWidth + 'px;height:' + best.height + 'px';
        document.body.appendChild(block);
    }
    undo.push(dropBlock);
    listen(window, 'pageswap', function (event) { if (event.viewTransition) standIn(); });
    listen(window, 'pagereveal', function (event) {
        if (started && live && settled && !motion) place();
        dropBlock();
        if (!event.viewTransition) return;
        standIn();
        event.viewTransition.finished.then(dropBlock, dropBlock);
    });
    /* On Back the browser may restore the scroll position a moment later. */
    listen(window, 'scroll', function () { if (started && live && settled && !motion) place(); });

    /* Puts the page back as it was before this script ran. */
    function teardown() {
        alive = false;
        cancelAnimationFrame(frame);
        undo.splice(0).reverse().forEach(function (fn) { fn(); });
        projects.forEach(function (project) {
            project.versions.forEach(function (el, i) {
                el.removeAttribute('style');
                el.classList.toggle('is-current', i === project.rest);
            });
            project.commits.forEach(function (el, i) { el.classList.toggle('is-current', i === project.rest); });
        });
        strips.forEach(function (strip) { strip.el.style.clipPath = ''; });
        page.style.removeProperty('--lane');
        page.querySelectorAll('[data-stem-from], [data-stem-from] span, [data-stem-to]').forEach(function (el) {
            el.style.fontSize = '';
            el.style.translate = '';
        });
        root.classList.remove('has-js', 'js-ready', 'graph-still', 'is-settled');
    }

    /* The letters have to be in their own font before they can be measured. The
       page's head asked for it early, so by now it is usually here. */
    const face = nameEl ? getComputedStyle(nameEl).fontFamily : 'sans-serif';
    const font = '400 40px ' + face;
    const late = setTimeout(start, 1500);
    undo.push(function () { clearTimeout(late); });
    if (!document.fonts || document.fonts.check(font)) start();
    else document.fonts.load(font).then(function () { return document.fonts.ready; }).then(start, start);

    /* GSAP is a deferred script as well, so it is here by DOMContentLoaded. A
       CDN that hangs is given two and a half seconds. */
    if (document.readyState === 'complete') begin();
    else {
        listen(document, 'DOMContentLoaded', begin);
        listen(window, 'load', begin);
        const hung = setTimeout(begin, 2500);
        undo.push(function () { clearTimeout(hung); });
    }
});
