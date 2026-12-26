# GitHub Pages Portfolio Template

A free GSAP portfolio template for developers: a three-page website, laid out as a git history. One black line grows out of the heading on every page. On the home page each project is a coloured branch that splits off and merges back, and dragging along a branch shows that project at each of its commits, from first sketch to finished version. It is plain HTML, CSS and JavaScript, MIT licensed, and ready for GitHub Pages.

Bethan Farr, the four projects and the earlier jobs are fictional. Replace them before you publish.

## Quick Start

1. Copy this folder and open `index.html` in a browser. There is nothing to install.
2. Edit `content.json`: your name, projects, commits, earlier work and email address.
3. Put your screenshots in `assets/img/`.
4. Run `node tools/build.mjs` (or `bun tools/build.mjs`). It writes `index.html`, `about.html` and `contact.html`.
5. Publish the folder.

You can skip the script and edit the text in the three pages directly. If you do, do not run the script later, because it replaces them.

### Publish on GitHub Pages

1. Fork the repository you found this in and keep this folder, or create a new repository and copy the contents of this folder into it, so that `index.html` is at the top level.
2. Commit and push your changes, including the rebuilt pages.
3. In the repository, open **Settings**, then **Pages**. Under **Build and deployment** choose **Deploy from a branch**, pick your branch and **/ (root)**, and save.
4. A minute or two later the site is at `https://yourname.github.io/repository-name/`. Name the repository `yourname.github.io` to have it at the root instead.

Every address in the template is relative, so both work without changes.

## Pages

| Page | What is on it |
|---|---|
| `index.html` | Your name, the projects as ribbons, then each project with its commits |
| `about.html` | A paragraph, your skills as ribbons, and earlier work with a picture of each job |
| `contact.html` | Your email address as the heading, availability, a copy button and profile links |

Your email address is in the footer of every page: large on Home and About, small on Contact, where it is already the heading.

**To remove a page**, delete its entry from `pages` in `content.json`, run the script, and delete the `.html` file. The navigation follows the list. The home page has to stay first.

**To add a page**, add an entry to `pages` with a new `id`, and a `<template data-part="your-id">` in `tools/markup.html` with what goes inside it. Put `data-stem-from` on its `h1`, with each line of the heading in a `<span>`, and the main line grows out of it.

## Using It With Your Own Design

- **Colours**: each project has a `color` in `content.json`, written as six digits (`#3b3bff`). The build script picks black or white text for it. The background and text colours are `--ground` and `--ink` at the top of `assets/style.css`.
- **Type**: Special Gothic Expanded One for the name and headings, Special Gothic for everything else. Change `--font-display` and `--font-body`, the `@font-face` rules above them, and the two font preloads in `tools/markup.html`. The line finds the strokes of whatever font you use.
- **Thickness and corners**: `--rib` is the thickness of a branch and `--bend` the radius of its corners. The main line takes its thickness from the letter it grows out of.
- **Shape of the page**: the layout is ordinary CSS grid. Move or resize things and the graph is drawn to fit.

## Content (`content.json`)

| Field | What it is |
|---|---|
| `pages` | The pages: file name, label in the navigation, title and search description |
| `name` | A list of lines, usually first name and surname |
| `role`, `intro` | Job title for search engines, and the sentence in the opening |
| `projects` | The projects, in page order |
| `about` | Heading (a list of lines), a paragraph, `skills` and `earlier` |
| `contact` | Email, availability and profile links |
| `footer` | The big heading in the footer, and the latest commit |

`skills` are ribbons that get shorter down the list, so put what you use most first. Each has a `name`, `items` and a `color`. Each job in `earlier` has a `year`, `name`, `place`, one sentence of `text`, and an `image`, `small` and `alt` like a commit. The four pictures here are AI-generated photographs, so swap in your own, whether photographs or screenshots.

Each project has:

| Field | What it is |
|---|---|
| `id` | Used in the address, such as `#backshift`. Must be unique |
| `name`, `kind`, `year`, `text`, `stack` | The words |
| `color` | Branch colour, six digits |
| `links` | A list of `label` and `url`. Leave the list empty for none |
| `commits` | Oldest first, one to six |

Each commit has a `hash`, a `date` (`2025-04-01`), a `message`, an `image`, an optional `small` image for phones, and `alt` text describing the picture.

### Example

A project with two commits:

```json
{
  "id": "tideclock",
  "name": "Tideclock",
  "kind": "Web app",
  "year": "2026",
  "color": "#00b56f",
  "text": "Shows the next high tide for any harbour in Britain.",
  "stack": "Vue, Cloudflare Workers",
  "links": [{ "label": "Source", "url": "https://github.com/you/tideclock" }],
  "commits": [
    { "hash": "91c0d2e", "date": "2026-01-10", "message": "One harbour, hard-coded", "image": "tideclock-1.webp", "alt": "Plain page with one tide time." },
    { "hash": "7bf3a18", "date": "2026-03-22", "message": "Search every harbour", "image": "tideclock-2.webp", "alt": "Map of harbours with tide times." }
  ]
}
```

## Profile Links

