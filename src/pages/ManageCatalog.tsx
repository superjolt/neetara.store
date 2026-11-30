import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import Navigation from "@/components/Navigation";
import { Button } from "@/components/ui/button";

const ManageCatalog = () => {
  const [key, setKey] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("");
    if (!file || !key) {
      setError(true);
      setMessage("Choose the workbook and enter the upload key.");
      return;
    }
    setBusy(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/catalog/upload", {
        method: "POST",
        headers: { "x-catalog-upload-key": key },
        body,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Upload failed.");
      setError(false);
      setMessage(result.message);
    } catch (reason) {
      setError(true);
      setMessage(reason instanceof Error ? reason.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  };

  return <div className="min-h-screen bg-background"><Navigation /><main className="container mx-auto max-w-2xl px-4 pt-28 pb-16">
    <h1 className="text-3xl font-bold mb-3">Update products and events</h1>
    <p className="text-muted-foreground mb-8">Edit the workbook, then upload it here. A successful upload updates the site data and starts an automatic deployment.</p>
    <a href="/Neetara-Catalog.xlsx" download className="text-primary underline underline-offset-4">Download the current Excel workbook</a>
    <form onSubmit={submit} className="mt-8 space-y-5 rounded-2xl bg-card p-6">
      <label className="block text-sm font-medium">Excel workbook (.xlsx)
        <input className="mt-2 block w-full rounded-md border border-input bg-background p-2" type="file" accept=".xlsx" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </label>
      <label className="block text-sm font-medium">Private upload key
        <input className="mt-2 block w-full rounded-md border border-input bg-background p-2" type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} />
      </label>
      <Button type="submit" disabled={busy}>{busy ? "Uploading…" : "Validate and publish"}</Button>
      {message && <p role="status" className={error ? "text-destructive" : "text-primary"}>{message}</p>}
    </form>
    <p className="mt-6 text-sm text-muted-foreground">The workbook has two tabs: Products and Events. Keep the header names as they are. In Products, insert one picture into the image cell in that product's row (the image column is D); the picture will be added to the site automatically. Enter product details separated by |. Remove a row to remove that item from the site.</p>
    <Link to="/" className="inline-block mt-6 text-primary underline">Back to Neetara</Link>
  </main></div>;
};

export default ManageCatalog;
