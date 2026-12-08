---
name: Ara-Potona
description: Être à l'heure dans sa vie. A private, offline memory journal for Android.
colors:
  ink: "#2f47ad"
  ink-soft: "#e6e9f7"
  on-ink: "#ffffff"
  ink-dark: "#a8b6ff"
  ink-soft-dark: "#262c48"
  on-ink-dark: "#141a3a"
  bg: "#f5f5f3"
  surface: "#ffffff"
  surface-2: "#ececea"
  text: "#1c1c1a"
  text-2: "#575752"
  text-3: "#71716b"
  line: "rgb(28 28 26 / 0.09)"
  scrim: "rgb(14 14 13 / 0.4)"
  bg-dark: "#141413"
  surface-dark: "#1d1d1c"
  surface-2-dark: "#282826"
  text-dark: "#ededea"
  text-2-dark: "#b2b2ac"
  text-3-dark: "#93938d"
  line-dark: "rgb(237 237 234 / 0.1)"
  danger: "#c0362c"
  danger-dark: "#ff8a80"
  favorite: "#d6455d"
  favorite-dark: "#ff7a90"
  cat-soleil: "#F5A524"
  cat-corail: "#F2704E"
  cat-rose: "#E6508A"
  cat-nature: "#3FA06B"
  cat-ciel: "#3A8FD0"
  cat-lavande: "#8B78D6"
  cat-ardoise: "#6B7A8F"
  cat-cannelle: "#B5763A"
  cat-lagon: "#2E9C9C"
  cat-prune: "#C2558F"
typography:
  day:
    fontFamily: "Figtree Variable, Roboto, Segoe UI, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Figtree Variable, Roboto, Segoe UI, system-ui, sans-serif"
    fontSize: "1.625rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  title-l:
    fontFamily: "Figtree Variable, Roboto, Segoe UI, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 600
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Figtree Variable, Roboto, Segoe UI, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: "Figtree Variable, Roboto, Segoe UI, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.45
  reading:
    fontFamily: "Figtree Variable, Roboto, Segoe UI, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.65
  label:
    fontFamily: "Figtree Variable, Roboto, Segoe UI, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
  caption:
    fontFamily: "Figtree Variable, Roboto, Segoe UI, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
rounded:
  chip: "8px"
  control: "10px"
  tile: "12px"
  card: "16px"
  sheet: "24px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  base: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "36px"
  button-tonal:
    backgroundColor: "{colors.ink-soft}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "40px"
  fab:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-ink}"
    rounded: "{rounded.card}"
    size: "56px"
  chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-2}"
    rounded: "{rounded.chip}"
    padding: "0 12px"
    height: "32px"
  chip-selected:
    backgroundColor: "{colors.ink-soft}"
    textColor: "{colors.ink}"
    rounded: "{rounded.chip}"
  input:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.text}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "48px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "16px"
  sheet:
    backgroundColor: "{colors.bg}"
    rounded: "{rounded.sheet}"
  category-plate:
    rounded: "{rounded.pill}"
    size: "36px"
  map-pin:
    backgroundColor: "{colors.ink}"
    rounded: "{rounded.pill}"
---

# Design System: Ara-Potona

## Overview

**Creative North Star: "The Quiet Notebook"**

A calm, paper-neutral phone journal where the user's moments carry all the colour. The chrome is a warm-grey ramp with a single ink-blue accent for action and selection; the category palette (Soleil, Corail, Rose, Nature, Ciel, Lavande, plus Ardoise, Cannelle, Lagon, Prune) appears only where a memory or category is shown. Photos are the loudest thing on screen.

Density is comfortable and one-handed: 44px minimum targets, 16px gutters, single column up to 640px (forms) or 720px (detail). The signature structure is the time rail: large day numerals on the left, a hairline thread running through coloured category dots, entries hanging off it. Depth is almost flat: soft ambient shadow on white cards in light mode, none in dark mode. Motion is short and functional.

**Key Characteristics:**
- Neutral chrome, one ink accent, category colour on content only.
- Categories are line icons (Ionicons outline) on a tinted round plate, never emoji.
- One family (Figtree Variable), weight 600 for hierarchy, tabular numerals everywhere.
- Light and dark are both first-class; dark swaps the ink to a light periwinkle and drops shadows.

## Colors

Warm neutral grays plus one ink, with a content-only category palette.

