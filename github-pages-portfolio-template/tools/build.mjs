/**
 * Writes the pages of the site from content.json. No dependencies.
 *
 *   node tools/build.mjs      (or: bun tools/build.mjs)
 *
 * tools/markup.html has the markup, as one <template> per part. "layout" is the
 * whole document and every page in the "pages" list is that layout with its own
 * part inside. Change the wording in content.json and the markup in
 * markup.html: the finished .html files are replaced each time this runs.
 *
 *   {{name}}                 a value, escaped for HTML
 *   {{{name}}}               a value as it is
 *   {{#commits}}...{{/commits}}  repeats for each item in a list, or shows the
 *                            block once if the value is not a list and is set
 *   {{.}}                    the item itself, in a list of plain strings
 *   {{>projects}}            another part
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const content = JSON.parse(readFileSync(join(root, 'content.json'), 'utf8'));

const escape = (value) => String(value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function fail(message) {
  console.error(`build: ${message}\nNo page has been changed.`);
  process.exit(1);
}

/* Black or white text on a project colour, whichever is easier to read. */
function textOn(hex) {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) fail(`"color" must be six digits, such as #3b3bff. Found ${hex}`);
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(match[1].slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (light + 0.05) > (light + 0.05) / 0.058 ? '#ffffff' : '#111219';
}

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];
function readable(iso) {
  const [year, month, day] = String(iso).split('-').map(Number);
  if (!months[month - 1]) fail(`dates look like 2025-04-01. Found ${iso}`);
  return `${day ? `${day} ` : ''}${months[month - 1]} ${year}`;
}

function checkImage(file) {
  if (!file) fail('every commit and every earlier job needs an "image"');
  if (!existsSync(join(root, 'assets/img', file))) fail(`assets/img/${file} does not exist`);
}

// ------------------------------------------------------ values worked out here

const ids = new Set();
content.projects.forEach((project, index) => {
  if (!project.commits?.length) fail(`${project.name} needs at least one commit`);
  if (ids.has(project.id)) fail(`two projects use the id "${project.id}"`);
  ids.add(project.id);
  project.side = index % 2 ? 'right' : 'left';
  project.on = textOn(project.color);
  project.count = project.commits.length;
  project.commits.forEach((commit, i) => {
    checkImage(commit.image);
    commit.small ||= commit.image;
    checkImage(commit.small);
    commit.dateText = readable(commit.date);
    commit.current = i === project.commits.length - 1;
    commit.state = commit.current ? ' is-current' : '';
  });
  project.latest = [project.commits.at(-1)];
});
const longest = (lines) => Math.max(...lines.map((line) => line.length));
content.nameChars = longest(content.name);
/* Beside the last line of the name if that line is short, below it if not. */
content.introPlace = content.name.at(-1).length / content.nameChars > 0.7 ? ' is-below' : '';
content.fullName = content.name.join(' ');
content.footer.chars = content.footer.heading.length;
content.footer.dateText = readable(content.footer.date);
content.year = content.footer.date.slice(0, 4);
/* The address is set on two lines, broken after the @. */
content.contact.lines = content.contact.email.split(/(?<=@)/).map((text) => ({ text, length: text.length }));

/* Icons go into the page itself, so that they take the colour of the text. */
content.contact.links.forEach((link) => {
  link.svg = '';
  if (!link.icon) return;
  const file = join(root, 'assets/icons', link.icon);
  if (!existsSync(file)) fail(`assets/icons/${link.icon} does not exist`);
  link.svg = readFileSync(file, 'utf8').trim()
    .replace(/<title>.*?<\/title>/s, '').replace(/ role="img"/, '')
    .replace('<svg', '<svg aria-hidden="true" fill="currentColor"');
});

const { about } = content;
if (about) {
  about.chars = longest(about.heading);
  about.count = about.earlier.length;
  /* Skill ribbons run from full length down to a bit over half. */
  about.skills.forEach((skill, i) => {
    skill.on = textOn(skill.color);
    skill.width = Math.round(100 - i * 42 / Math.max(2, about.skills.length - 1));
  });
  about.earlier.forEach((job, i) => {
    checkImage(job.image);
    job.small ||= job.image;
    checkImage(job.small);
    job.state = i ? '' : ' is-current';
  });
}

content.person = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: content.fullName,
  jobTitle: content.role,
  email: content.contact.email,
  sameAs: content.contact.links.map((link) => link.url),
}).replace(/</g, '\\u003c');

// ------------------------------------------------------------------- template

function fill(template, scopes) {
  const look = (key) => {
    if (key === '.') return scopes[0];
    for (const scope of scopes) {
      const value = key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), scope);
      if (value !== undefined) return value;
    }
    return undefined;
  };
  return template
    .replace(/\{\{#([\w.]+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (_, key, inner) => {
      const value = look(key);
      if (Array.isArray(value)) return value.map((item) => fill(inner, [item, ...scopes])).join('');
      return value ? fill(inner, [value, ...scopes]) : '';
    })
    .replace(/\{\{(\{?)([\w.]+)\}?\}\}/g, (_, raw, key) => {
      const value = look(key);
      if (value === undefined) fail(`content.json has no "${key}"`);
      return raw ? value : escape(value);
    });
}

const markup = {};
readFileSync(join(root, 'tools/markup.html'), 'utf8').replace(
  /<template data-part="([\w-]+)">\n([\s\S]*?)\n<\/template>/g,
  (_, key, text) => { markup[key] = text; },
);

/* Puts parts inside parts, keeping the indentation of the line they sit on. */
function assemble(key, inside) {
  if (!markup[key]) fail(`tools/markup.html has no part called "${key}"`);
  return markup[key].replace(/^( *)\{\{>([\w-]+)\}\}$/gm, (_, indent, name) =>
    assemble(name === 'page' ? inside : name).split('\n')
      .map((line) => (line ? indent + line.replace(/^ {2}/, '') : line)).join('\n'));
}

const { pages } = content;
if (pages[0]?.file !== 'index.html') fail('the first of the "pages" must be index.html');
const finished = pages.map((page) => {
  const menu = pages.map((item) => ({
    nav: item.nav,
    href: item === pages[0] ? `${page === item ? '' : item.file}#work` : item.file,
    current: item === page,
  }));
  const scope = { ...page, menu, nameLink: page === pages[0] ? '#top' : pages[0].file, signOff: page.id !== 'contact', compact: page.id === 'contact' };
  /* A tag alone on its line takes the line with it. */
  const template = assemble('layout', page.id).replace(/^ *(\{\{[#/][\w.]+\}\})\n/gm, '$1');
  const html = fill(template, [scope, content]);
  return [page.file, `${html.trim()}\n`];
});

/* Only now, when every page has worked, is anything written. */
finished.forEach(([file, html]) => writeFileSync(join(root, file), html));
console.log(`Built ${finished.map(([file]) => file).join(', ')} with ${content.projects.length} projects.`);
