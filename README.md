# karinamaharani.github.io — BENTO.EXE

A first-person, PS1-style 3D portfolio. You sit at Karina's desk; every object on it
opens a part of the portfolio. The laptop holds the "real" CV page, Bento the cat
answers questions, the printer prints a résumé you can crumple and throw at the bin.

**Live:** https://karinamaharani.github.io

---

## 1. Stack and how it runs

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

## 2. File map

```
.
├── index.html              # DOM shell: boot screen, HUD, settings, modals, phone
├── app.js                  # everything else (~1,917 lines, see map below)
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
| 825 | BENTO | `createBento()` — the Cloud build, plus `catDecal()` up at the top |
| 917 | PROPS | Mug/drink gacha, mouse, lamp, light switch, plant |
| 1018 | INTERACTION | Raycasting, hover, drag-to-look, Tab focus, drag-to-throw aiming |
| 1142 | PETTING | The pet-the-cat interaction |
| 1181 | PARTICLES | Dust and rain |
| 1196 | CAMERA | Stepped lerp toward a clicked object, idle head-sway |
| 1214 | LAPTOP SCREEN OVERLAY | Homography that projects crisp HTML onto the laptop screen |
| 1231 | PRINTER / PAPER STATE | Passive print timer, crumple, throw, hit counter |
| 1357 | BENTO MAGIC | Cat triggers the printer or the phone on request |
| 1382 | LOOP | `requestAnimationFrame`, adaptive quality |
| 1537 | ACTIONS | `go(id)` — the router for opening a window |
| 1547 | LAPTOP SITE | `siteHTML()` builds the academic CV page from `content.json` |
| 1582 | WINDOWS | The blue beveled PS1 dialogs |
| 1665 | BENTO CHAT | `BENTO_QA` answer bank, `askBento()`, the typewriter effect |
| 1758 | PHONE | `PHONE_ICONS` and the contact phone UI |
| 1808 | HUD | Object list, hover tags, pixel icon set |
| 1781 | PLAIN-TEXT PAGE | The no-WebGL / `?text` accessible version |
| 1855 | BOOT | Loads `content.json`, then starts everything |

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
boot (app.js:1855)
   └─ fetch content.json ──► C (global)
          ├─ createRoom / createPhoto / createLaptop / ... label + populate objects
          ├─ siteHTML(C)   ──► the laptop screen's CV page
          ├─ textPage(C)   ──► the ?text plain version
          ├─ askBento(q)   ──► BENTO_QA + C.bento.qa  (or an LLM, if enabled)
          └─ openPhone()   ──► C.links
```

So **changing text never means touching `app.js`**. And if WebGL is unavailable, boot
jumps straight to `textPage()`, so the whole portfolio stays readable.

---

## 3. Customization

Almost everything you'll want to change is in `content.json`. These sections go from
"fill in the blanks" to "add a new object to the desk."

### 3.1 The placeholder checklist

This base ships deliberately unfinished. Anything in `[square brackets]`, and any
empty `""` image path, is a placeholder. There are **60**. Full list:

**Dates — replace `[dates]` / `[MM/YYYY]` with real ones (17 fields)**

```
site.news[0..1].date          work[0..3].date
experience[0..1].period       research[0..1].period
leadership[0..1].period       education[0..1].period
```

**Links that currently go nowhere (6 fields)**

```
links[0].href             https://www.linkedin.com/in/your-handle   ← real handle
links[2].href             https://github.com/your-handle            ← real handle
work[0..3].links[*].href  "#"                                       ← case-study URLs
```

**Titles and text still marked placeholder (11 fields)**

```
work[3].summary          begins "[Placeholder: headline outcome first.]"
research[1].points[0]    "[Placeholder: describe the project]"
publications[0].title    "[working title]"
publications[1].title    "[placeholder title]"
publications[1].summary  "[Placeholder: one-line outcome-first summary.]"
publications[2].title    "[placeholder]"
publications[3].title    "[Your next paper goes here]"
publications[0..2].role  "Supervisor: [name]" / "Mentor: [name]"
hobbies.likes[3].name    "[Placeholder]"
hobbies.choir.items[2]   "[Placeholder: another concert or tour]"
```

**Empty image slots** — on the CV page these are **optional**. A `work[]`,
`projects[]` or `publications[]` entry with an empty `thumb` drops the image column
and the text runs full width; a gallery photo with an empty `src` is skipped, and a
gallery whose photos are all empty disappears along with its heading. Same for
`profile.photo`: no photo means no portrait frame, not an empty one. So you can leave
any of these blank indefinitely. The remaining slots below are the 3D desk textures,
which still fall back to a code-drawn placeholder:

```
work[0..3].thumb              publications[0..3].thumb
hobbies.bento[0..3].src       hobbies.choir.photos[0..2].src
textures.namePlate            textures.poster
```

