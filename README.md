# karinamaharani.github.io — BENTO.EXE

A first-person, PS1-style 3D portfolio. You sit at Karina's desk; every object on it
opens a part of the portfolio. The laptop holds the "real" CV page, Bento the cat
answers questions, the printer prints a résumé you can crumple and throw at the bin.

**Live:** https://karinamaharani.github.io

---

## Stack and how it runs

| | |
|---|---|
| Rendering | Vanilla **Three.js r128**, loaded from cdnjs in `index.html` |
| Build step | **None.** The files you edit are the files that ship |
| Framework | None. Plain DOM + one `<canvas>` |
| Content | One file: `content.json`, fetched at boot |
| Hosting | Static. GitHub Pages serves this repo's root |

There is no `npm install`, no bundler, no `dist/`. This replaced the previous Vite
build output (the old hashed `assets/*.js` chunks), so the repo is now editable
source instead of compiled artifacts.

### Run it locally

You need a local web server. Opening `index.html` by double-clicking will **not**
work — the browser blocks `fetch("content.json")` on `file://` and you land on the
plain-text fallback page instead of the desk.

```powershell
npx serve .
```

Then open the URL it prints. Any static server works equally well:

```powershell
python -m http.server 8000
```

---

## File map

```
.
├── index.html              # DOM shell: boot screen, HUD, settings, modals, phone
├── app.js                  # everything else (~1,956 lines, see map below)
├── styles.css              # all CSS, including the PS1 palette variables
├── content.json            # ALL text and data. Edit this, not app.js
├── 404.html                # GitHub Pages fallback, redirects to /
├── resume.pdf              # the CV the whole site serves (profile.resume)
└── textures/
    ├── profile-photo.svg   # placeholder portrait (4:5)
    └── choral-score.svg    # placeholder sheet music for the wall frame
```

### Where things live in `app.js`

One long file, but banner-commented into sections. Approximate line starts:

| Line | Section | What it does |
|---|---|---|
| 1 | header | `$`, `esc`, the `reduced`/`coarse`/`hasGL` feature flags, `C` = loaded content |
| 14 | AUDIO | WebAudio chiptune, SFX, purr, rain, volume + mute persistence |
| 115 | PS1 MATERIALS | `psMat()` — vertex snapping + affine UVs via `onBeforeCompile` |
| 171 | TEXTURES | Every texture drawn in code onto a canvas (`T.*`), plus the sky phases |
| 401 | SCENE | Renderer, 240p render target, dither/quantize post pass, seat + camera limits |
| 463 | ROOM | Fixed world geometry: walls, window, shelves, poster, cat tower |
| 601 | OBJECTS | The clickable desk items. `reg()` registers one, `egg()` an easter egg |
| 825 | BENTO | `createBento()` — the PSX build, plus `catDecal()` up at the top |
| 950 | PROPS | Mug/drink gacha, mouse, lamp, light switch, plant |
| 1051 | INTERACTION | Raycasting, hover, drag-to-look, Tab focus, drag-to-throw aiming |
| 1175 | PETTING | The pet-the-cat interaction |
| 1214 | PARTICLES | Dust and rain |
| 1229 | CAMERA | Stepped lerp toward a clicked object, idle head-sway |
| 1247 | LAPTOP SCREEN OVERLAY | Homography that projects crisp HTML onto the laptop screen |
| 1264 | PRINTER / PAPER STATE | Passive print timer, crumple, throw, hit counter |
| 1390 | BENTO MAGIC | Cat triggers the printer or the phone on request |
| 1415 | LOOP | `requestAnimationFrame`, adaptive quality |
| 1571 | ACTIONS | `go(id)` — the router for opening a window |
| 1581 | LAPTOP SITE | `siteHTML()` builds the academic CV page from `content.json` |
| 1620 | WINDOWS | The blue beveled PS1 dialogs |
| 1703 | BENTO CHAT | `BENTO_QA` answer bank, `askBento()`, the typewriter effect |
| 1796 | PHONE | `PHONE_ICONS` and the contact phone UI |
| 1846 | HUD | Object list, hover tags, pixel icon set |
| 1781 | PLAIN-TEXT PAGE | The no-WebGL / `?text` accessible version |
| 1894 | BOOT | Loads `content.json`, then starts everything |

### Where things live in `styles.css`

| Line | Section |
|---|---|
| 1 | PS1 palette — the CSS custom properties, and the pixel cursors |
| 35 | Laptop site (the clean serif CV page) |
| 88 | Beveled PS1 button |
| 96 | HUD |
| 146 | PS1 window / dialog |
| 202 | Phone |
| 234 | Bento speech bubble + throw aim |
| 255 | Boot screen |
| 269 | Plain-text fallback |
| 290 | Mobile + safe areas |

### Data flow

```
boot (app.js:1894)
   └─ fetch content.json ──► C (global)
          ├─ createRoom / createPhoto / createLaptop / ... label + populate objects
          ├─ siteHTML(C)   ──► the laptop screen's CV page
          ├─ textPage(C)   ──► the ?text plain version
          ├─ askBento(q)   ──► BENTO_QA + C.bento.qa  (or an LLM, if enabled)
          └─ openPhone()   ──► C.links
```

So **changing text never means touching `app.js`**. And if WebGL is unavailable, boot
jumps straight to `textPage()`, so the whole portfolio stays readable.
