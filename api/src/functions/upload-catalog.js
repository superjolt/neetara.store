const { app } = require("@azure/functions");
const ExcelJS = require("exceljs");

const productColumns = ["id", "name", "price", "image", "category", "description", "details"];
const eventColumns = ["id", "title", "date", "time", "place", "description"];
const text = (value) => value == null ? "" : String(value).trim();

function rowsFromSheet(sheet, columns, sheetName) {
  if (!sheet) throw new Error(`Missing worksheet: ${sheetName}`);
  const headers = sheet.getRow(1).values.slice(1).map((value) => text(value).toLowerCase());
  const missing = columns.filter((column) => !headers.includes(column));
  if (missing.length) throw new Error(`${sheetName} is missing columns: ${missing.join(", ")}`);
  const indexes = Object.fromEntries(columns.map((column) => [column, headers.indexOf(column) + 1]));
  const rows = [];
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const record = Object.fromEntries(columns.map((column) => {
      const value = row.getCell(indexes[column]).value;
      return [column, value && typeof value === "object" && "text" in value ? value.text : value];
    }));
    if (Object.values(record).some((value) => text(value) !== "")) rows.push(record);
  });
  return rows;
}

function validateIds(rows, label) {
  const ids = new Set();
  for (const row of rows) {
    row.id = text(row.id);
    if (!row.id) throw new Error(`${label} row is missing an id.`);
    if (ids.has(row.id)) throw new Error(`${label} has duplicate id "${row.id}".`);
    ids.add(row.id);
  }
}

function workbookToContent(workbook) {
  const sheet = workbook.getWorksheet("Products");
  const products = rowsFromSheet(sheet, productColumns, "Products");
  const events = rowsFromSheet(workbook.getWorksheet("Events"), eventColumns, "Events");
  validateIds(products, "Products");
  validateIds(events, "Events");
  for (const product of products) {
    product.name = text(product.name);
    product.image = text(product.image);
    product.category = text(product.category);
    product.description = text(product.description);
    product.price = Number(product.price);
    if (!product.name || !product.category || !Number.isFinite(product.price) || product.price < 0) {
      throw new Error(`Product ${product.id} needs a name, category, and non-negative numeric price.`);
    }
    product.details = text(product.details).split("|").map((detail) => detail.trim()).filter(Boolean);
  }
  for (const event of events) {
    for (const field of ["title", "date", "place", "description", "time"]) event[field] = text(event[field]);
    if (!event.title || !event.date) throw new Error(`Event ${event.id} needs a title and date.`);
  }
  const imagesByRow = new Map();
  for (const image of sheet.getImages()) {
    const range = image.range;
    const rowNumber = (range.tl.nativeRow ?? Math.floor(range.tl.row)) + 1;
    const columnNumber = (range.tl.nativeCol ?? Math.floor(range.tl.col)) + 1;
    if (columnNumber !== 4 || rowNumber < 2) continue;
    if (imagesByRow.has(rowNumber)) throw new Error(`Product row ${rowNumber} has more than one picture in its image cell.`);
    const data = workbook.getImage(image.imageId);
    const extension = String(data.extension || "").toLowerCase().replace("jpg", "jpeg");
    if (!["png", "jpeg", "gif"].includes(extension)) throw new Error(`Image in product row ${rowNumber} must be PNG, JPEG, or GIF.`);
    imagesByRow.set(rowNumber, { bytes: data.buffer, extension });
  }
  const imageAssets = [];
  const idColumn = sheet.getRow(1).values.slice(1).map((header) => text(header).toLowerCase()).indexOf("id") + 1;
  for (const [rowNumber, image] of imagesByRow) {
    const id = text(sheet.getRow(rowNumber).getCell(idColumn).value);
    const safeId = id.replace(/[^a-zA-Z0-9_-]/g, "-");
    const path = `/products/${safeId}.${image.extension}`;
    const product = products.find((item) => item.id === id);
    if (!product) throw new Error(`Picture in row ${rowNumber} does not match a product.`);
    product.image = path;
    imageAssets.push({ path: `public${path}`, content: Buffer.from(image.bytes).toString("base64") });
  }
  return { content: { products, events }, imageAssets };
}

