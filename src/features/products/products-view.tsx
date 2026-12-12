"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Package, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, fileUrl, problem, type Product } from "@/client/api";
import { useProducts } from "@/client/hooks";
import { Dialog, Empty, Field, Problem, Spinner } from "@/components/ui";
import { PageHead } from "@/features/shell/shell";

function NewProduct({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const client = useQueryClient();
  const [name, setName] = useState("");
  const make = useMutation({ mutationFn: () => api<Product>("/products", { json: { name } }), onSuccess: (p) => { void client.invalidateQueries({ queryKey: ["products"] }); router.push(`/products/${p.id}`); } });
  return (
    <Dialog open onClose={onClose} title="New product">
      <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); make.mutate(); }}>
        <Field label="What is it called?">{(ids) => <input {...ids} className="input" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="Terra coffee mug" />}</Field>
        {make.isError && <Problem>{problem(make.error)}</Problem>}
        <button type="submit" disabled={!name.trim() || make.isPending} className="btn btn-primary">{make.isPending && <Spinner label="Saving" />}Continue</button>
      </form>
    </Dialog>
  );
}

export function ProductsView() {
  const { data, isPending, isError, error, refetch } = useProducts();
  const [adding, setAdding] = useState(false);
  const add = <button type="button" onClick={() => setAdding(true)} className="btn btn-primary"><Plus size={18} />New product</button>;
  return (
    <>
      <PageHead title="Products" action={data && data.length > 0 ? add : undefined}>One photo of what you sell becomes a whole set.</PageHead>
      {isError ? <Problem onRetry={() => void refetch()}>{problem(error)}</Problem>
        : isPending ? <div className="grid grid-cols-2 gap-5 lg:grid-cols-4" aria-busy="true" aria-label="Loading">{[0, 1, 2, 3].map((i) => <div key={i} className="developing aspect-square rounded-[22px]" />)}</div>
        : data.length === 0 ? <Empty title="Nothing to sell yet" action={add}>Add a product and a photo of it. We keep it true to life in every picture.</Empty>
        : <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">{data.map((p) => (
            <li key={p.id}><Link href={`/products/${p.id}`} className="group block">
              <span className="light-table block aspect-square overflow-hidden rounded-[22px] transition-shadow duration-300 group-hover:shadow-lift">{p.references[0]
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={fileUrl(p.references[0], 640)} alt="" loading="lazy" className="size-full object-cover transition-transform duration-500 ease-settle group-hover:scale-[1.03]" /> : <span className="grid size-full place-items-center text-[#98a2b3]"><Package size={52} strokeWidth={1.2} /></span>}</span>
              <span className="display mt-3 block text-lg font-medium">{p.name}</span><span className="block truncate text-sm text-muted">{p.facts || "No facts yet"}</span>
            </Link></li>
          ))}</ul>}
      {adding && <NewProduct onClose={() => setAdding(false)} />}
    </>
  );
}
