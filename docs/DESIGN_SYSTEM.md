# Design system

## Identity

The mobile-first storefront uses `lang="ar"` and `dir="rtl"`, with a shadcn Radix DirectionProvider for component direction. The original Richtime layout draws on familiar catalog navigation. The light theme uses a beige header and banner above white content. The header and footer share the linked BrandLogo component. It serves the original navy and gold `/images/logo-light.png` or the pearl and gold `/images/logo-dark.png` according to the resolved theme directly over each landmark background in both themes. The image uses object-fit: contain and heights of 48px, 56px and 64px at the base, 640px and 1024px breakpoints. The banner is a labeled placeholder pending owner copy.

## Color tokens

| Token             | Light   | Dark    |
| ----------------- | ------- | ------- |
| Background        | #FFFFFF | #212121 |
| Foreground        | #43372B | #ECECEC |
| Primary           | #E9DCC9 | #ECECEC |
| Secondary         | #F5EFE6 | #2F2F2F |
| Accent            | #B69A76 | #383838 |
| Accent foreground | #2D2115 | #ECECEC |
| Muted             | #F5EFE6 | #2F2F2F |
| Muted foreground  | #675646 | #B4B4B4 |
| Border            | #E4D9CB | #424242 |
| Input             | #826F5C | #424242 |
| Ring              | #765631 | #B4B4B4 |
| Card              | #FFFFFF | #2F2F2F |
| Destructive       | #A22A28 | #F87171 |
| Success           | #286148 | #4ADE80 |
| Warning           | #7E4D16 | #FBBF24 |

The approved light palette is unchanged. Use the deeper accent foreground on beige accent fills. In dark mode, the header, footer and banner use #171717. Inputs and elevated menus use #303030. Neutral hover surfaces use #383838. Primary buttons use #ECECEC with #171717 text and a #D9D9D9 hover fill. Reserve #D4AF37 for brand details and the offers badge. Use the subtle border token for decorative separations. Values and paired foregrounds are defined in `src/styles/globals.css`.

## Typography and layout

Cairo Variable is the primary font. Vite serves its WOFF2 files locally through Fontsource. The [SIL Open Font License](../public/licenses/cairo-ofl.txt) is included with the build. The shell uses a 4px spacing unit, a 10px base radius, a max content width of 80rem, and 16px, 24px, or 32px inline gutters as the viewport widens. It uses Tailwind's 40rem, 48rem, and 64rem breakpoints. Form controls have a visible border. Elevated controls such as the theme menu use a restrained shadow.

Use logical inline start and end in CSS. Directional icons flip when their meaning depends on reading direction. Format prices with `formatEgp`, which uses `Intl.NumberFormat("ar-EG")` with EGP and receives integer piastres.

## Layout and components

The public shell includes the approved brand logo, disabled search field, favorites route link, theme menu, five visible category tiles, main content container, and footer. Shared components provide a page heading and loading, empty, and error states.

In later phases, category pages include an image and description. Product grids target two columns on mobile, three on tablets, and four or five at desktop widths when space permits. On mobile, product details start with the gallery, followed by price, description, colors, stock, links, favorites, sharing, and related products. Hide purchase buttons at zero stock and keep configured WhatsApp inquiries available. The planned admin UI uses a responsive sidebar or drawer, edit forms, image ordering and primary selection, and delete confirmation.

### Category navigation

Below 640px, the category list uses six grid tracks. Each of the first three cards spans two tracks, and each of the last two spans three tracks, so both rows fill the content container. From 640px through 1023px, five equal cards share a row when the category container has at least 36rem of inner width. Constrained tablet containers keep the two-row layout. At 1024px and above, five equal cards share a row aligned to the storefront container.

Cards have equal heights within the grid, use 14px Cairo labels at the default root font size, and can grow to accommodate wrapped text. Icons sit above labels on mobile and tablet and move to the inline start on desktop. The entire card is a keyboard-focusable link, with the visual order inherited from the RTL document and the existing category order.

## States and interaction

Follow the system preference on the first visit, as specified in the approved design baseline. The menu offers explicit light, dark, and system choices and persists the selection under `richtime-theme` in `localStorage`. System mode responds to operating-system changes while the page is open. The HTML bootstrap applies the resolved scheme before application scripts and CSS load.

Use Arabic accessible labels, visible keyboard focus, and semantic landmarks. The skip link leads to the main content. Respect reduced motion for transitions and skeletons. Provide keyboard-operable galleries and dialogs, alternative text, and accessible status feedback when their features are implemented.
