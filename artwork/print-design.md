# The flight print

The dashboard takes its visual language from illustrated aviation travel posters. The countdown and the next action share the clear side of the sky. On a phone, the controls sit above and to the left of the aircraft. The student’s plan and subjects stay on the same paper background.

## Artwork inventory

Made with the built-in ChatGPT Image tool. The composition is a visual reference. Its example counts, dates and schedules are fictional and never shipped to the browser. The six illustration files in `src/art/` are the runtime assets. They were encoded as WebP after generation. The links below give each image's path and generation mode.

| Image | File | Process |
| --- | --- | --- |
| Dashboard composition | [`dashboard-study.webp`](dashboard-study.webp) | Generated from text |
| Day panorama | [`src/art/summit.webp`](../src/art/summit.webp) | Generated from the dashboard composition |
| Subject illustrations | [`src/art/study-marks.webp`](../src/art/study-marks.webp) | Generated from the dashboard composition with transparency |
| Day panorama for phones | [`src/art/summit-mobile.webp`](../src/art/summit-mobile.webp) | Generated from the day panorama |
| Night panorama | [`src/art/summit-night.webp`](../src/art/summit-night.webp) | Edited from the day panorama |
| Night panorama for phones | [`src/art/summit-night-mobile.webp`](../src/art/summit-night-mobile.webp) | Edited from the phone panorama using the night panorama as a lighting reference |
| Study tools | [`src/art/desk-marks.webp`](../src/art/desk-marks.webp) | Generated from the subject illustrations with transparency |

All data, typography and controls in the product are HTML. The CSS in [dashboard.css](../src/styles/dashboard.css) chooses a single background for the current theme and width. The subject and study tool illustrations each use four equal quadrants in a transparent WebP. When an artwork request fails, the buttons retain their labels, the sky has a fallback colour and the page remains usable. The logo in [aviation.tsx](../src/aviation.tsx) is an original vector drawing.

## Final prompts

### Dashboard composition

```text
Use case: ui-mockup
Create a gorgeous high-fidelity desktop web application screenshot, edge-to-edge, wide 16:10. This is a design study for an independent Indian Air Force exam study tool called "AFCAT Command Center". Take the aesthetic of an art-directed aviation journal, 1960s Indian tourism lithograph meets precise modern Swiss product design. An exceptionally clean, confident, useful student home. Real printed texture in the illustration, crisp UI typography. Flat 2D screen only.

Slim full-width warm white navigation bar. Left is a striking custom navy wing emblem with vermilion tip and bold slanted AFCAT wordmark, tiny "COMMAND CENTER" below. Center links "Today", "Study", "Practice", "Review", "Progress", orange hairline under active Today. Right aligned search loupe, moon, dark navy circular profile monogram "C".

Immediately below, a dramatic horizontal panoramic masthead across the full width, height roughly a third of the screen. Dreamy cream pale sky on left ACTUALLY seamlessly turning into a richly illustrated right side. A luminous detailed editorial screenprint of a sleek silver and dark navy civilian sport training jet, orange accents, no markings or weapons, banking up and to the right in front of one large flat vermilion sun, sweeping thin contrail behind, layered cobalt Himalayan snow ridges and block-print clouds. Dream of flight. This banner feels like a collectible travel print. In the left clear space, bold navy type, little uppercase "AFCAT 01/2027     •     31 JANUARY 2027", enormous tight sans serif headline "50 days to go." (make the period red-orange). Then two easy actions, solid ink-navy "Start practice", clean outlined "Full mock". Do not overdesign.
Below that on warm white paper, a centered, beautifully aligned two-column workspace, plenty of calm space. No sidebar. No generic tiles. Main wide column title "Today's plan" bold, date small beside. Hairline progress rule, "0 of 5 complete" and "180 min left". A tidy study timeline, five rows with an outlined circle checkbox each, "Indian Polity", "Defence", "Current Affairs", "MCQ practice", "Spaced revision". Show durations. Navy "Start lesson" button in first row. Other rows restrained. Second column title "Practice by subject". Four tidy list rows each with a charming small, artistic navy and orange vintage blueprint spot illustration of a globe, book, calculator and isometric cubes; label, item count. Thin hairlines, no shadows. Beautiful type hierarchy, useful, comfortable reading. Purposeful, feels crafted with real design taste. No browser chrome, no computer, no fake glossy 3d effect, no generic dashboard grid, no AI sparkle marks, no emojis, no borders round the whole page, no mock presentation framing.
```

