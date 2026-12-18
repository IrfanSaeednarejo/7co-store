# Design system draft

Direction: dark, high-contrast, luxurious-but-bold. Treat these tokens as the planning baseline; refine them with page specs before implementation.

## Palette
- Canvas: `#090A0C`; raised surface: `#12151A`; interactive surface: `#1B2027`.
- Primary text: `#F4F3EF`; secondary text: `#B7BBC2`; muted text: `#858B94`.
- Accent: warm brass `#D7A84B`; accent hover: `#F0C66D`.
- Success: `#48B887`; warning: `#F0B84B`; error: `#F06A64`.
- Check semantic text/background pairs for WCAG AA contrast before shipping; never use color alone to convey state.

## Type, spacing, shape, elevation
- Type scale: 12, 14, 16, 20, 24, 32, 48, 64 px; use a restrained display face for headings and a highly legible sans serif for controls and body copy.
- Spacing base: 4 px, with common steps 4, 8, 12, 16, 24, 32, 48, 64, 96 px.
- Radii: 4 px for controls, 8 px for cards, 12 px for prominent panels; use pill shapes only for compact chips.
- Elevation: subtle borders and layered dark surfaces first; reserve soft shadows for overlays and floating controls.

## Motion
- Tokens: fast 120 ms, standard 220 ms, expressive 420 ms; use ease-out for entrances and ease-in-out for state changes.
- Prefer opacity and transform. Avoid motion that delays navigation or essential feedback.
- Under `prefers-reduced-motion: reduce`, remove parallax, scroll choreography, and nonessential transitions.

## Component and accessibility rules
- Keep focus rings visible and high contrast; support keyboard operation and touch targets of at least 44 by 44 px.
- Label inputs, announce validation errors, preserve logical heading order, and provide useful alt text for product imagery.
- Use consistent spacing and surface tokens. Product cards must expose clear name, price, and action affordances.
