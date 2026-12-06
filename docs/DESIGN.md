# Qozon — Design System

Goal: **modern and recognisable, but simple.** Someone who has never used the app should place an order in under a minute; someone who sees a screenshot should remember it. We get the "unusual" from a few strong signature elements, not from complicated layouts.

## 1. Concept: "Zamonaviy dasturxon" (modern dastarkhan)

Warm bread-cream backgrounds, terracotta (qalampir / tandir) as the action colour, Rishton-ceramic cobalt as the accent, wide bold headings, dishes served on round "lagan" plates. A quiet Uzbek ornament appears only in a few places (dividers, empty states, splash) at very low opacity — a hint, never decoration overload.

## 2. Tokens (`frontend/packages/ui/src/tokens.css`)

All colours, sizes and motion come from CSS custom properties. Components never use raw hex values.

```css
:root {
  /* colour — light (customer, courier, admin) */
  --c-bg: #FAF5EC;          /* non / cream */
  --c-surface: #FFFFFF;
  --c-surface-2: #F3EBDD;   /* chips, inputs */
  --c-ink: #1E1B16;         /* text */
  --c-muted: #6E675C;       /* secondary text */
  --c-line: #E6DCCB;        /* borders */
  --c-primary: #E4572E;     /* terracotta — main action */
  --c-primary-press: #C9461F;
  --c-on-primary: #FFFFFF;
  --c-accent: #1F4E9A;      /* Rishton cobalt — links, selected, info */
  --c-accent-soft: #E3EAF7;
  --c-success: #2E8B57;
  --c-warning: #E59A1C;
  --c-danger: #D7263D;
  --c-focus: #1F4E9A;

  /* type */
  --font-display: "Unbounded", system-ui, sans-serif; /* headings, prices, order numbers */
  --font-body: "Manrope", system-ui, sans-serif;      /* everything else */
  --fs-xs: 12px; --fs-sm: 14px; --fs-md: 16px; --fs-lg: 18px;
  --fs-xl: 22px; --fs-2xl: 28px; --fs-3xl: 40px; --fs-hero: 64px;

  /* shape & space (4-pt grid) */
  --r-sm: 10px; --r-md: 16px; --r-lg: 24px; --r-sheet: 28px; --r-pill: 999px;
  --s-1: 4px; --s-2: 8px; --s-3: 12px; --s-4: 16px; --s-5: 20px; --s-6: 24px; --s-8: 32px; --s-10: 40px;
  --tap: 48px;              /* minimum touch target */

  /* depth */
  --shadow-1: 0 1px 2px rgb(30 27 22 / .06), 0 2px 8px rgb(30 27 22 / .06);
  --shadow-2: 0 8px 24px rgb(30 27 22 / .12);
  --shadow-plate: 0 10px 20px -6px rgb(30 27 22 / .35);  /* under dish photos */

  /* motion */
  --ease: cubic-bezier(.2, .8, .2, 1);
  --t-fast: 150ms; --t-base: 220ms; --t-slow: 320ms;
}

[data-theme="dark"] {        /* POS + kitchen */
  --c-bg: #14120F;
  --c-surface: #211E19;
  --c-surface-2: #2C2822;
  --c-ink: #F6F1E7;
  --c-muted: #A79F92;
  --c-line: #3A352D;
  --c-accent: #6F9BE8;
  --c-accent-soft: #23314A;
  --tap: 64px;               /* POS fingers, not thumbs */
}

@media (prefers-reduced-motion: reduce) {
  :root { --t-fast: 0ms; --t-base: 0ms; --t-slow: 0ms; }
}
```

Fonts are self-hosted with `@fontsource/unbounded` (600, 700) and `@fontsource/manrope` (400, 500, 700). Both cover Uzbek Latin (o', g') and Cyrillic.

## 3. Signature elements (use them consistently — this is what makes the app recognisable)