### Day panorama

```text
Use case: illustration-story
Input image: reference for the exact printed illustration in the top horizontal banner only.
Primary request: Supply the artwork alone for the website, edge to edge ultra-wide 3:1 panorama. Recreate the illustration from the reference, with NO writing or interface. Remove every single text, logo, menu, word, number and button from the image. Extend the scenery to fill the whole frame. Keep the distinctive vintage hand-printed Indian aviation travel poster, subtle ink grain, dark indigo shadows, luminous silver, saturated burnt vermilion flat orange sun disc and warm white snow ridges. Very elegant and polished.
Composition is crucial. Entire left 40% is almost empty luminous warm ivory paper-colored sky with fine screenprint grain, fading smoothly into blue sky at the middle. NO clouds or hills on the left 35%, only subtle ink stipple. On the right, a gorgeous, beautifully drawn silver and deep navy unarmed civilian airshow training jet, scarlet-orange nose and tail tip, angled climbing from left to right in three-quarter view, one sweeping white contrail toward center-left. The aircraft must be completely visible between x=58% to x=93% and y=25% to y=61%, against the orange disc centered at x=73% and y=43%. The sun diameter is 56% of image HEIGHT. Luminous cream cumulus clouds. Himalayan mountain range across the lower right 65% of the picture with highest peaks at y=57%, deep dark blue slopes layering toward the bottom. Important details all within the middle 65 percent of image height as the top and bottom will be cropped by the layout. Detailed mid-century print texture. No marks on aircraft, no insignia, no weapons, no other aircraft.
The whole output should be the single continuous scenic background with generous pale empty space on the left; no UI, no caption, no banner border, no frames. Widest panoramic landscape aspect ratio, 3:1.
```

### Subject illustrations

```text
Use case: illustration-story
Input image: art direction reference for the four illustrated study subjects in the lower right-hand corner.
Primary request: ONE SQUARE 2 by 2 sprite sheet on a transparent background for a real educational web app. Recreate just the four small editorial spot illustrations seen in the lower right-hand corner of the reference dashboard. Each should be a beautiful standalone small, readable illustration in 1950s Indian lithograph travel poster style, opaque ivory paper shapes with rich dark midnight blue ink hatching, bright vermilion accents, subtle dry-print texture, restrained detail and crisp edges. No words or typography. No background.
Arrange EXACTLY four well-isolated art objects on a 2x2 perfectly regular grid without any grid lines: ONE old-school terrestrial globe on a stand with vermilion continents in the upper LEFT quadrant, ONE open cream book with ink lines and orange book cover in the upper RIGHT quadrant, ONE angled vintage scientific desk calculator with a blank dark display, navy buttons and a couple of orange keys in lower LEFT, ONE tidy stack of three solid isometric cubes with navy hatched sides and orange faces in lower RIGHT. Each object fully visible and perfectly centered within its own square quadrant, even consistent scale, same generous transparent padding on all sides. Each occupies 76% of the width or height of its own quadrant. Square output, with object centers at (25%,25%), (75%,25%), (25%,75%), (75%,75%). Never put objects on a single line. Bright warm ivory highlights INSIDE each object must be opaque.
Only these four isolated illustrations. Do not include UI, aeroplane, interface, words, text, logos, labels, numbers, borders, background washes, plaques, boxes, shadows, or panel dividers. Always transparent in between and around the objects.
```

### Day panorama for phones

```text
Use case: illustration-story
Image 1: reference artwork. Create the narrow mobile layout of this same printed illustration as a new landscape 4:3 rectangle, almost square. The purpose is a smartphone website header with live typography and buttons, which I will add myself. Keep exactly the same gorgeous mid-century travel lithography with warm white-gold paper, indigo pop art jet trainer with orange tips, warm white clouds and deep blue Himalayan peaks. Recompose for this much narrower format. Leave plenty of light warm ivory BLANK sky on the left half, plus the WHOLE TOP THIRD spanning from the left edge to the right edge must be pale empty paper sky with subtle screenprint grain, no objects. The dramatic aircraft and sun should be on the RIGHT in the LOWER HALF: a clearly visible, beautifully proportioned unarmed civilian training aircraft with orange nose banking up and right, spanning x=47% to x=97%, positioned between y=43% and y=73%, in front of a flat orange sun disk centered at x=77%, y=57% and a bank of fluffy clouds, faded rich cerulean blue ink sky behind the plane. The jet trails a white curving contrail down to the left, above bluish ridges along the very bottom. Dark blue peaks in lower right, low horizon at lower left. Maintain negative space in the top AND left.
Only the full bleed scenic illustration, no lettering, no text or numbers, no insignia, no UI elements, no weapons, no borders, no watermark.
```

