"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

type Product = {
  id: string;
  name: string;
  brand: string | null;
  category: string;
  description: string | null;
  specifications: Record<string, string | number | boolean> | null;
  price: number | null;
  currency: string;
  seller_name: string | null;
  product_url: string | null;
  image_url: string | null;
  product_condition: "New" | "Refurbished" | "Used";
  availability: "In Stock" | "Out of Stock" | "Contact Seller";
};

const CATEGORIES = [
  "All categories",
  "Prosthetic Feet",
  "Sockets",
  "Liners",
  "Knees and Joints",
  "Pylons and Adapters",
  "Upper-Limb Components",
  "Accessories",
];

const formatPrice = (price: number | null, currency: string) => {
  if (price === null || Number.isNaN(Number(price))) return "Price on request";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: currency || "INR",
    maximumFractionDigits: 0,
  }).format(Number(price));
};

export default function ProductCatalogue() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All categories");
  const [sort, setSort] = useState("newest");
  const [selected, setSelected] = useState<Product | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);

  useEffect(() => {
    let active = true;

    async function loadProducts() {
      setLoading(true);
      setError("");

      const { data, error: queryError } = await supabase
        .from("prosthetic_products")
        .select(
          "id,name,brand,category,description,specifications,price,currency,seller_name,product_url,image_url,product_condition,availability"
        )
        .eq("is_published", true)
        .order("created_at", { ascending: false });

      if (!active) return;

      if (queryError) {
        setError(queryError.message);
        setProducts([]);
      } else {
        setProducts((data ?? []) as Product[]);
      }
      setLoading(false);
    }

    loadProducts();
    return () => {
      active = false;
    };
  }, []);

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();

    const filtered = products.filter((product) => {
      const matchesCategory =
        category === "All categories" || product.category === category;
      const searchable = [
        product.name,
        product.brand ?? "",
        product.category,
        product.description ?? "",
        product.seller_name ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return matchesCategory && (!term || searchable.includes(term));
    });

    return [...filtered].sort((a, b) => {
      if (sort === "price-low") {
        return (a.price ?? Number.MAX_SAFE_INTEGER) - (b.price ?? Number.MAX_SAFE_INTEGER);
      }
      if (sort === "price-high") {
        return (b.price ?? -1) - (a.price ?? -1);
      }
      return 0;
    });
  }, [products, search, category, sort]);

  const compareProducts = products.filter((product) =>
    compareIds.includes(product.id)
  );

  function toggleCompare(productId: string) {
    setCompareIds((current) => {
      if (current.includes(productId)) {
        return current.filter((id) => id !== productId);
      }
      if (current.length >= 3) {
        return current;
      }
      return [...current, productId];
    });
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-teal-700">
            ProsthoScan AI
          </p>
          <h2 className="text-2xl font-bold text-slate-900">Product Catalogue</h2>
          <p className="mt-1 text-sm text-slate-600">
            Discover and compare prosthetic components from listed suppliers.
          </p>
        </div>
        <span className="w-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
          Curated catalogue
        </span>
      </div>

      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-[1fr_220px_180px]">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-slate-600">Search products</span>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name, brand or seller..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-slate-600">Category</span>
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-600"
          >
            {CATEGORIES.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-slate-600">Sort by</span>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-600"
          >
            <option value="newest">Recently added</option>
            <option value="price-low">Price: low to high</option>
            <option value="price-high">Price: high to low</option>
          </select>
        </label>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Could not load the catalogue: {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading products...
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <h3 className="font-semibold text-slate-800">No products listed yet</h3>
          <p className="mt-1 text-sm text-slate-500">
            {products.length === 0
              ? "Products added and published by the ProsthoScan AI admin will appear here."
              : "Try changing your search or category filter."}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredProducts.map((product) => (
            <article key={product.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex h-44 items-center justify-center bg-slate-50">
                {product.image_url ? (
                  // Product images are external catalogue URLs supplied by the admin.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={product.image_url}
                    alt={product.name}
                    className="h-full w-full object-contain p-3"
                    loading="lazy"
                  />
                ) : (
                  <div className="text-center text-slate-400">
                    <div className="text-4xl">◇</div>
                    <p className="mt-1 text-xs">Product image not available</p>
                  </div>
                )}
              </div>
              <div className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-teal-700">{product.category}</p>
                    <h3 className="mt-1 font-semibold text-slate-900">{product.name}</h3>
                    <p className="text-sm text-slate-500">{product.brand || "Brand not specified"}</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] text-slate-600">
                    {product.product_condition}
                  </span>
                </div>
                <p className="line-clamp-2 min-h-10 text-sm text-slate-600">
                  {product.description || "No description provided."}
                </p>
                <div className="flex items-end justify-between gap-2">
                  <div>
                    <p className="text-xs text-slate-500">Listed price</p>
                    <p className="font-bold text-slate-900">{formatPrice(product.price, product.currency)}</p>
                  </div>
                  <span className="text-right text-xs text-slate-500">{product.availability}</span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSelected(product)}
                    className="flex-1 rounded-xl bg-teal-700 px-3 py-2 text-sm font-semibold text-white hover:bg-teal-800"
                  >
                    View details
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleCompare(product.id)}
                    aria-pressed={compareIds.includes(product.id)}
                    className={`rounded-xl border px-3 py-2 text-sm font-semibold ${
                      compareIds.includes(product.id)
                        ? "border-teal-700 bg-teal-50 text-teal-800"
                        : "border-slate-300 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {compareIds.includes(product.id) ? "Selected" : "Compare"}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {compareIds.length > 0 && (
        <div className="rounded-2xl border border-teal-200 bg-teal-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-semibold text-teal-950">Product comparison</h3>
              <p className="text-xs text-teal-800">Select up to 3 products. Compare listed information only.</p>
            </div>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs font-semibold text-teal-800 underline"
            >
              Clear selection
            </button>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-sm">
              <thead>
                <tr>
                  <th className="border-b border-teal-200 p-2 text-teal-900">Specification</th>
                  {compareProducts.map((product) => (
                    <th key={product.id} className="border-b border-teal-200 p-2 text-teal-900">{product.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  ["Brand", (p: Product) => p.brand || "—"],
                  ["Category", (p: Product) => p.category],
                  ["Price", (p: Product) => formatPrice(p.price, p.currency)],
                  ["Condition", (p: Product) => p.product_condition],
                  ["Availability", (p: Product) => p.availability],
                  ["Seller", (p: Product) => p.seller_name || "—"],
                ].map(([label, getValue]) => (
                  <tr key={label as string}>
                    <th className="border-b border-teal-100 p-2 font-medium text-teal-900">{label as string}</th>
                    {compareProducts.map((product) => (
                      <td key={product.id} className="border-b border-teal-100 p-2 text-slate-700">
                        {(getValue as (p: Product) => string)(product)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-teal-900">
            Comparison is informational only. A qualified prosthetist must assess clinical suitability.
          </p>
        </div>
      )}

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-detail-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelected(null);
          }}
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">{selected.category}</p>
                <h3 id="product-detail-title" className="mt-1 text-xl font-bold text-slate-900">{selected.name}</h3>
                <p className="text-sm text-slate-500">{selected.brand || "Brand not specified"}</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="rounded-lg px-3 py-1 text-sm text-slate-600 hover:bg-slate-100">
                Close
              </button>
            </div>
            {selected.image_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={selected.image_url} alt={selected.name} className="mt-4 max-h-56 w-full rounded-xl bg-slate-50 object-contain p-3" />
            )}
            <p className="mt-4 whitespace-pre-wrap text-sm text-slate-700">{selected.description || "No description provided."}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Listed price</p>
                <p className="font-bold text-slate-900">{formatPrice(selected.price, selected.currency)}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Availability / condition</p>
                <p className="font-semibold text-slate-900">{selected.availability} · {selected.product_condition}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Seller</p>
                <p className="font-semibold text-slate-900">{selected.seller_name || "Not specified"}</p>
              </div>
            </div>
            {selected.specifications && Object.keys(selected.specifications).length > 0 && (
              <div className="mt-4">
                <h4 className="font-semibold text-slate-900">Specifications supplied by listing</h4>
                <dl className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {Object.entries(selected.specifications).map(([key, value]) => (
                    <div key={key} className="flex justify-between gap-4 p-3 text-sm">
                      <dt className="font-medium text-slate-600">{key}</dt>
                      <dd className="text-right text-slate-900">{String(value)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            {selected.product_url && (
              <a
                href={selected.product_url}
                target="_blank"
                rel="noreferrer"
                className="mt-5 inline-flex rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
              >
                Visit seller listing
              </a>
            )}
            <p className="mt-4 text-xs text-slate-500">
              Listing details and prices may change. This catalogue does not determine prosthetic suitability or replace assessment by a qualified prosthetist.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
