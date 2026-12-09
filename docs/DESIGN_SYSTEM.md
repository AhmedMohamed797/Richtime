# Design system

## Identity

The mobile-first storefront uses `lang="ar"` and `dir="rtl"`, with a shadcn Radix DirectionProvider for component direction. The original Richtime layout draws on familiar catalog navigation. The light theme uses a beige header and banner above white content. The temporary Richtime wordmark is text, and the banner is a labeled placeholder. The logo asset and banner copy are pending owner input.

## Color tokens

| Token             | Light   | Dark    |
| ----------------- | ------- | ------- |
| Background        | #FFFFFF | #181614 |
| Foreground        | #43372B | #F5EFE6 |
| Primary           | #E9DCC9 | #302923 |
| Secondary         | #F5EFE6 | #352C25 |
| Accent            | #B69A76 | #D4B68E |
| Accent foreground | #2D2115 | #2D2115 |
| Muted             | #F5EFE6 | #302923 |
| Muted foreground  | #675646 | #D0BDA8 |
| Border            | #E4D9CB | #51463C |
| Input             | #826F5C | #917D6B |
| Ring              | #765631 | #E5BC86 |
| Card              | #FFFFFF | #26221F |
| Destructive       | #A22A28 | #F5A59C |
| Success           | #286148 | #9DD1B5 |
| Warning           | #7E4D16 | #F2C17B |

The approved light palette is unchanged. Use the deeper accent foreground on beige accent fills. Its contrast is 5.88:1 in light mode and 8.12:1 in dark mode. Main text on the page measures 11.54:1 and 15.79:1, respectively. Use the stronger input token for control boundaries and the ring token for focus. Against the primary region, these measure at least 3.55:1 and 4.94:1 across both schemes. Use the subtle border token for decorative separations. Values and paired foregrounds are defined in `src/styles/globals.css`.

## Typography and layout

Cairo Variable is the primary font. Vite serves its WOFF2 files locally through Fontsource. The [SIL Open Font License](../public/licenses/cairo-ofl.txt) is included with the build. The shell uses a 4px spacing unit, a 10px base radius, a max content width of 80rem, and 16px, 24px, or 32px inline gutters as the viewport widens. It uses Tailwind's 40rem, 48rem, and 64rem breakpoints. Form controls have a visible border. Elevated controls such as the theme menu use a restrained shadow.

Use logical inline start and end in CSS. The Richtime wordmark is isolated with `bdi`. Directional icons flip when their meaning depends on reading direction. Format prices with `formatEgp`, which uses `Intl.NumberFormat("ar-EG")` with EGP and receives integer piastres.

## Layout and components

The public shell includes the temporary wordmark, disabled search field, favorites route link, theme menu, five visible category tiles, main content container, and footer. Shared components provide a page heading and loading, empty, and error states.

In later phases, category pages include an image and description. Product grids target two columns on mobile, three on tablets, and four or five at desktop widths when space permits. On mobile, product details start with the gallery, followed by price, description, colors, stock, links, favorites, sharing, and related products. Hide purchase buttons at zero stock and keep configured WhatsApp inquiries available. The planned admin UI uses a responsive sidebar or drawer, edit forms, image ordering and primary selection, and delete confirmation.

### Category navigation

Below 640px, the category list uses six grid tracks. Each of the first three cards spans two tracks, and each of the last two spans three tracks, so both rows fill the content container. From 640px through 1023px, five equal cards share a row when the category container has at least 36rem of inner width. Constrained tablet containers keep the two-row layout. At 1024px and above, five equal cards share a row aligned to the storefront container.

Cards have equal heights within the grid, use 14px Cairo labels at the default root font size, and can grow to accommodate wrapped text. Icons sit above labels on mobile and tablet and move to the inline start on desktop. The entire card is a keyboard-focusable link, with the visual order inherited from the RTL document and the existing category order.

## States and interaction

Follow the system preference on the first visit, as specified in the approved design baseline. The menu offers explicit light, dark, and system choices and persists the selection under `richtime-theme` in `localStorage`. System mode responds to operating-system changes while the page is open. The HTML bootstrap applies the resolved scheme before application scripts and CSS load.

Use Arabic accessible labels, visible keyboard focus, and semantic landmarks. The skip link leads to the main content. Respect reduced motion for transitions and skeletons. Provide keyboard-operable galleries and dialogs, alternative text, and accessible status feedback when their features are implemented.
