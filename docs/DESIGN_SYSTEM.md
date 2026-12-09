# Design system — initial proposal

## Identity

Brand: Richtime. Mobile-first Arabic RTL with `lang=ar` and `dir=rtl`. The catalog has an original identity and takes layout inspiration from Amazon. The light theme uses beige across roughly the upper quarter of the home page and white across the remaining body. The proportion adapts to the content and viewport. Dark mode is included. Logo asset and copy are pending owner input.

## Tokens (proposed, validate contrast)

| Token      | Light   | Dark    |
| ---------- | ------- | ------- |
| background | #FFFFFF | #181614 |
| header     | #E9DCC9 | #302923 |
| surface    | #F5EFE6 | #26221F |
| foreground | #43372B | #F5EFE6 |
| accent     | #B69A76 | #D4B68E |
| border     | #E4D9CB | #51463C |

Use dark text on light accent; verify WCAG AA contrast for text, interactive states and focus. Semantic success/error colors must be contrast-tested. Font: Cairo proposed, self-host licensed font if practical with fallback sans-serif. Use logical CSS properties for RTL and isolate numeric prices/URLs as needed. EGP display with Arabic labels and consistent number formatting.

## Layout and components

Category tiles wrap or scroll accessibly. Category pages include an image and description. The product grid uses approximately two columns on mobile, three on tablet, and four or five on desktop when space permits. The header includes the logo, search, theme, and favorites. The home page includes a single banner, section tiles, and product cards with consistent image aspect ratio, name, price, and availability. On mobile, the product detail gallery comes first, followed by price, description, colors, stock, links, favorites, sharing, and simple related products. Hide purchase buttons at zero stock and keep the WhatsApp action available when configured. Admin uses a responsive sidebar or drawer, tables or mobile cards, forms, image ordering and primary selection, and delete confirmation.

## States and interaction

Loading skeletons, empty states, error/retry, success/error messages, visible focus, keyboard-operable gallery/dialogs, accessible labels and alt text, no hover-only actions. Persist theme locally; respect system preference initially. Simple Motion transitions respect prefers-reduced-motion. No fabricated ratings or product imagery in production. Use shadcn components with RTL verified for installed version.
