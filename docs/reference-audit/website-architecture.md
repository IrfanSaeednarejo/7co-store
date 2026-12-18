# Furlan Marri reference architecture

The [live homepage](https://www.furlanmarri.com/) groups its navigation into Watches, About Us and Services. Watches leads to current products, collection families, accessories and archives. About Us leads to the brand story, showroom, customer stories and press. Services groups production updates, retailers, after-sales, returns and warranty, contact and FAQ. The shared shell exposes currency, cart and release signup. The footer provides signup, contact channels, social links and policies.

| Visitor goal | Reference pattern | Sevenco destination |
|---|---|---|
| Find a watch | [All Watches](https://www.furlanmarri.com/collections/all-watches) links to separate category views and priced product entries | /catalog with URL-backed filters and sorting |
| Explore a family | [All Collections](https://www.furlanmarri.com/collections/all-collections) presents collection families as editorial entry points | Catalog category links first. Dedicated collection pages require curated content |
| Research retired pieces | [Archives](https://www.furlanmarri.com/collections/archives) groups models by year | Proposed editorial archive, dependent on catalog history and archive policy |
| Evaluate a watch | [Ardesia Blu](https://www.furlanmarri.com/products/ardesia-blu) layers price, availability and purchase controls with imagery and specs | /products/[slug] |
| Order | Header cart and product add action are visible in public content | /cart → /checkout → /order-confirmation/[reference] |
| Learn and get support | About and Services connect editorial content to practical follow-up | Prefer one support destination at launch if approved copy exists. Add editorial routes as content is ready |

Sevenco Store uses PKR and anonymous order requests handled by staff. A currency selector, newsletter, showroom bookings, retailer locator and article system are proposals requiring business owners and content. The existing exclusions cover customer accounts, wishlist, reviews and online payment.

Evidence comes from public page content and links. Repeated labels in the extraction cannot establish menu implementation, viewport visibility or animation. See the interaction catalog for verification gaps. The [Rezo Zero case study](https://www.vendry.io/case-study/furlan-marri-crafting-a-timeless-e-commerce-experience) provides historical art direction context.
