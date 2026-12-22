# Staff catalog management

Phase 4 inventory: Product create/edit keeps catalog fields but cannot replace stock. Staff open `/admin/inventory`, verify a physical count as the one-time opening balance, then use the inventory record for auditable adjustments. Existing `inventory.quantity` is displayed only as a candidate. Unreconciled products are unavailable to shoppers, even if the catalog status is active. Do not deploy this expanded workflow before Phase 6 checkout reservations are verified.

The Products, Categories and Brands sections are available from staff navigation. Staff can save drafts and publish products with an active brand, an active category, a short description and verified images with alt text. The first image is the storefront thumbnail. The review limits are eight images per product, JPEG, PNG and WebP, 8 MiB per image, and at most 6,000 pixels on either side.

Catalog edits that coordinate product and taxonomy records require a MongoDB replica set. For local review, use an initialized single-node replica set and include its name in `MONGODB_URI`. A standalone database can continue serving catalog reads. Production can use the deployment's replica-set connection string.

## Cloudinary setup

Keep `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` in the API environment. The key must allow image uploads and resource verification. The browser posts the image to Cloudinary with a server-signed SHA-256 request. The API assigns a random ID under `sevenco/catalog/`, restricts the signed format list and disables overwrite. No client-selected upload parameters enter the signature.

Cloudinary accepts its timestamped upload signature for up to one hour. Sevenco separately gives the issuing staff member ten minutes to verify the uploaded image. The API confirms actual format, bytes, dimensions and identity through Cloudinary before recording a canonical image URL. The 8 MiB application limit applies to image attachment. A direct upload may reach Cloudinary before verification rejects it. Unattached uploads and detached images remain in the Cloudinary account for manual cleanup.

## Review policy

Archive hides products from public browse and detail routes. Archived products and existing order snapshots are preserved. Archive for a brand or category is blocked while an unarchived product references it. Changing active taxonomy to draft is blocked while any active product uses it. An archived record can be restored by editing its publication status subject to the usual validation rules.

Product and taxonomy updates require the revision seen by the editor. A stale revision returns a conflict and leaves the other editor's changes intact. Keep the form open to copy any draft changes before reloading the current record.