**Optional, fine to leave empty**

```
audio.meow        audio.purr        bento.llm.apiKey
```

Empty is always valid — every image, audio and texture field falls back to something
drawn or synthesized in code. Nothing breaks if you ship it half-filled.

### 3.2 The résumé

There is **one** CV slot. `profile.resume` is `"/resume.pdf"`, and `resume.pdf`
sits at the repo root. Four things read it:

- the printer, and the sheet of paper you pick up off the desk
- the Résumé app on the contact phone
- the `[CV]` link on the laptop page's About section
- the DOWNLOAD RESUME button on the plain-text page

**To update it, overwrite `resume.pdf`.** Nothing in `content.json` needs touching,
and the filename on disk doesn't matter to visitors — the download links set
`download="Karina-Maharani-Resume.pdf"`, so that is the name people get either way.

The leading `/` is correct: this is a GitHub Pages **user** site, served from the
domain root, so root-relative paths resolve.

**Want to offer a second CV?** `profile.resume` holds only one, but anything in
`links[]` appears both as an app on the contact phone and as a `[LABEL]` link on
the About section:

```json
{ "label": "INDUSTRY CV", "href": "/cv-industry.pdf" }
```

### 3.3 `content.json` key reference

| Key | Shape | Used by |
|---|---|---|
| `profile.name` | string | HUD, laptop page, plain text |
| `profile.tagline` | string | laptop page hero |
| `profile.bio` | string | laptop page, intro window |
| `profile.facts[]` | 8 strings | plain-text page bullets |
| `profile.photo` | path | desk photo frame **and** laptop page avatar |
| `profile.resume` | path | printer, paper, phone, plain text |
| `site.news[]` | `{date, text}` | the "News" block on the laptop page |
| `site.researchInterests[]` | strings | bulleted "Research interests" list at the top of the Research section; omit or empty to hide |
| `site.researchNote` | string | caption under it; empty string hides the line entirely |
| `links[]` | `{label, href, icon?}` | contact phone + laptop page. Labels matching `/linkedin/i`, `/mail/i` or `/github/i` get their own icon and dock slot |
| `work[]` | `{title, role, venue, date, thumb, links[], summary}` | Professional Experience cards — paid roles and internships |
| `projects[]` | same shape as `work[]` | Projects cards — competitions, builds, side projects |
| `research[]` | `{org, role, period, points[]}` | Affiliations & Leadership timeline (`points[]` required) |
| `leadership[]` | `{org, role, period, points[]}` | also in that timeline (`points[]` optional) |
| `education[]` | `{school, degree, period, notes[], courses[]}` | Education section. `notes[]` are bullets; `courses[]` renders as one "Coursework" line, middots between entries. Both optional |
| `publications[]` | `{title, role, venue, status, thumb, links[], summary}` | Research section. A `status` containing "progress" or "placeholder" renders in the muted in-progress style |
| `awards[]` | `{title, result, type, desc}` | wall shelf — **one clickable trophy per entry**; `type` picks the model |
| `choir` | `{org, role, badge, points[], note}` | the framed choral score window |
| `hobbies` | `{intro, bentoTitle, bento[], likes[], choir{}}` | Hobbies section |
| `drinks` | `{iced, milk, water}`, each `{name, toast}` | the mug gacha; `water` is the 1-in-20 rare pull |
| `bento` | see 3.6 | cat chat |
| `audio` | `{music, meow, purr}` | see 3.5 |
| `textures` | `{choralScore, namePlate, poster}` | see 3.4 |

To **add** a project, award, publication or hobby, append an object to the matching
array — the desk and the page both grow to fit. Awards especially: each entry becomes
its own clickable trophy on the wall shelf, and beyond a certain count the extras
register as hidden placeholders so indices stay stable.

### 3.4 Images, textures and sizes

Drop files anywhere (`textures/` is the convention) and point the JSON key at them.
All of these have a code-drawn fallback, so a missing or broken file degrades
gracefully rather than erroring.

| Asset | Key | Size / aspect | Notes |
|---|---|---|---|
| Portrait | `profile.photo` | **4:5**, 512×640 (min 256×320) | Used in the desk frame *and* the laptop hero. Bold and high-contrast — fine detail dies at 240p |
| Choral score | `textures.choralScore` | **1.35:1**, ≥1080×800 | The framed sheet music on the wall |
| Name plaque | `textures.namePlate` | **≈2.73:1**, 768×256 | Empty = a plaque drawn in code. Chunky bold lettering, ≥40px cap height; no thin serifs |
| Wall poster | `textures.poster` | any | Empty = the blue placeholder poster (which has its own joke attached) |
| Work / pub thumbs | `work[i].thumb`, `publications[i].thumb` | **≈16:10**, 180×115 | |
| Hobby photos | `hobbies.bento[i].src`, `hobbies.choir.photos[i].src` | any | Gallery with captions |
| Phone app icons | `links[i].icon` | square SVG/PNG | Overrides `PHONE_ICONS` at `app.js:1760` |

