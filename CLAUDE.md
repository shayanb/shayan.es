# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a personal website/portfolio for Shayan Eskandari, built using Jekyll static site generator. The site is hosted on GitHub Pages at shayan.es.

## Build and Development Commands

This is a Jekyll-based static site. Common commands:

```bash
# Install dependencies
bundle install

# Run local development server
bundle exec jekyll serve

# Build the site
bundle exec jekyll build

# Build with production environment
JEKYLL_ENV=production bundle exec jekyll build
```

## Architecture

### Core Structure

1. **Jekyll Configuration** (`_config.yml`): Contains site-wide settings, owner information, and Jekyll processing options.

2. **Layout System**:
   - `_layouts/default.html`: Base layout with sidebar and content area
   - `_layouts/resume.html`: Main resume/portfolio layout used by homepage
   - `_layouts/post.html`: For blog posts
   - `_layouts/page.html`: For static pages

3. **Data-Driven Content** (`_data/index/`):
   - `careers.yml`: Professional experience
   - `education.yml`: Academic background
   - `skills.yml`: Technical skills
   - `projects.yml`: Portfolio projects
   - `publications.yml`: Academic/professional publications
   - `cve.yml`: Security vulnerabilities discovered
   - `audits.yml`: Security audits performed
   - `reviews.yml`: Review activities
   - `nonprofit.yml`: Non-profit involvement
   - `lectures.yml`: Speaking engagements
   - `media.yml`: Media appearances
   - `writings.yml`: Written content
   - `conferences.yml`: Conference participation

4. **Includes** (`_includes/`):
   - `sections/`: Modular components for each resume section (about, career, education, etc.)
   - Navigation, footer, sidebar components
   - Social links integration

5. **Styling**:
   - SCSS files in `_sass/` directory
   - Main entry point: `css/main.scss`
   - Component-based organization

### Key Features

- Responsive design using grid system
- Modular section-based layout
- Data files drive content (easy updates without touching HTML)
- Font Awesome integration for icons
- Country flag icons in `img/flags/`
- Google Analytics integration
- Social media profile links

### Homepage ("Lid")

The homepage is a scroll-driven WebGL page: a dark grey laptop lid that scrolling covers in stickers.

- `index.html` uses `_layouts/lid.html` (a standalone layout; it reuses `_includes/head.html`, which skips the site CSS when `page.layout == 'lid'`).
- Words (nav, chapter labels, sticker notes and links) live in `_data/lid.yml`.
- `assets/lid/`: `lid.js` (camera, scroll, WebGL), `stickers.js` (sticker drawings, matched to the data by id), `lid.css`, `fonts/`, `img/`.
- The old homepage layout is still in `_layouts/home.html`; set `layout: home` in `index.html` to go back.

### URL Structure

- Homepage: `/` (uses the `lid` layout; the earlier text homepage is at `/classic/`)
- Blog posts: `/articles/YEAR-MONTH/TITLE`
- Static pages use their filename as URL
### Inner pages (scroll-driven)

About, Experience (`career.html`), Audits, Publications (`publications.html`, at `/scholar/`), Teaching, Projects, Apps, Talks, Podcasts, Art, Connect and the 404 page each have their own scroll-driven design.

