# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
User specified: Next.js App Router, TypeScript, and Tailwind CSS in `client/`; Node.js, Express, TypeScript, and MongoDB via Mongoose in `server/`.

## Users
- Shoppers browsing and comparing watches who need clear product details and a straightforward order-request flow.
- Store staff reviewing incoming requests and maintaining the catalog.

## Product Purpose
Sevenco Store helps shoppers discover watches and submit an order request. Success means customers can find relevant products and send complete requests, while staff can review and process those requests manually.

## Positioning
The product combines a watch catalog with a no-payment order-request workflow that puts requests directly in an admin dashboard for manual handling. No broader market differentiation has been established.

## Operating Context
Shoppers search, filter, sort, and compare products, then submit contact and delivery details with their cart. Staff review requests and manage products and catalog groupings in the admin area. The experience must work on mobile as well as desktop.

## Capabilities and Constraints
- In scope: catalog, search, filters, cart, checkout without payment, order confirmation, and admin dashboard.
- Checkout saves an order request for manual processing; it must not collect payment details.
- Product prices and order snapshots use Pakistani rupees (PKR).
- Staff manage product images through Cloudinary; credentials remain server-side.
- Out of scope: online payments, customer accounts/login, reviews, and wishlists.
- Admin scope includes staff login, order workflows, product management, and categories/brands; page behavior is specified in `docs/pages/`, with unresolved business rules tracked in `DECISIONS.md`.
- Phase 4 inventory rules are approved in D-011: staff-verified physical stock, derived available stock, auditable adjustments, and low-stock monitoring. Phase 6 adds transactional checkout reservations and cancellation; dispatch and shipment remain Phase 7 work.

## Brand Commitments
Customer-facing brand name: **Sevenco Store**. The brief requires a bold, modern, luxurious-but-bold direction. An established voice and brand assets have not been provided; do not invent them.

## Evidence on Hand
The project brief is the source for the product scope and technical constraints. No approved product catalog, product imagery, testimonials, pricing claims, or other marketing evidence has been provided. Do not fabricate these.

## Product Principles
- Make product information and comparison clear.
- Keep order submission straightforward and explain that staff process it manually.
- Collect only the information needed to process an order request.
- Make the core shopper and staff workflows usable on keyboard and mobile.
- Keep future payment and customer-account features outside the current scope.

## Accessibility & Inclusion
Meet WCAG AA contrast requirements and respect `prefers-reduced-motion`. Preserve keyboard access and readable, perceivable form feedback throughout shopper and staff workflows.
