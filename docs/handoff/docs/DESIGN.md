# Design direction

**Feel:** professional, calm and natural, with a pastel watercolor wash and painted flowers behind the content. Not cutesy: no script logo, no sticker-like decorations, no tilted cards, small corner radii.

The prototype (`prototype/index.html`) is the visual reference. Tokens are in `design/tokens.css`.

## Palette

| Token | Hex | Use |
| --- | --- | --- |
| paper | `#fbf9f5` | Page background |
| ink | `#2f2c3a` | Text, headings |
| soft | `#5f5a6e` | Secondary text |
| line | `#e4dde0` | Borders and rules |
| blush | `#f3dfe5` | Wash, sold tag |
| peach | `#f7e8dc` | Wash |
| butter | `#f9f0d3` | Reserved tag, notes |
| sage | `#dbe8d6` | Wash, buttons, drop zone |
| mint | `#e4efe0` | Wash, available tag |
| sky | `#dde9f3` | Not-for-sale tag |
| lavender | `#e9e3f1` | Wash |
| accent | `#a65d7a` (default, editable) | Primary buttons, price, active nav underline, announcement bar |
| leaf | `#6f9a76` | Divider rule, drop-zone border |

Pastels are for backgrounds and washes only. Text and controls must meet WCAG AA contrast. White text on the four accent presets meets 4.5:1.

## Type

- **Headings and logo:** Fraunces (Google Fonts), weights 300 to 500. The logo is the site name in Fraunces, plain.
- **Body and UI:** DM Sans, 400 to 700, 16px base, 1.65 line height.
- Headline sizes use `clamp()`: h1 about 2.1 to 3.3rem, h2 about 1.6 to 2.1rem.

## Shape and surfaces

- Cards and tiles: 6 to 8px radius, soft shadow `0 2px 14px rgba(47,44,58,.08)`, rising to `0 8px 24px rgba(47,44,58,.14)` on hover with a 2px lift. No rotation.
- Buttons: 6px radius. Primary uses the accent with white text; secondary is a sage fill; "alt" is an outlined button.
- Tags (status): small uppercase, 4px radius.
- Image frames: white mat, 8px radius, soft shadow. Paintings sit on plain white or paper so the background never fights the art.
- Dividers: a thin gradient rule with a tiny watercolor blossom in the middle.

## Animated background

Three layers, all fixed behind the content, all non-interactive:

1. **Washes:** five large blurred circles (blur about 80px) in blush, sage, peach, mint and lavender, drifting slowly (about 38s ease-in-out, alternate, small translate and scale).
2. **Grain:** a subtle SVG turbulence overlay (multiply blend, about 30% opacity) for paper texture.
3. **Watercolor flowers:** five painted flowers (peach, rose, lavender, blue, butter yellow) placed near the edges, partly off-screen, swaying a few degrees over about 16s. Each flower is layered translucent petals with a darker pooled edge, ragged edges from an SVG turbulence displacement filter, a yellow center with specks, and a washed green stem with leaves. At 700px and below they scale down and fade.

The prototype generates the flowers in code (`flower()`, `PAL`, `blossomMark()` in the script). You may keep that approach or replace it with hand-painted raster/SVG assets if Neely supplies her own. Prefer her real watercolor scans if she has them: paint-on-white scans can be multiplied over the background.

Controls in Settings: animated background on/off, watercolor flowers on/off. Honor `prefers-reduced-motion` by stopping all animation regardless.

Performance: the washes and flowers must not cause layout shift or jank. Use `transform` and `opacity` only for animation, keep the flowers lightweight, and pause animation when the tab is hidden.

## Layout

- Max content width 1100px, 20px side padding.
- Sticky header with a translucent paper background and backdrop blur; nav items are quiet, the active one has a 2px accent underline.
- Gallery uses CSS columns (masonry): 3 columns with a 240px minimum column width, 20px gap.
- Home hero: two columns on desktop (text left, framed featured image right), stacked on mobile.
- Contact: a 290px details panel beside the form area on desktop, stacked below 860px.
- Footer: divider, site name and note, then a small faint "Studio login" link (12px, about 50% opacity).

## Motion

- Page view fade-in: 0.5s, 6px rise.
- Hover transitions 0.2 to 0.3s.
- Everything honors `prefers-reduced-motion`.

## Accessibility checklist

- Alt text required on every piece; images keep true proportions.
- Visible focus rings (3px, light blue) on all controls.
- Lightbox and dialogs trap focus, close on Escape, restore focus.
- Form fields have labels; errors are announced.
- Touch targets at least 44px tall on mobile, including the member zone.