### Primary
- **Encre (Ink)** (`ink` / `ink-dark`): save button, FAB, selected chips and tabs, focus outline, caret, importance steps, seek bar, map pins and clusters, inline links. Its soft form (`ink-soft`) is the selected-state fill for chips, tonal buttons and segmented switches.

### Neutral
- **Papier (bg)**: page and toolbar background; also the sheet background.
- **Blanc (surface)**: cards, inset lists, writing card, tab bar, map overlays.
- **Galet (surface-2)**: input fills, pressed rows, image placeholders, empty-state icon disc.
- **Graphite (text)**, **text-2** (secondary copy, unselected chip text, times), **text-3** (captions, counts, placeholders).
- **Line**: 9% (light) / 10% (dark) hairlines for dividers, the rail thread, chip borders.
- **Danger** (destructive, recording dot, invalid fields) and **Favorite** (heart only) are the only other semantic hues.

### Category palette
Ten user-assignable colours (`cat-*`). Never used raw on chrome. Three derived treatments, all via `color-mix(in oklab)`:
- **Tint**: category colour at 16% (light) / 24% (dark) over surface, for plates, selected category chips and pills.
- **Category ink**: category colour mixed 28-40% toward black (light) or white (dark), for icon glyphs and category labels on tints.
- **Solid**: the raw colour only for timeline dots, chip dots, swatches and the selected plate in the category grid (white glyph, double ring).

### Named Rules
**The Content Carries Colour Rule.** Category hues appear only on things that represent a memory or a category. Toolbars, buttons, tabs, inputs and map pins stay neutral or ink.

**The One Ink Rule.** Every interactive emphasis (primary action, selection, focus, progress) is ink. No second accent.

## Typography

**Display Font:** Figtree Variable (with Roboto, Segoe UI, system-ui)
**Body Font:** Figtree Variable

**Character:** One friendly geometric-humanist sans; hierarchy comes from size and weight 600, never from a second family, uppercase or tracking.

### Hierarchy
- **Day** (600, 2rem, 1, -0.02em): day numeral on the time rail.
- **Headline** (600, 1.625rem, 1.2): memory and place detail title, balanced.
- **Title L** (600, 1.375rem): toolbar titles, writing-card title field.
- **Title** (600, 1.0625rem, 1.3): entry titles (2-line clamp), empty-state headings, recorder time.
- **Body** (400-500, 0.9375rem, 1.45-1.55): excerpts, inputs, list names.
- **Reading** (400, 1rem, 1.65, max 65ch): memory text on detail.
- **Label** (500-600, 0.8125rem): buttons, chips, segment labels, group labels, fact labels.
- **Caption** (400-500, 0.75rem): meta, counts, hints, tab labels.

### Named Rules
**The Sentence Case Rule.** No uppercase labels and no letter-spaced eyebrows; day and month names only capitalise their first letter.

## Layout

4px grid; 16px is the page gutter and default inset. Common steps: 4, 8, 12, 16, 24, 32. Form sections are separated by 32px, sheet sections by 28px. Single column, centred: forms max 640px, detail max 720px. Content clears the FAB with 96px bottom padding. Toolbar 56px, tab bar 64px.

The time rail is a grid of `44px time | 24px dot | 1fr body | auto thumb` (56px date column when grouped by category), with a 1px thread behind the dots. Galleries are 3-column grids with 2px gaps; place photo grids 4 columns. Horizontal strips (chips, photos) bleed to the screen edge with 16px scroll padding.

## Elevation & Depth

Nearly flat, tonal. White surfaces sit on the warm-grey page with one ambient shadow; dark mode sets that shadow to `none` and relies on the surface steps alone. Overlays on the map add a 1px line ring to the shadow so they read over tiles.

### Shadow Vocabulary
- **Ambient** (`0 1px 2px rgb(28 28 26 / 0.06), 0 4px 12px rgb(28 28 26 / 0.05)`): cards, inset lists, writing card, recorder, clips, map overlays.
- **FAB** (`0 2px 4px rgb(0 0 0 / 0.12), 0 8px 20px rgb(0 0 0 / 0.12)`): the add-memory button only.
- **Pin** (`0 1px 3px rgb(0 0 0 / 0.35)`): map markers, plus an ink halo when selected.

