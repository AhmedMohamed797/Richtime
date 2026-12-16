# Design system

## Approved storefront foundation (09.5B–C)

Use Amazon-inspired search prominence, category discovery, dense product grids and clear external purchase actions. Keep Richtime logos, Arabic RTL, local Cairo, both themes and existing catalog behavior. Exclude admin and login. No marketplace branding, new commerce flows, invented ratings or paid assets.

PublicLayout owns `.storefront`. Keep overrides in `src/styles/storefront.css` under that boundary. The shared UI defaults and portaled menus outside it retain their original styling. Use explicit local scoping for future storefront portals.

- Light/dark canvas #F3F4F6/#212121, cards #FFFFFF/#2F2F2F, shell #E9DCC9/#171717, navigation #203247/#292929 with white text. Dark decorative borders use #505050, field boundaries #A0A0A0 and hover surfaces #383838.
- Text #172333/#ECECEC, secondary text #526070/#C4C4C4, links #155682/#F2D6A6. Gold #F2C66D actions use #172333/#171717 text. Discounts use #B42336/#FF8997 and stock uses #176B43/#70D6A2.
- Search uses one 2px focus-within outline around both controls, blue in light mode and gold in dark mode. Keep 48px height, 8px by 12px input padding and a distinct keyboard cue on submit.
- Below 64rem, use four equal grid columns with aligned RTL rows, including incomplete rows. Use 8px top padding, 18px icons above balanced 13px labels, a 2px row gap and 6px column gap. Keep offers first, reactive ordering, active underline and at least 44px targets. Desktop keeps the horizontal bar.
- A published homepage image with no nonblank title occupies the full banner area. Keep the catalog H1 visually hidden in this case. Use the configured alt text with a descriptive fallback. Titled banners stack below 640px and reserve up to 52% (448px) for media on wider screens. Contain the complete image in a responsive 16:9 frame capped at 288px high. Side space is expected for narrower artwork.
- Cairo 400–800. Mobile/48rem+ page 22/28, section 18/22, product name 14/16, price 18/22, detail price 26/32, body 16 and metadata 13 px at default zoom. Page-specific sizes and 90rem maximum are tokens for later layouts.
- Use 4px units, 6/8/10px badge/control/card radii and subtle card shadows. Use `.store-field` for 8px label gaps and `.store-badge` for discounts. Retain Input 12px inline and 8px block padding plus reserved icon space. Keep 44px primary targets, visible keyboard outlines and global reduced motion. Target WCAG 2.2 AA including 4.5:1 normal text and 3:1 control boundaries.

## 09.5F product cards and listings

- Use a compact RTL heading and optional wrapping description for categories, offers, search and favorites. Category images stay out of public headers. Keep listing width within 90rem.
- Shared listing and loading grids use 1/2/3/4/5 columns at 0/320/768/1024/1280px. Two columns were verified at 320px. Use equal row heights and 12px gaps, increasing to 16px at 768px.
- Contain the full product image in a square. Keep the missing-image fallback in the same frame. Place the independent 44px favorite toggle at the top inline end. Show one badge at inline start, preferring a positive discount percentage to the generic offer label.
- Reserve two lines for the name, keeping the full name accessible. Emphasize the current EGP price and allow the struck previous price to wrap. Align explicit availability text at the bottom. Maintain logical heading levels and separate keyboard targets for product links and favorites.
- Product details layout remains deferred to 09.5G.

## 09.5G product details and gallery

- Mobile stacks the gallery first, then the compact info block (category eyebrow with a visually hidden «القسم» prefix, H1 name, price row, availability line with a muted remaining-stock span), the bordered purchase-action card, colors/description and related products. From 768px the gallery and info share two columns with the action card under the info; from 1024px the gallery (1.2fr), info (1fr) and sticky action card (17rem) form the Amazon-inspired three-column layout within 90rem.
- The gallery keeps a square contained primary image capped at min(70vw, 20rem) below 768px and 28rem on wider screens, an LTR "n / n" status chip at the inline-end bottom, 44px previous/next chevrons flanking centered contained square thumbnails (48/56/64px by breakpoint), an `aria-current` ring on the active thumbnail and ArrowLeft/ArrowRight keyboard cycling. The missing-image fallback stays in the same square frame.
- The price row uses the 26/32px detail-price token with `tabular-nums`, the struck previous price when higher, and one badge preferring a positive discount percentage («خصم») to the generic «عرض» badge.
- The purchase-action card groups the positive-stock Amazon/Jumia buttons (gold primary for Amazon, outline Jumia secondary, primary Jumia when Amazon is absent), the WhatsApp inquiry (outline with success text) at positive or zero stock, and the full-width favorite and share controls in one separated grid (two columns from 375px, one column at the desktop action width). Purchase links stay hidden at zero stock; all controls keep 44px targets.
- Colors and description live under a separated «تفاصيل المنتج» region; related products keep the approved ProductCard in the shared 1/2/3/4-column grid below a top-border section heading. RTL, reduced motion, focus outlines and both themes are preserved.