### Night panorama

```text
Use case: lighting-weather
Input image 1: edit target. Exact same ultrawide 3:1 panoramic illustration in an inky midnight blue NIGHT palette for the dark appearance of this site. Keep framing, proportions, aircraft, clouds and ridgelines at the EXACT original positions. Shift lighting to navy blue hour in the Himalayas. Entire left 40 percent MUST be very dark deep midnight navy negative space with a rich subtle printed paper grain, no objects, restrained ink. Right sky more saturated indigo, sparse tiny warm distant stars, a large flat PALE GOLD full moon exactly replacing the existing vermilion sun disk. Crisp blue moonlight catches the silver fuselage of this unarmed civilian jet and the edges of the clouds and distant snowy peaks, the nose and tail tips are still red-orange. Thin long white contrails. Rich layers of deep blue-ink snow ridges, without losing the beautiful mid-century block-printed travel poster feel. Keep the left side dark and clear for white lettering I will place myself. No writing, logos, lettering, weapons, UI, overlays, ornaments or borders. Wide 3:1 landscape panorama exactly as the original.
```

### Night panorama for phones

```text
Use case: lighting-weather
Image 1 is the edit target. Image 2 is only a color and lighting reference.
Keep EXACTLY the same 4:3 framing, every object, layout and negative space of image 1, the nearly square mobile illustration. Convert its bright daylight into a deep midnight blue NIGHT sky to match the second image: entire top third and the entire left 40% very dark ink navy with subtle fine printer's grain, not cream paper. Cobalt blue sky behind the aircraft, few distant pinpoint stars. Full large gold MOON replacing the orange disc in the precise same position. Indigo shadow, bright moonlight on snow, silver fuselage and cloud edges, white contrail. Orange tips on nose and tail of this unarmed civilian sport plane. Keep exactly the position, orientation and size of the plane on lower right and the mountains at the very foot of image 1. The blank top and left areas must remain very dark, calm and empty. 4:3 overall aspect ratio. A vintage lithograph at blue hour. No writing, no numbers, no lettering, no added symbols, no weapons, logos, borders or UI.
```

### Study tools

```text
Use case: illustration-story
The reference image is a sheet of 4 illustrated icons with a globe, book, calculator and cubes. Create a NEW matching set for other pages of the same printed academic guide. Use image 1 as a reference for ink lines, weight, colour, whitespace and style ONLY. The new four objects are completely different.
Primary request: ONE SQUARE 2 by 2 grid sprite sheet on a truly transparent background. EXACTLY FOUR isolated illustrations, all with completely transparent space between, no grid lines, drop shadows, backgrounds or other decorations. Each of the four equal quadrants has exactly one vintage object centered within it, with 8% margins on all sides. They must not overlap any center line.
TOP LEFT: a round magnetic pocket compass for navigation with a tiny brass loop on top, blue dial, a diagonal contrasting vivid orange and cream needle, bold tick marks instead of letters. Show it from slightly above so the ring is almost circular.
TOP RIGHT: closed navy clothbound study notebook, slightly rotated, visible cream page edges and one bold vermilion red ribbon bookmark protruding from the bottom. A simple cream star emblem centered on the cover.
BOTTOM LEFT: a folded cream broadsheet newspaper in three-quarter view tilted a little. A navy horizontal masthead bar, simple orange sunrise image box, and columns of dark navy lines suggesting stories. No actual letters.
BOTTOM RIGHT: a vintage handheld mechanical stopwatch, almost front facing, with a round cream face, dark navy hands, a thin vermilion sweep hand and a top push button, clear bold tick marks instead of numerals.
Style: beautiful 1950s illustrated atlas. Clear bold shapes, crisp dark navy outlines, fine stippling and hatch shadows inside objects. Limited inks navy blue, pale warm ivory, tiny vermilion highlights, matching the reference. Hand-drawn, sophisticated lithograph, readable even at small sizes. ABSOLUTELY NO text, numbers, lettering, labels, branding, extra objects or backdrop. True alpha.
```
