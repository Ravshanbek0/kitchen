# Phase 01 — Design system and UI kit

You are a senior frontend engineer with a strong eye for visual design, working in this repo.
Read `CLAUDE.md`, `docs/DESIGN.md` (all of it), `docs/SPEC.md` §2 (to know which components are needed) and `docs/PROGRESS.md` first.
Start in plan mode: propose the component list, file structure and the styleguide page, and wait for my OK.

## Goal
`frontend/packages/ui` becomes a small, polished, accessible component kit that gives all four apps the same distinctive look ("Zamonaviy dasturxon"): cream backgrounds, terracotta actions, cobalt accents, round "lagan" plates, Unbounded display type. A `/styleguide` route in the customer app shows every component in every state, in light and dark theme.

## Context you need
- Tokens, signature elements, simplicity rules and component list: `docs/DESIGN.md` §2–§5. Copy the token block exactly into `tokens.css`.
- Styling: plain CSS Modules + CSS custom properties. No Tailwind, no component libraries. Icons: lucide-react.
- Fonts: `@fontsource/unbounded` (600, 700), `@fontsource/manrope` (400, 500, 700).

## Tasks
1. `tokens.css`, `reset.css` (modern minimal reset), `base.css` (body font, colours, focus ring `2px solid var(--c-focus)` with offset, selection colour). Theme switch via `data-theme="dark"` on `<html>`.
2. Components from DESIGN.md §5, each with a CSS Module, TS props, forwardRef where it makes sense, and correct ARIA:
   - `Button` (primary/secondary/ghost/danger, md/lg, `loading`, `fullWidth`), `IconButton` (requires `aria-label`).
   - `Plate` (round image with `--shadow-plate`, lazy loading, fallback = cream circle with emoji), `ItemCard` (plate overlapping the card top, name, description clamp 1 line, `<Money>`, `+` button that becomes `Stepper`; unavailable state greyscale + `Tugadi`).
   - `Chip`/`ChipGroup` (single and multi select), `SegmentedControl`, `Stepper` (min/max, `aria-live` value), `Input`, `TextArea`, `Select`, `PhoneInput` (`+998 __ ___ __ __` mask, returns `+998XXXXXXXXX`), `OtpInput` (4 cells, paste support, auto-submit callback).
   - `Sheet` (bottom sheet: portal, focus trap, Esc and swipe-down to close, `--r-sheet`, grab handle), `Dialog`, `Toast` (queue, `role="status"`), `Tabs`, `Badge`, `StatusPill`, `StatusRing` (5 segments, current one pulses; reduced-motion aware), `Skeleton`, `EmptyState` (ornament behind illustration + one action), `Money` (uses `formatSom`), `Numpad` (POS: 0–9, `00`, `C`, `←`, 64 px keys), `TopBar`, `BottomNav`, `CartPill` (bounce animation on count change).
3. `assets/ornament.svg`: one simple original medallion motif (Rishton/ikat inspired, drawn by you — geometric, 1 colour) used via `currentColor` at 6–10 % opacity; a `Divider variant="ornament"`.
4. `/styleguide` page in `apps/customer` (dev only, not in production build): every component, every variant and state (default, hover, pressed, focus, disabled, loading, error), light + dark toggle.
5. Tests (Vitest + Testing Library): Stepper bounds, PhoneInput normalisation, OtpInput paste and auto-submit, Sheet closes on Esc and returns focus, Money formatting, ItemCard unavailable state has text `Tugadi` and no add button.

## Constraints
- No raw hex colours or px font sizes outside `tokens.css`.
- Touch targets ≥ `var(--tap)`; text contrast AA; everything keyboard reachable.
- Motion only with tokens; respect `prefers-reduced-motion`.
- Keep components presentational — no data fetching inside `packages/ui`.

## Acceptance criteria
- [ ] `/styleguide` renders all components in light and dark theme without console errors.
- [ ] Lighthouse accessibility on `/styleguide` ≥ 95.
- [ ] `grep` finds no hex colours in `packages/ui/src/components/**` (only in `tokens.css` and the svg).
- [ ] The cart pill shows `Savat · 3 · 83 000 so'm` in the styleguide example and bounces when the count changes.
- [ ] StatusRing shows 5 segments; step 2 of 5 = `Tayyorlanmoqda` example renders correctly.
- [ ] All component tests pass; lint and typecheck pass.

## Verify
```
pnpm --dir frontend --filter customer dev   # open http://localhost:5173/styleguide
pnpm --dir frontend -r test && pnpm --dir frontend -r lint && pnpm --dir frontend -r typecheck
```
Take screenshots of the styleguide (light + dark) and save them to `docs/screenshots/01-styleguide-*.png`.

## When done
Append to `docs/PROGRESS.md`, then summarise and suggest phase 02.
