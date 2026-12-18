# Prioritized implementation roadmap

Phase 2 foundation is complete. This audit is a planning deliverable. The project brief requires Gate 2 approval before the design primitives slice and review after each subsequent slice.

| Priority | Slice | Exit criteria |
|---|---|---|
| 1 | Design primitives | Confirm typography and color choices against DESIGN.md. Review header, cards, dialogs, prices, states and reduced motion on desktop and phone |
| 2 | Catalog API and page | Published products, URL filters, sort and pagination. Confirm search scope and mobile and keyboard behavior |
| 3 | Product detail | Original photos, verified watch specs, price, availability and clear cart action. Review gallery keyboard and touch behavior |
| 4 | Cart and order requests | Revalidate inventory and PKR prices, guard duplicate requests, persist snapshots and return a reference. Review invalid and stale cart states |
| 5 | Staff authentication and orders | Protected staff access, approved status transitions and auditable staff actions |
| 6 | Staff catalog and Cloudinary | Product and reference-data editing, scoped signed uploads and archive rules |
| 7 | Home, support and editorial | Curate original photo and copy assets. Add editorial or service pages where the content and operational owner are confirmed |
| 8 | Release readiness | Review browser behavior, keyboard and contrast, responsive screenshots, performance, API integration and deployment configuration |

Resolve early: actual product assortment, photography rights and shot list, navigation labels, merchandising order, product specs and SKU rules. Resolve before checkout: shipping, taxes, address fields, stock policy, order statuses and retention. Before staff tools: session policy, account bootstrap, Cloudinary formats and limits. Before editorial: publishable brand story, support policy, press permissions and actual service offerings. Before launch: API hosting, environments and monitoring owner.

The reference’s currency selector, payment gateway, account, wishlist and customer review features fall outside the approved Sevenco release. Additional editorial routes, signup, showroom and 3D require separate product decisions. Start with CSS transitions and static photography, then evaluate richer interactions against a specific merchandising need and mobile performance budget.

Complete the outstanding viewport and computed typography checks from the interaction catalog before using any reference measurements in design review.
