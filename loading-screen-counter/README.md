# Loading Screen Counter

A free GSAP preloader you can paste into any page. Huge numerals count your page's real load progress, and at 100 the view flies through the hole in the last zero and onto the page. It needs GSAP core and one script, with no plugins, no build step and no webfont.

The sequence takes about three and a half seconds on a fast connection. The hole you see at 100 is the hole you go through: there is no crossfade and no separate circle.

## Quick Start

**1. Put this first in your `<head>`:**

```html
<script>
  (function (html) {
    var seen = null;
    try { seen = sessionStorage.getItem('loading-counter-seen'); } catch (e) {}
    var skip = seen || matchMedia('(prefers-reduced-motion: reduce)').matches;
    html.dataset.counter = skip ? 'done' : 'loading';
    setTimeout(function () { if (!window.loadingCounter) html.dataset.counter = 'done'; }, 5000);
  })(document.documentElement);
</script>
<link rel="stylesheet" href="path/to/style.css">
```

It covers the page before the first paint, so the page never flashes up ahead of the counter. If the scripts have not arrived after five seconds, it gives the page back.

**2. Add the counter as a direct child of `<body>`:**

```html
<div class="counter" data-loading-counter></div>
```

**3. Mark your hero, if you have one:**

```html
<main>
  <div class="hero-photo" data-counter-hero>
    <img src="your-photo.jpg" alt="">
  </div>
  <h1 data-counter-reveal>Your headline</h1>
  <p data-counter-reveal>Your opening line.</p>
</main>
```

**4. Add before the closing `</body>` tag:**

```html
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<script src="path/to/script.js"></script>
```

## Using It With Your Own Design

**What the effect needs from your markup:**

- `[data-loading-counter]` must be an empty element and a direct child of `<body>`. The script draws the numerals into it.
- Everything else is optional. Without `data-counter-hero` and `data-counter-reveal` the counter still opens onto your page as it is.
- Put `data-counter-hero` on the wrapper of a full-screen photo or video. It waits at 1.12 scale and settles to its normal size, so its parent should have `overflow: hidden`. The script sets `transform` on it, so position it with other properties.
- Put `data-counter-reveal` on each block that should arrive at the end. They come in one after another, in the order they appear in the page.

**What is only the demo's styling:**

`style.css` is in two parts. Copy the first part, down to the heading that says "The demo page". Everything after that, with the lido markup and the photographs in `assets/img/`, belongs to the demo and can go.

**Colours:** set two custom properties.

```css
:root {
  --counter-ground: #ff4f8b;
  --counter-ink: #121212;
}
```

Use one flat colour for the ground. Before the hole opens it is filled with the same colour, so a gradient or pattern would show the join.

**CSS the effect depends on:**

- The rules that begin `html[data-counter="loading"]` and `html[data-counter="running"]` show the overlay, lock scrolling and keep the page beneath out of reach. Keep them together.
- The overlay uses `z-index: 9999`. Raise it if your header or a chat widget sits higher.
- Browsers with permanent scrollbars bring the scrollbar back when the lock is released. If your page shifts sideways at that moment, add `scrollbar-gutter: stable` to `html`.

**Choosing the photo:** on wide screens the last zero sits about 80% of the way across, halfway down. On tall screens it is in the centre, about three quarters of the way down. A photo with its subject there puts something worth seeing in the hole. The demo uses a different crop for each.

## Options

Set these on the `[data-loading-counter]` element.

| Attribute | Values | Default | Description |
|---|---|---:|---|
| `data-counter-min` | seconds | `1.6` | Shortest time the count can take, however fast the page loads |
| `data-counter-max` | seconds | `8` | Longest time to wait for slow files. After this the count finishes and the page opens, whether or not everything has arrived |
| `data-counter-once` | `true`, `false` | `false` | Run once per browser session, then go straight to the page |

These go on your own elements.

| Attribute | Description |
|---|---|
| `data-counter-hero` | Settles from a slight enlargement as the view arrives |
| `data-counter-reveal` | Rises and fades in during the last part of the flight |
| `data-counter-replay` | Turns a `<button>` into a replay button. Write it with the `hidden` attribute, and the script shows it when a replay is possible |

## Examples

### Show It Once Per Visit

A loading screen is welcome once and tiresome by the fourth page. On a site with several pages, use this.

**HTML:**

```html
<div class="counter" data-loading-counter data-counter-once="true"></div>
```

### Get Out of the Way Sooner

**HTML:**

```html
<div class="counter" data-loading-counter data-counter-min="0.8" data-counter-max="4"></div>
```

### Start Something When the Page Arrives

**JavaScript:**

```javascript
document.addEventListener('loading-counter:complete', function (event) {
  // event.detail.skipped is true when the sequence did not run:
  // reduced motion, a repeat visit in "once" mode, or GSAP blocked.
  startMyHeroAnimation();
});
```

Add the listener before `script.js`, because a skipped sequence completes immediately.

### Add a Replay Button

**HTML:**

```html
<button type="button" data-counter-replay hidden>Replay</button>
```

## What the Number Measures

Every image that is not `loading="lazy"`, the page's web fonts and the window's `load` event each count as one task. The number is the share of those that are finished. It moves smoothly towards each new value, never goes backwards, and does not show 100 until everything is ready and the minimum time has passed.

Two things to know:

- A page with only a few images has only a few tasks, so on a slow connection the number can stand still while a large file downloads. The effect does not invent movement to hide that.
- If `data-counter-max` runs out, the count finishes even though something is still loading.

A replay uses the same rules, but the page has already loaded by then, so it is timed by `data-counter-min` alone.

## Programmatic Control

**JavaScript:**

```javascript
loadingCounter.done;      // true once the page is showing
loadingCounter.replay();  // run the sequence again without reloading
loadingCounter.revert();  // remove the effect and everything it added
```

`revert()` stops the sequence at any point, removes the listeners and the drawing, clears the inline styles and leaves the page usable. Call it when a component unmounts in a single-page app.

| Event | Detail | Description |
|---|---|---|
| `loading-counter:complete` | `{ skipped }` | Fired on `document` when the page is clear and can be used |

## Accessibility

- **Reduced motion:** the overlay never appears and the page is there at once. Turning the setting on halfway through ends the sequence.
- **No JavaScript, or GSAP blocked:** the page shows normally.
- **Keyboard:** the page is `inert` while it is covered, so focus cannot land on something hidden. It is released as soon as the view arrives, and a replay started from a button returns focus to that button.
- **Screen readers:** the numerals are hidden from them. A polite status message says "Loading", then "Page loaded", rather than reading out every number.
- **Flicker:** the number changes about four times a second instead of every frame. The numerals are large and high in contrast, so keep that pace if you edit `STEP` in the script.

## Performance Notes

- The flight redraws a handful of SVG paths and scales one photo. It does not blur or mask the page.
- A full-screen cover delays the moment a visitor sees your content, and tools such as Lighthouse may report that as a later Largest Contentful Paint. Keep the minimum time short and use `data-counter-once` where loading speed matters most.

## Dependencies

**Required:**

- GSAP 3.12+ (core only)

## Credits

The demo photograph is by a Pexels contributor, [photo 3775158](https://www.pexels.com/photo/3775158/), used under the Pexels licence and cropped for this demo. Replace it with your own.
