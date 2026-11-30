# Sigma sigma boy sigma boy sigma boy
this is for neetara.store, my moms boutique

i built it for her for fun though

## Updating the shop from Excel

1. Open `/manage-catalog` on the published site and download the current workbook.
2. Edit the `Products` and/or `Events` tab in Excel. Keep the tab names and first-row headers unchanged. Product `details` are separated with `|`; prices are numbers. To add a product photo, insert one picture into that product's cell in the `image` column (column D). Use PNG, JPEG, or GIF. The upload saves the picture under `public/products/` and writes its site path into the catalog. A typed URL in the image cell is also supported. Delete a row to remove an entry.
3. Upload the workbook at `/manage-catalog` and enter the private upload key. The function validates the workbook, writes `public/content.json` to the `main` branch, and the existing Azure workflow deploys the new catalog.

### One-time Azure setup

- The Static Web Apps deployment workflow sends the `api` folder to the managed Functions API.
- In the Static Web App's environment variables, set `CATALOG_UPLOAD_KEY` to a long random secret and `GITHUB_CONTENTS_TOKEN` to a fine-grained GitHub token scoped to this repository with Contents read/write permission. Set `GITHUB_REPOSITORY` to `superjolt/neetara.store` if using a different repo.
- Keep these secrets in Azure settings; never put them in the workbook or frontend source. Give the upload key only to people who should publish catalog changes.
- After setting the variables, redeploy the Static Web App. The admin form is at `/manage-catalog`.

The checked-in workbook at `public/Neetara-Catalog.xlsx` is a starter copy of the current catalog. Download a fresh copy from the admin page after catalog changes.