### Named Rules
**The Paper Not Glass Rule.** No blur, no glow, no gradients on chrome. The only gradient is the photo viewer's top scrim over black.

## Shapes

Soft rounded rectangles and full circles. Radius steps: chips 8px, controls and inputs 10px, tiles (photo thumbs, recorder, clip, place field, map zoom) 12px, cards and lists 16px (CSS: `--ap-radius-control`, `--ap-radius-tile`, `--ap-radius`), sheets and alerts 24px. Buttons, segmented switches, search bar and pills are fully round. Every dot (category plate, timeline dot, importance step, pin, swatch) is a circle. Dashed 1px borders mean "add something here" (add photo, start recording, choose a place).

## Components

### Buttons
- **Shape:** fully round pill (999px), weight 600, sentence case, no shadow.
- **Primary (Save):** ink fill, on-ink text, 36px high in the toolbar, label size.
- **Tonal:** ink-soft fill, ink text, 40px.
- **Icon button:** 44px circle, transparent, text-2 glyph; solid variant is ink (play, record).
- **FAB:** 56px ink square with 16px radius, bottom-right, on every main section.

### Chips
- **Style:** 32px, 8px radius, white with hairline border, text-2, 16px outline icon.
- **Selected:** ink-soft fill, ink text, no border. Category chips select into their own tint and category ink, with a colour dot.
- **Static (tags):** surface-2, no border. Press scales to 0.97.

### Cards / Containers
- **Corner Style:** 16px.
- **Background:** surface on bg.
- **Shadow Strategy:** Ambient (none in dark).
- **Border:** none; rows inside are split by hairlines.
- **Internal Padding:** 16px; list rows min 64px.

### Inputs / Fields
- **Style:** surface-2 fill, 1px transparent border, 10px radius, 48px min height, body 500.
- **Focus:** border turns ink; global focus-visible is a 2px ink outline, 2px offset.
- **Error:** border and message in danger.
- The writing card is borderless: a white card with a title-L field over an auto-growing body.

### Navigation
- Bottom tab bar, white, 64px, caption labels; selected is ink, rest text-3.
- Toolbars match the page background with a hairline underline; segments use a 2px ink indicator.

### Category Plate (signature)
Circle (24 / 36 / 44px) filled with the category tint, holding its outline icon at half the plate size in category ink. In the category grid, the selected plate fills solid with a white glyph and a 2px gap ring in the category colour.

### Time Rail (signature)
Day header with the large numeral; entries show time, a 12px category dot ringed in page colour, 2-line title and excerpt, caption meta with the category name in category ink, optional 64px thumbnail with a photo count badge.

### Importance Steps
Five 14px circles in 36x44px hit areas; outlined at 30% text, filled ink when on. A 10px read-only meter shows the same scale on detail.

### Map Markers
One ink colour; size encodes place importance 1-5 (14, 18, 24, 30, 38px), 2.5px `--ap-pin-ring` border (surface in light, page background in dark). Levels 1-2 use a lighter ink mix and 2px border. Selected scales 1.15 with an ink halo. Clusters are ink with on-ink count, sized to their most important child + 10px (min 32px). Dark mode inverts and dims tiles.

### Voice Notes
Dashed start button; while recording a white 60px bar with a breathing danger dot and tabular time. Clips are white 12px tiles with an ink seek bar and a pill switch for audio/transcript.

### Motion
Ease `cubic-bezier(0.2, 0, 0, 1)`, 150ms for state, 220ms for selection and entry (map card rises 12px). Press feedback is a small scale. All motion collapses under reduced motion.

## Do's and Don'ts

### Do:
- **Do** keep chrome neutral and use ink for every action, selection, focus and progress state.
- **Do** show categories as an outline icon on a tinted circle plus the category colour, derived with `color-mix(in oklab)` from the single category hex.
- **Do** keep touch targets at 44px minimum, extending hit areas with pseudo-elements where the visual is smaller.
- **Do** design both themes: shadows off in dark, ink lightened, tints at 24%.
- **Do** write warm, sentence-case French in tutoiement; empty states invite, never scold.

### Don't:
- **Don't** use category colours on toolbars, buttons, tabs or map pins.
- **Don't** use emoji for categories; they are always a line icon plus colour.
- **Don't** colour map markers by category; size carries importance, ink is the only hue.
- **Don't** add a second accent, gradients, glows or uppercase tracked labels.
