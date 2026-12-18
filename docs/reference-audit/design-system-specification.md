# Sevenco design system proposal

Use the photography-first editing and long-form product hierarchy seen on [Ardesia Blu](https://www.furlanmarri.com/products/ardesia-blu) with Sevenco’s existing dark, high-contrast direction. Exact reference font families and weights are unverified. Typography below is a proposal, subject to review alongside the existing DESIGN.md.

| Token family | Proposed values |
|---|---|
| Display / UI / data | Georgia or a licensed editorial serif for display, system sans for controls and body, tabular numerals for price and specs |
| Type scale | Display clamp(36px, 6vw, 80px), section 28–44px, body 16/24px, secondary 14/20px |
| Canvas / surface / text | #101010 / #1B1B1B / #F5F1EA |
| Muted text / accent / focus | #BDB5AA / #DFC29A / #F4D38F |
| Spacing | 4, 8, 12, 16, 24, 32, 48, 64, 96 px |
| Gutter / max width | 16px phone, 24px tablet, 40px desktop / 1440px |
| Layout bands | Under 640px compact, 640–1023px intermediate, 1024px and up wide |
| Controls | 44px practical target, visible outline with offset, status by text and icon as needed |
| Motion | 120ms feedback, 200ms disclosure, 320ms drawer. Reduced motion removes travel and nonessential effects |

Use an understated header with a clearly named catalog link and cart control. Group support links when there is enough content to justify a menu. Use a stacked disclosure menu on phone. Build reusable product card, image gallery, price, availability, spec list, disclosure, dialog, fields, cart row, and empty/error components with their disabled, pending and focus states.

Use original front, profile, caseback, wrist and detail photography as applicable. Standardize catalog crops at 4:5, reserve media dimensions and keep essential detail inside the crop on phones. Use a separate wide hero crop. Provide meaningful alt text for informative shots and empty alt text for redundant decoration. Prioritize one lead image, load other images as needed and serve bounded sizes from Cloudinary.

Home uses one lead story with selected products. Catalog uses a repeatable grid and clear browsing controls. Detail uses a gallery, purchase panel and labeled specs. Cart and checkout prioritize quantities, current prices and next action. Editorial and support use a narrower reading column. Carry shared labels, focus treatment and spacing across each surface. Verify WCAG AA contrast, keyboard operation, 200% zoom and performance with representative imagery before approval.
