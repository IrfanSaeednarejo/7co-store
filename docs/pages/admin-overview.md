# Admin Overview

## Purpose and route
Give authenticated staff a scanable snapshot of order workload and catalog health. Route: `/admin`.

## User stories
- See current order counts and recently submitted requests.
- Jump directly to an order or catalog management.

## Data and API
`GET /api/v1/admin/dashboard`; counts by order status, latest orders, active product/category/brand counts. `GET /api/v1/admin/auth/session` protects route. Counts use a defined time zone; business-day rules require confirmation.

## Component tree
`AdminLayout → PageHeader → StatusCountCards → RecentOrdersTable → CatalogSummary → QuickActions`.

## States
- Loading: dashboard skeletons and `aria-busy`.
- Empty: first-use state explains no order requests yet and links to products.
- Error: safe retry banner; partial data may remain visible with individual section failures.
- Success: current metrics and links.

## Responsive behavior
Desktop uses status cards and compact tables; mobile stacks cards and renders recent orders as labelled summaries with horizontal overflow avoided.

## Interactions and motion
Cards navigate to filtered orders; refresh is user initiated or low-frequency. Use `fast` 120 ms focus and `standard` 220 ms section updates. Reduced motion omits count-up effects.

## Accessibility and SEO
Require session, proper table headers or list semantics on mobile, meaningful headings, keyboard navigation, and AA contrast. `noindex`, no public sitemap entry.

## Acceptance criteria
- Only authenticated staff see dashboard data.
- Every metric has a clear definition and links to its underlying list.
- Empty and partial-failure states remain actionable.

## Test plan
Test auth redirect, count calculations, empty dashboard, partial/full API errors, table/list semantics, responsive layout, and keyboard navigation.