PNG, JPG and SVG all work. 3D surfaces are sampled with `NearestFilter` at 64–128px
for the PS1 look, so there's no point shipping anything high-res for those.

### 3.5 Audio

| Key | Default |
|---|---|
| `audio.music` | `"music.mp3"` — **not in the repo.** Drop a file at the root or point this elsewhere; missing → the built-in chiptune plays |
| `audio.meow` | empty → synthesized |
| `audio.purr` | empty → synthesized |

Volumes, mute states and the rain toggle live in the in-game Settings panel (the gear,
top right) and persist to `localStorage` under the `kd-*` keys.

### 3.6 Bento's chat

Bento answers in three layers, checked in this order:

1. **Special intents**, hardcoded in `app.js` — compliments (`isComp`), "are you an
   AI?" (`isAIQ` → `AI_LINES`, where he insists he's a real cat who secretly read a
   picture dictionary), pet requests, résumé requests, contact requests.
2. **`BENTO_QA`** at `app.js:1668` — the main answer bank, with a comment inviting
   you to edit it freely. Keyword-matched through each entry's `keys[]`.
3. **`content.json` → `bento.qa[]`** — same `{q, keys[], a}` shape, editable without
   touching code. Falls through to `bento.fallback`.

Other `bento` keys: `greeting`, `petYes`, `petDone`, `chips` (the suggested-question
buttons), `magicResume` / `magicContact` (said just before he triggers the printer or
the phone), and `throw.*` — the entire paper-throwing commentary, including `miss[]`
and the escalating `after[]` lines.

**Optional LLM.** Set `bento.llm.enabled: true` and fill in `endpoint` and `model`
(any OpenAI-compatible chat-completions endpoint). `askBento()` at `app.js:1704`
builds a system prompt from your own content and keeps him in character; on any error
it silently falls back to the local answers above.

> Don't put a real API key in `bento.llm.apiKey`. This is a public repo on a public
> site — anyone could read it. Use a serverless proxy if you want this.

**The response guard.** `askBento()` does not trust the endpoint. Before a reply ever
reaches a visitor it must survive all of these, or the local answers take over:

| Check | Why |
|---|---|
| `AbortController`, `L.timeoutMs` (default 8000) | a hung endpoint can't freeze the chat |
| `r.ok` | catches 4xx/5xx |
| `choices[0].message.content` is a non-empty string | catches malformed JSON |
| `looksLikeError(txt)` | catches the nasty one — see below |
| length ≤ 900 chars | an essay isn't cat dialogue |

That fourth check exists because the preconfigured Pollinations endpoint returns
quota and billing failures as **HTTP 200**, with the error sitting in the assistant's
message where a reply should be. Tested against the live endpoint, the anonymous
budget is shared across all keyless users and ran out after about four requests,
after which it returns:

> "The API key used for this request has reached its budget… contact whoever runs the
> app or service you're using."

Without the guard, Bento says that to your visitors, link and all. `BAD_REPLY`
(`app.js:1689`) rejects any reply mentioning keys, quotas, budgets, billing, credits,
auth or gateway errors, or containing a URL. It's deliberately trigger-happy: a false
positive just means a local answer instead, which costs nothing.

**When it fails.** A failure is invisible if the local bank can answer — the visitor
gets the real answer. Only when the LLM fails *and* nothing in the bank matches does
Bento blame the multiverse instead of the API, drawing from `bento.errorLines[]` in
`content.json` (5 lines, with `LOST_SIGNAL` in `app.js` as the code fallback):

> "*ears flatten* …sorry. another me, three universes over, is answering someone
> else's human, and we keep talking over each other. try that again?"

With `enabled: false` this never fires, and an unmatched question gets the ordinary
`bento.fallback`.

### 3.7 Theme and colours

All colours are CSS custom properties at the top of `styles.css`:

```css
:root{
  --void:#07060a; --ink:#f2ead8; --dim:#b9b0c9;
  --win1:#2a3a8c; --win2:#0d1440; --bevL:#e8e8f0; --bevD:#5a5a78;
  --accent:#ffcc4d; --accent2:#ff7a59; --ok:#7fe08a;
  --px:"Press Start 2P",monospace; --vt:"VT323",monospace;
}
```

`--win1`/`--win2` are the dialog gradient, `--bevL`/`--bevD` the bevel highlights,
`--accent` the gold on buttons and hover tags. The two pixel cursors are inline SVG
data URIs in the same block. Fonts load from Google Fonts in `index.html`.

