# Design system

Source of truth: `references/01-approved-dashboard.png`. Tokens are in `references/design-tokens.json`, `tailwind.config.ts` and `src/styles/index.css`.

| Token | Value | Use |
|---|---|---|
| ink | #171717 | sidebar, text, primary dark buttons |
| cream | #F8E9D9 | zebra base, dialogs |
| pink | #F49AC2 | wordmark, accents |
| hotPink | #D72570 | primary actions, active nav, today marker |
| lilac | #C9BAF5 | service cards |
| lime | #DDF477 | highlights, collab cards, demo chips |
| coral | #EF6243 | errors, high priority |

- **Type:** DM Serif Display for headings, Permanent Marker for the club wordmark and doodles, Caveat for polaroid captions, Inter for the UI.
- **Category cards:** Service is lilac, Collab is lime, Content is peach, Trade is coral, Self Care is pink, Custom is cream. Any event can override its color. Tentative events get a dashed outline.
- **Art:** all illustrations are original inline SVG: collage banner, polaroids, crown doodles, the zebra pattern and 12 stickers. The mood-reference JPEGs are **not** shipped.
- **Accessibility:** visible focus rings, native `<dialog>`, labelled controls, aria-live for date changes and toasts, keyboard alternatives to every drag, and support for `prefers-reduced-motion`.