Each entry in `links` under `contact` has a `label`, a `url` and an optional `icon`, which is an SVG file in `assets/icons/`. GitHub and LinkedIn are included. For another site, put its SVG in that folder and name it in `icon`. The icon takes the colour of the text. The two here are from [Simple Icons](https://simpleicons.org) (CC0).

## Screenshots

- `image` is shown at 16:10 on wide screens. 1600 by 1000 pixels is a good size.
- `small` is shown square on phones and tablets. 840 by 840 is enough. Crop in on the interesting part so that it can be read. Without it, the middle of `image` is used.
- To find older versions, check out an old commit of your project, run it and take a screenshot. A photograph of a paper sketch works well for the first one.
- The sixteen screens in `assets/img/` were designed for this template. The apps, people and films in them are made up.

## Markup and Build

`tools/markup.html` holds the markup, as one `<template>` for each part. `layout` is the whole document with the head, navigation and footer that every page shares. `home`, `about` and `contact` are what goes inside it. The script fills them from `content.json` and writes the finished pages.

- `{{name}}` prints a value, `{{#links}}...{{/links}}` repeats for each item in a list, and `{{>projects}}` puts one part inside another.
- The script stops without writing anything if an image is missing, a date is not in the right form, or two projects share an `id`.

`content.json` and the `tools` folder are not used by the published site. You can leave them in the repository or keep them elsewhere.

## Script Hooks

| Attribute | Purpose |
|---|---|
| `data-graph` | The area the graph is drawn behind |
| `data-stem-from`, `data-stem-to` | Headings the line starts from and ends in |
| `data-line-to` | A button the line ends in instead, as on the contact page |
| `data-lane` | A section the main line passes; sections alternate left and right |
| `data-strip` | A short ribbon. With the value `scroll` it comes out when the line reaches it |
| `data-project`, `data-run`, `data-turn` | A project, the straight part of its branch with the commits, and the return |
| `data-axis="y"` | A project without a branch: its commits sit on the main line, as in earlier work |
| `data-screen`, `data-commits` | The stack of screenshots and the list of commits |
| `data-copy` | A button that copies its value |

Any section can be deleted. The line goes on to the next one.

`DRAW_AT` at the top of `assets/script.js` sets how far down the window the lines are drawn, `HOLD` sets how long each commit rests as you scroll, and `ROW_DELAY` sets how many rows a screenshot changes in and the order they start.

## Scrolling

The lines and the commits follow the scroll in both directions. Going down draws the graph and takes each project from its first commit to its last, and going up reverses it. Earlier work on the About page moves the same way. If a visitor moves HEAD by hand, it stays where they put it until that section has left the window. When scrolling stops partway through a change, it finishes on the nearest commit.

## Between Pages

These are ordinary pages with ordinary links. In browsers with cross-document view transitions (Chrome, Edge and Safari 18.2 or later) the old page fades, the new heading runs in from the left, and the main line slides from where it was to where it is going, in just under half a second. Other browsers load the next page as usual, and so does anyone with reduced motion on.

- The timings are at the end of `assets/style.css`. Delete that block for a plain load.
- `blocking="render"` on `script.js` keeps the last page on screen until the line on the new one has been measured, so nothing jumps after it appears. Keep `script.js` before GSAP.
- The opening animation plays when someone arrives from elsewhere. It is skipped when they come from another page of the site or press Back, and the page returns to the same scroll position with the line drawn to match.

## Phones

Below 900 pixels wide the main line and the branch run side by side down the left edge, and each branch turns out under its screenshot to carry the commits. The slider answers to sideways movement only, so scrolling with a thumb on it scrolls the page. On the About page only HEAD itself can be dragged, so the rest of the line scrolls too. The menu is three links at every size, so there is nothing to open. It stays at the top of the window, and on the home page your name joins it once the big one has scrolled away.

## Accessibility and Fallbacks

- The commit slider is a native range input with a label, and reads out the commit message. Arrow keys, Home and End work.
- The copy button says what it copied to screen readers. If the browser does not allow copying, it shows the address, selected.
- With reduced motion on, the graph is complete from the start, screenshots change at once, and pages change without a transition.
- If GSAP cannot be loaded, the graph and the slider still work, without animation.
- Without JavaScript each page has a plain straight line, every word, the finished screenshot of each project, and links to the earlier ones.
- Text was measured at 4.5:1 or better on every background used. If you change a colour, check it again.

## Dependencies

- GSAP 3.12+ and ScrollTrigger (demo built against 3.15.0), from jsDelivr.
- Special Gothic and Special Gothic Expanded One, included in `assets/fonts/` under the SIL Open Font License.
- The build script needs Node 18 or later, or Bun. It installs nothing.

## Cleanup

Everything the script adds to a page belongs to one `gsap.context()`. Call `window.gsapContext.revert()` to remove the graph, the sliders, the listeners and the ScrollTriggers, and to leave the plain page.

## Credit Link

The footer has one line, "Template by GSAP Vault". You are welcome to keep it, and free to delete it: it is marked with a comment in `tools/markup.html` and in each page.