The 3D side is separate: lighting per time of day is the `SKY` / `PHASES` / `ROOM`
tables at `app.js:216–225`, and the keyboard's colour cycle is `KB_PAL` at
`app.js:179`.

The HUD title block (`.hud-name`, `styles.css:97`) is clamped to
`calc(100vw - 104px - safe-area insets)` so the tagline wraps instead of sliding
under the gear button on narrow screens. If you make the gear bigger or add a second
button to `.hud-tools`, raise that 104px to match.

The CONTACT ME button (`.contact`, `styles.css:132`) is an `inline-flex` row with
`white-space:nowrap`, so the pixel phone icon stays beside the label and vertically
centred at every width instead of the label wrapping under it.

### 3.8 The laptop page's sections

The CV page's nav and section order come from one array at `app.js:1548`:

```js
const SECS = [["about","About","About"], ["education","Education","Education"],
  ["work","Experience","Work"], ["research","Research","Research"],
  ["projects","Projects","Projects"], ["experience","Affiliations","Leadership"],
  ["awards","Awards","Awards"], ["hobbies","Hobbies","Hobbies"]];
```

`[id, full label, short label]` — the short one is used when the page renders small
onto the actual 3D laptop screen. Reordering this array reorders the **nav only** —
the sections themselves are emitted in source order inside `siteHTML()`, so move the
matching `<section data-sec="...">` too or the nav will read in a different order
than the page.

These labels are the **nav** only, kept short so the bar stays on one line. The `<h2>`
of each section is written out in `siteHTML()` and is longer: `work` →
"Professional Experience", `research` → "Research & Publications", `experience` →
"Affiliations & Leadership". Note the id `experience` now holds the
affiliations/leadership timeline, not the jobs — those are cards in `work`.

### 3.9 Adding or changing a desk object

Each object is a `createX()` function returning a `THREE.Group`, registered with
`reg(id, group, opts)`:

```js
reg("laptop", lap, {
  label: "LAPTOP · WORK & RESEARCH",     // the hover tag
  aria:  "Laptop: open Karina's ...",    // screen-reader label
  act:   () => go("laptop"),             // what a click does
  dist:  .5                              // how close the camera flies
});
```

Other `opts`: `tab: false` (skip in the Tab cycle), `enabled: false` (hidden until
code enables it, like the printed paper), `egg: true`, `labelY` (tag offset).

Easter eggs have a shorthand — `egg(name, group, label, action)`. The existing ones
(`app.js:547`, `597`, `598`, `942`, `964`, `987`) are good templates: most just play a
tone and `toast()` a random line from `pickLine([...])`.

**To use a glTF model** instead of code-built geometry: load `GLTFLoader` and
`DRACOLoader` from the three r128 examples, have `createX()` return a Group and add
`gltf.scene` to it once it loads, and leave the `reg(...)` call unchanged. Give the
meshes `psMat(color, texture)` to keep the PS1 shading.

On load, the console reports any desk props whose bounding boxes overlap (2cm
buffer) — handy when you move things around.

### 3.10 The Berrry credit

The attribution lives at the bottom of the Settings sidebar (the gear, top right),
as the last element inside `<aside id="settings">` in `index.html`:

```html
<div class="setcredit">THIS PAGE IS POWERED BY
  <a href="https://berrry.io/" target="_blank" rel="noopener">BERRRY</a></div>
```

Styled by `.setcredit` at `styles.css:138` — a divider rule above it, 7px type, the
link in `--accent` gold. It replaced a floating `<footer>` that linked to a `/remix`
path which doesn't exist on this domain.

---

## 4. Accessibility

A real requirement here, not a nice-to-have — the portfolio is partly *about*
assistive tech.

- **No WebGL?** Boot goes straight to a full plain-text version of everything.
  Reachable deliberately at **`?text`**, or via Settings → PLAIN TEXT MODE.
- **Tab** cycles the desk objects, **Enter** opens one. Dialogs trap focus, **Esc**
  returns you to the seat. Arrow keys look around when nothing has focus.
- Two skip links at the top of the page: to the desk-object list, and to plain text.
- ARIA labels on every object; a live region (`#sr`) announces Bento's replies.
- `prefers-reduced-motion` turns off the vertex wobble, head-sway, typewriter effect
  and camera animation.
- Pixelation strength, window time of day and all volumes are user-adjustable.

---

## 5. Deploy

This repo **is** the site — `KarinaMaharani/karinamaharani.github.io`, served by
GitHub Pages from the root of `main`. No build, no workflow: push and it's live in a
minute or two.

```powershell
git add -A
git commit -m "Replace baked build with PS1 desk portfolio"
git push origin main
```

Elsewhere, if you ever want it:

- **Vercel:** `vercel` in this folder, framework "Other", no build command.
- **Netlify:** drag the folder onto app.netlify.com/drop, or `netlify deploy --dir .`
