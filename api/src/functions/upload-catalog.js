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
  const products = rowsFromSheet(workbook.getWorksheet("Products"), productColumns, "Products");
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
  return { products, events };
}

async function writeCatalog(content) {
  const token = process.env.GITHUB_CONTENTS_TOKEN;
  const repository = process.env.GITHUB_REPOSITORY || "superjolt/neetara.store";
  const branch = process.env.GITHUB_BRANCH || "main";
  if (!token) throw new Error("GITHUB_CONTENTS_TOKEN is not configured.");
  const url = `https://api.github.com/repos/${repository}/contents/public/content.json`;
  const headers = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
  const currentResponse = await fetch(`${url}?ref=${encodeURIComponent(branch)}`, { headers });
  if (!currentResponse.ok) throw new Error(`Could not read current catalog from GitHub (${currentResponse.status}).`);
  const current = await currentResponse.json();
  const response = await fetch(url, {
    method: "PUT",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Update boutique catalog from Excel workbook", content: Buffer.from(`${JSON.stringify(content, null, 2)}\n`).toString("base64"), sha: current.sha, branch }),
  });
  if (!response.ok) throw new Error(`GitHub rejected the catalog update (${response.status}).`);
  return response.json();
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
      const content = workbookToContent(workbook);
      const result = await writeCatalog(content);
      context.log(`Published catalog commit ${result.commit.sha}`);
      return { status: 200, jsonBody: { message: "Catalog saved. The website updates after Azure deploys the new commit." } };
    } catch (error) {
      context.error("Catalog upload failed", error);
      return { status: 400, jsonBody: { error: error.message || "Workbook could not be processed." } };
    }
  },
});