1. **Lagan plates.** Dish photos are always circular, shot top-down (admin crops to a square; CSS makes the circle), with `--shadow-plate`. On item cards the plate overlaps the top edge of the card by ~20 %. Placeholder when no photo: cream circle with the category emoji.
2. **Display numbers.** Prices, totals and order numbers use `--font-display`. Order number on tracking and kitchen screens is huge (`--fs-hero`).
3. **Status ring.** On customer tracking (C8) a ring around `#101` fills in 5 segments (new → cooking → ready → on the way → delivered) in terracotta; the current segment pulses gently. The same ring in miniature is the status pill in lists.
4. **Cart pill.** A floating terracotta pill `Savat · 3 · 83 000 so'm` above the bottom nav; a soft bounce (scale 1 → 1.06 → 1, `--t-base`) when an item is added.
5. **Ornament.** One SVG motif (simplified Rishton/ikat medallion) in `packages/ui/src/assets/ornament.svg`, used only: as a thin divider between home sections, behind empty-state illustrations, on the splash/login screen. Opacity 6–10 %. Never behind text that must be read.
6. **Bottom sheets** with `--r-sheet` top corners and a grab handle for item details, login, payment, cancel reasons. Users stay in context instead of jumping between pages.

## 4. Simplicity rules (non-negotiable)

- One primary (terracotta) button per screen. Secondary actions are outlined or text buttons.
- Max two levels of navigation. Anything deeper becomes a bottom sheet.
- Body text ≥ 16 px on mobile; labels ≥ 14 px; POS ≥ 18 px; kitchen item names ≥ 28 px.
- Touch targets ≥ `--tap`. Spacing between adjacent tap targets ≥ 8 px.
- Colour contrast WCAG AA (4.5:1 for text). Terracotta on cream is for large text and buttons only; small text uses `--c-ink` / `--c-muted`.
- Every state is shown in words, not only colour (e.g. `Tugadi` label + greyscale, not just grey).
- Numbers are formatted by one helper `formatSom(93000) → "93 000 so'm"`.
- Forms: labels above inputs, inline errors under the field in `--c-danger`, the submit button tells what happens (`Buyurtma berish · 93 000 so'm`, not `OK`).
- Skeletons for loading (shape of the real content), friendly empty states with the ornament and one action.
- Motion explains, never decorates: sheet slides (`--t-base`), list items fade/slide 8 px, cart pill bounce. No parallax, no autoplay video.

## 5. Components (`frontend/packages/ui`)

`Button` (primary / secondary / ghost / danger; sizes md, lg; loading state), `IconButton`, `Card`, `Plate` (round photo with fallback), `ItemCard`, `Chip` / `ChipGroup` (single & multi), `Stepper`, `Input`, `PhoneInput` (+998 mask), `OtpInput`, `TextArea`, `Select`, `SegmentedControl`, `Sheet` (bottom sheet with focus trap & swipe-to-close), `Dialog`, `Toast`, `Tabs`, `Badge`, `StatusPill`, `StatusRing`, `Skeleton`, `EmptyState`, `Money`, `Numpad` (POS), `MapView` / `MapPicker` (wraps the map provider), `TopBar`, `BottomNav`, `CartPill`.

Each component: CSS Module + tokens only, keyboard accessible, `aria-*` correct, documented with an example on the `/styleguide` page of the customer app (dev only).

## 6. Per-app notes

| App | Theme | Layout | Notes |
|---|---|---|---|
| Customer | light | mobile, 360–480 px column centred on desktop | appetite first: big plates, few words, cart pill |
| Courier | light, high contrast (`--c-muted` darker: `#4F493F`) | mobile | readable in sunlight: 18 px body, big buttons at the bottom (thumb zone), one action per step |
| POS | dark | landscape, left rail + content + right order panel | 64 px targets, numpad always reachable, no hover-only actions |
| Kitchen | dark | full-screen grid of order cards | readable from 2 m: item names ≥ 28 px, timers colour-coded + text (`5 daq kechikdi`) |
| Admin | light | desktop sidebar + content, data tables | denser (14 px tables), same tokens and buttons |

## 7. Do / don't

- ✅ Cream background, white cards, terracotta for the one main action, cobalt for selection and links.
- ✅ Real food photography on plates; consistent top-down angle.
- ❌ Gradients on buttons, glassmorphism, neon, more than 2 font families, icons without labels in navigation.
- ❌ Ornament on every screen; text over busy photos; carousels for anything except banners.