async function writeCatalog(content, imageAssets) {
  const token = process.env.GITHUB_CONTENTS_TOKEN;
  const repository = process.env.GITHUB_REPOSITORY || "superjolt/neetara.store";
  const branch = process.env.GITHUB_BRANCH || "main";
  if (!token) throw new Error("GITHUB_CONTENTS_TOKEN is not configured.");
  const url = `https://api.github.com/repos/${repository}`;
  const headers = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
  const refResponse = await fetch(`${url}/git/ref/heads/${encodeURIComponent(branch)}`, { headers });
  if (!refResponse.ok) throw new Error(`Could not read GitHub branch (${refResponse.status}).`);
  const ref = await refResponse.json();
  const parentResponse = await fetch(`${url}/git/commits/${ref.object.sha}`, { headers });
  if (!parentResponse.ok) throw new Error(`Could not read current GitHub commit (${parentResponse.status}).`);
  const parent = await parentResponse.json();
  const imageEntries = [];
  for (const asset of imageAssets) {
    const blobResponse = await fetch(`${url}/git/blobs`, {
      method: "POST", headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ content: asset.content, encoding: "base64" }),
    });
    if (!blobResponse.ok) throw new Error(`GitHub could not upload a product image (${blobResponse.status}).`);
    const blob = await blobResponse.json();
    imageEntries.push({ path: asset.path, mode: "100644", type: "blob", sha: blob.sha });
  }
  const files = [
    { path: "public/content.json", mode: "100644", type: "blob", content: `${JSON.stringify(content, null, 2)}\n` },
    ...imageEntries,
  ];
  const treeResponse = await fetch(`${url}/git/trees`, {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ base_tree: parent.tree.sha, tree: files }),
  });
  if (!treeResponse.ok) throw new Error(`GitHub could not create the catalog files (${treeResponse.status}).`);
  const tree = await treeResponse.json();
  const commitResponse = await fetch(`${url}/git/commits`, {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Update catalog and product images from Excel", tree: tree.sha, parents: [parent.sha] }),
  });
  if (!commitResponse.ok) throw new Error(`GitHub could not create the catalog commit (${commitResponse.status}).`);
  const commit = await commitResponse.json();
  const updateResponse = await fetch(`${url}/git/refs/heads/${encodeURIComponent(branch)}`, {
    method: "PATCH", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ sha: commit.sha, force: false }),
  });
  if (!updateResponse.ok) throw new Error(`GitHub could not publish the catalog commit (${updateResponse.status}).`);
  return commit;
}

app.http("upload-catalog", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "catalog/upload",
  handler: async (request, context) => {
    const key = process.env.CATALOG_UPLOAD_KEY;
    if (!key || request.headers.get("x-catalog-upload-key") !== key) return { status: 401, jsonBody: { error: "Upload authorization failed." } };
    try {
      const form = await request.formData();
      const file = form.get("file");
      if (!file || typeof file.arrayBuffer !== "function" || !file.name.toLowerCase().endsWith(".xlsx")) {
        return { status: 400, jsonBody: { error: "Choose an .xlsx workbook in the file field." } };
      }
      if (file.size > 8 * 1024 * 1024) return { status: 413, jsonBody: { error: "Workbook must be smaller than 8 MB." } };
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(Buffer.from(await file.arrayBuffer()));
      const { content, imageAssets } = workbookToContent(workbook);
      const result = await writeCatalog(content, imageAssets);
      context.log(`Published catalog commit ${result.sha}`);
      return { status: 200, jsonBody: { message: "Catalog saved. The website updates after Azure deploys the new commit." } };
    } catch (error) {
      context.error("Catalog upload failed", error);
      return { status: 400, jsonBody: { error: error.message || "Workbook could not be processed." } };
    }
  },
});
