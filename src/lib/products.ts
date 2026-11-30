import content from "../../public/content.json";

export interface Product {
  id: string;
  name: string;
  price: number;
  image: string;
  category: string;
  description: string;
  details: string[];
}

// Keep the shop and item pages in sync with the site's editable content file.
export const products: Product[] = content.products;

export function getProduct(id: string): Product | undefined {
  return products.find((product) => product.id === id);
}