## 09.5H acceptance audit (completed)

Verified all public pages (home, category, product details, gallery, search, favorites, sharing, settings) in both light/dark at 320, 360, 375, 768, 1024, 1440px:

- Amazon-inspired desktop layout with gallery, product information, and purchase-action area.
- Mobile-first layout with prominent images, prices, availability, and purchase actions.
- Improved thumbnails, active image indication (LTR n/n chip, aria-current ring), and image proportions (square contained, 48/56/64px thumbnails).
- Price/discount/stock/colors/description hierarchy with detail tokens, tabular-nums, struck previous price when higher, one badge preferring positive discount («خصم»).
- Amazon/Jumia/WhatsApp/favorites/sharing controls consistently styled (44px targets, 5px ring clearance, WCAG 4.5:1 normal/3:1 control contrast).
- RTL and keyboard navigation (ArrowLeft/ArrowRight gallery cycling, focus-visible outlines, logical heading levels).
- Reduced motion: respects prefers-reduced-motion for transitions/skeletons.
- Neutral charcoal dark theme preserved (#212121 canvas, #2F2F2F cards, #171717 shell).
- Compact mobile category navigation verified (stacked header below 640px, 8px top padding, text wrapping).
- Product cards reused ProductCard for related products; ProductGallery contains primary image with missing-image fallback.
- Purchase links hidden at zero stock; WhatsApp visible at zero or positive stock.
- Admin dashboard and login unchanged vs checkpoint a8f38e3 (no admin/login redesign in this phase).
- Complete existing validation suite passed: format, lint, strict typecheck, build, domain 151/151, backend 37/37 plus 2/2 browser, public-local 37/37, Playwright development 144/144 and production preview 28 passed with 116 development-only skips, at 6 widths × 2 themes. Final owner visual acceptance passed 8/8.

All valid criteria preserved: no backend changes, no Cloudinary operations, no admin/login redesign, no new dependencies, no configuration changes, no push or deployment.

## Historical Phase 03 baseline

The Phase 04.1 connectivity probe runs in a separate development test fixture. The storefront retains its Phase 03 design.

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

Use logical inline start and end in CSS. Directional icons flip when their meaning depends on reading direction. Format displayed numbers with the centralized explicit-Latin (`numberingSystem: "latn"`) formatters: `formatNumber` and `formatPercent` in `src/lib/numbers.ts`, and `formatEgp` in `src/lib/currency.ts` (EGP, integer piastres). Preserve Arabic labels, EGP currency, Cairo and RTL; isolate mixed numeric values with `<bdi dir="ltr">` where needed (currency output keeps its Intl bidi marks), and keep Arabic digit input support. Do not change stored data, calculations, validation rules or backend contracts.

## Layout and components

The public shell includes the approved brand logo, disabled search field, favorites route link, theme menu, seven visible category tiles, main content container, and footer. Shared components provide a page heading and loading, empty, and error states.

In later phases, category pages include an image and description. Product grids target two columns on mobile, three on tablets, and four or five at desktop widths when space permits. On mobile, product details start with the gallery, followed by price, description, colors, stock, links, favorites, sharing, and related products. Hide purchase buttons at zero stock and keep configured WhatsApp inquiries available. The planned admin UI uses a responsive sidebar or drawer, edit forms, image ordering and primary selection, and delete confirmation.

### Category navigation

The wrapping list uses three columns by default, four from 36rem of available content width, and seven from 60rem. Grid rows share one height even when Arabic labels wrap. A single trailing mobile card spans the row, and three trailing tablet cards share the width equally. The seven sections form rows of 3+3+1 on phones, 4+3 on tablets and one row on wide screens.

Cards have equal heights within the grid, use 14px Cairo labels at the default root font size, and can grow to accommodate wrapped text. Icons sit above labels on mobile and tablet and move to the inline start on wide desktops. The entire card is a keyboard-focusable link, with the visual order inherited from the RTL document and the existing category order.

## States and interaction

Follow the system preference on the first visit, as specified in the approved design baseline. The menu offers explicit light, dark, and system choices and persists the selection under `richtime-theme` in `localStorage`. System mode responds to operating-system changes while the page is open. The HTML bootstrap applies the resolved scheme before application scripts and CSS load.

Use Arabic accessible labels, visible keyboard focus, and semantic landmarks. The skip link leads to the main content. Respect reduced motion for transitions and skeletons. Provide keyboard-operable galleries and dialogs, alternative text, and accessible status feedback when their features are implemented.
