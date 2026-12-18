# Interaction catalog

| Pattern | Reference evidence | Sevenco behavior and acceptance |
|---|---|---|
| Global navigation | [Homepage](https://www.furlanmarri.com/) exposes grouped links and duplicated labels in extraction | Use buttons for disclosure, links for navigation. Escape closes and restores focus. Touch is supported independently of hover |
| Category browsing | [Listing](https://www.furlanmarri.com/collections/all-watches) exposes category destinations | URL records filters and sort. Back restores state. Clear all, loading, empty results and API errors remain available |
| Gallery and specs | [Product detail](https://www.furlanmarri.com/products/ardesia-blu) exposes multiple images and labeled specification buttons | Provide previous/next and thumbnails with accessible labels. Swipe can supplement buttons. Use disclosures for stacked specs or accessible tabs with keyboard navigation |
| Product availability | Sample detail shows color, stock note and add action. [Archived sample](https://www.furlanmarri.com/products/red-hunter) lacked an add label in extraction | Update availability with the selected item and announce add success. Keep unavailable products readable. Block order submission if inventory or price needs review |
| Cart | Header control and add affordance observed. Drawer animation, quantities and checkout transitions remain unverified | Drawer is dismissible, traps focus while open and returns focus on close. Full cart works as a direct route. Quantity updates and failures get visible feedback |
| Order request | Reference payment and confirmation remain unverified | Preserve fields on validation failure. Show inline errors and a summary. Guard duplicate submissions and display a request reference after server confirmation |
| FAQ / support | [FAQ](https://www.furlanmarri.com/faq) exposes grouped question content | Disclosure button exposes state. Support links are real destinations |
| Editorial image motion | [Historical agency case study](https://www.vendry.io/case-study/furlan-marri-crafting-a-timeless-e-commerce-experience) establishes the visual direction. Current motion timing remains unverified | Use CSS for control feedback. Consider richer motion only when it clarifies a transition or demonstrates a product detail. Keep reduced-motion states immediate |

Verification still needed on the reference at 390, 768 and 1440 px: viewport captures, menu open and close, visible focus order, gallery swipe and zoom, actual font CSS and computed families, cart behavior and checkout entry where public access permits. Avoid typing real personal details or submitting a purchase. No live viewport captures were collected for this audit.
