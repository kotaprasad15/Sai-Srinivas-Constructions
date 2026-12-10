# Sai Srinivas Constructions website

One-page website for Sai Srinivas Constructions, Visakhapatnam, run by Kota Srinivasa Rao.
It shows his career (ESSAR, then MES, then his own firm), the three kinds of work (civil,
electrical and mechanical), the projects with their photos, and ways to call or send a
WhatsApp message.

At the top of the page, a factory is drawn and built in seven stages as the visitor scrolls,
from Plan 1 (layout plan) to Plan 7 (finished building): a steel-framed shed with a two-storey
concrete office, because most of the firm's projects are industrial. The factory is an
illustration of the process, and the page says so. It is not one of the firm's projects.

The site is plain HTML, CSS and JavaScript. There is no build step: upload the folder as it is
to any web host.

## Preview it on a computer

The page has to be opened through a small local web server. Opened straight from the folder,
it only shows the still pictures and no project list. From this folder, run:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000 in a browser.

## Things still to fill in

Anything highlighted in yellow with a dashed outline on the page is a placeholder. So is any
grey box that says "Photo needed". In the files, placeholder text is written in
[square brackets].

| Where | What is needed | File |
|---|---|---|
| Journey | Portrait of Kota Srinivasa Rao | `index.html` |
| Journey | A few lines in his own words | `index.html` |
| Journey | Years and role at ESSAR | `index.html` |
| Journey | Years at MES, the kinds of works, and a photo of the enlistment certificate | `index.html` |
| Journey | The year the firm started, and a photo on one of his sites | `index.html` |
| Services | Confirm or change the example lists under civil, electrical and mechanical works | `index.html` |
| Projects | Real projects and their photos (the three entries there now are samples) | `data/projects.js` |
| Site photos | Photos for the site photo grid | `data/projects.js` |
| Contact | Office address | `index.html` |

### Add a project

1. Put its photos in a new folder, for example `photos/projects/autonagar-shed/`.
   JPG or WebP files about 1600 pixels wide and under 400 KB each load quickly.
2. In `data/projects.js`, copy a sample entry and fill in the real details. Give it its own
   `id`, delete the `placeholder: true` line, and list the photos. The first photo is the one
   shown in the project list.
3. Delete the sample entries once the real projects are in.

For before and after pictures, fill in `before` and `after`. The details window then shows a
slider that compares the two.

### Ongoing projects

Ongoing projects stay hidden while `showOngoing` is `false` in `data/projects.js`. When it is
`true`, the Projects section shows a Completed / Ongoing switch. For an ongoing project, set:

- `status: 'ongoing'`
- `stage`: a number from 1 to 7, using the same stages as the animation
- `expected`: the expected handover date

### Journey photos

Put the photos in `photos/journey/`. In `index.html`, find the box that says
"Photo needed" in the career journey section and replace it with an image. For example, this
box:

```html
<div class="ph-photo timeline__photo" style="--ratio: 3 / 2">…</div>
```

becomes:

```html
<img class="timeline__photo" src="photos/journey/mes-certificate.jpg" alt="MES enlistment certificate" />
```

For the portrait, replace the box inside `<figure class="journey__portrait">` with
`<img src="photos/journey/portrait.jpg" alt="Kota Srinivasa Rao" />`.

### Before going live

- The site is live at https://saisrinivasconstructions.vercel.app (Vercel, deployed from the
  `main` branch). If it moves to its own domain, change the `canonical`, `og:url` and `og:image`
  lines in `index.html` to the new address. The `og:image` picture is shown when the link is
  shared on WhatsApp or Facebook.

## Logo

The logo files are in `assets/logo/`. On the website the logo is shown in the site's colours
(yellow and off-white on dark steel grey); its shapes are exactly as supplied.

| File | Used for |
|---|---|
| `logo-tile.svg` | The logo on its dark tile, in the header |
| `logo-mark.svg` | The logo without a background, in the footer |
| `favicon.svg`, `favicon-32.png`, and `favicon.ico` in the main folder | The icon in the browser tab |
| `apple-touch-icon.png` | The icon when the site is saved to a phone's home screen |
| `logo-512.png` | A large picture of the logo, for social media profiles |
| `logo-original-colours.svg` | The logo as a drawing in its original orange and white on black. It stays sharp at any size, so use it for printing, signboards and letterheads |
| `logo-original.png` | The picture of the logo as it was supplied |

## How it is built

| Part | Where |
|---|---|
| Page structure and text | `index.html` |
| Styles (fonts, colours, layout for computer and phone) | `css/styles.css` |
| Scroll animation, project list, photo viewer, enquiry form | `js/main.js` |
| The 3D factory and its seven stages ([Three.js](https://threejs.org)) | `js/hero-scene.js` |
| Scroll animation library ([GSAP](https://gsap.com), with ScrollTrigger and Flip) | `vendor/gsap/` |
| 3D library | `vendor/three/` |
| Fonts (Anek Latin, Source Serif 4) | `fonts/` |
| Still pictures of the seven stages | `assets/stages/` |
| Picture shown when the link is shared | `assets/og-image.jpg` |

The enquiry form has no server behind it. It puts the visitor's details into a WhatsApp
message to +91 73370 05866, and the visitor sends it from WhatsApp.

Some visitors see still pictures instead of the animation:

- visitors who have asked their device to reduce motion;
- visitors whose browser cannot show 3D graphics.

### Re-making the still pictures

The still pictures in `assets/stages/` and `assets/og-image.jpg` are made from the 3D scene.
After changing `js/hero-scene.js`:

1. Start the local server on port 8123 from this folder:

   ```bash
   python3 -m http.server 8123
   ```

2. In another terminal, run:

   ```bash
   node tools/render-stills.mjs
   ```

   This needs Node.js and Playwright.