- Each page file uses `_layouts/inner.html` and sets `page_slug`; its code, fonts and pictures live in `assets/pages/<page_slug>/`. Shared pieces: `_includes/inner/` (head, tape menu, analytics) and `_data/inner_pages.yml` (the menu).
- **Content still comes from the YAML in `_data/index/`.** The page file hands the raw YAML to the browser (`window.SITE_DATA`, via `jsonify`), and `assets/pages/<page_slug>/build-data.js` shapes it for the page. To add or change an item, edit the YAML as before; nothing else needs to run.
- Pictures: a page looks up a small WebP copy in its `img-manifest.js`; a picture without a copy is loaded from the path in the YAML. `assets/pages/<page_slug>/_tools/` holds the optional script that makes the small copies and rewrites the manifest (see its README).
- Page-specific data: `_data/index/about.yml` (words of the About page), `priority` and `security_tool` in `projects.yml` (order of the sheets on Projects; tools named on Audits), `_data/scholar.yml` (the Google Scholar citation count on both Publications pages, typed in by hand), `authors` in `publications.yml` (co-authors, in the paper's order), optional `_data/index/connect.yml` (extra channels on Connect).
- The pages before this design are in git history (commit `df29cc8` and earlier).

### Classic site (`/classic/`)

The text-based site that was live before the redesign is kept beside the new one, for visitors who prefer plain text.

- Pages are the files in `classic/` (home, about, career, audits, scholar, teaching, projects, apps, talks, art, connect), each with `classic: true` and `new_url` in its front matter. They use the old `home`/`page`/`default` layouts and `css/main.scss`.
- They read the same YAML in `_data/index/` as the new pages, so adding an item there updates both versions. Classic About and Connect keep their text in the page file. Classic templates must tolerate a missing optional field (an app with no year, for example).
- `_layouts/default.html` passes classic pages through `_includes/classic/relink.html`, which sends internal links to their `/classic/` versions using the list in `_data/classic.yml`. A link written as `href="NEWSITE:/path/"` stays on the new site (the "New site" link in the classic menu and footer).
- Links to it: the homepage (first label, menu, last label; words in `_data/lid.yml` under `classic`), and every inner page (last tape of `_includes/inner/menu.html`, and the line from `_includes/inner/classic.html` at the page end). An inner page links to its own classic version; exceptions are listed in `_data/classic.yml`.
- Classic pages carry `noindex` (see `_includes/seo/meta.html`) and are not in `sitemap.xml`, so they do not compete with the new pages in search.

### Search, link previews and AI-readable text

- **One file holds the words:** `_data/seo.yml` has, per page address, the browser title, the description, the preview picture and the words on it, the schema.org page type, and which list and which text template the page uses. Classic pages use the entry of their new page. A page that is not listed falls back to its front matter and `_config.yml`.
- `_includes/seo/meta.html` (used by `_includes/head.html` and `_includes/inner/head.html`) writes the title, description, robots, canonical, Open Graph and X/Twitter tags, and includes `_includes/seo/jsonld.html`: one JSON-LD graph with the site, the person (built from `_config.yml`, `careers.yml`, `education.yml`, `awards.yml`), the page and its breadcrumb, plus the page's own list from `_includes/seo/ld/list.html` (audits, courses, projects, apps, talks, podcast episodes). `publications.html` keeps its own ScholarlyArticle blocks.
- **Preview pictures** (1200 x 630) live in `assets/og/` and are drawn by `assets/og/_tools/make_og.py` from the `card` of each page in `_data/seo.yml`. Re-run it after changing a card or adding a page.
- **Plain text for visitors without JavaScript and for AI assistants:** `_includes/text/<name>.md` turns each page's YAML into Markdown. It is used three times: inside `<noscript>` at the end of each inner page (`_includes/inner/plain.html`), as `/about.md`, `/audits.md` and so on (the files in `plain/`, layout `_layouts/text.html`, linked from each page with `rel="alternate" type="text/markdown"`), and all together in `/llms-full.txt`. `/llms.txt` is the short hand-written guide. Adding an item to the YAML updates all of them.
- `robots.txt` allows everything and names the AI crawlers; `sitemap.xml` lists the indexable pages, the old articles and the papers.
- **What Shayan can be hired for** is one list, `_data/services.yml` (name, one-sentence summary, evidence lines). It is shown as a group on the About page (new: `assets/pages/about/build-data.js` adds it after the groups of `about.yml`; classic: `classic/about.md`), in `/llms.txt`, `/llms-full.txt` and `/about.md` (`_includes/text/services.md`), and as `makesOffer` in the structured data. Every line there must be true and already visible on the site.
