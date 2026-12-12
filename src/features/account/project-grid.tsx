import Link from "next/link";
import { fileUrl, type ProjectCard } from "@/client/api";

/** Each project is a small stack of its newest pictures. */
export function ProjectGrid({ projects }: { projects: ProjectCard[] }) {
  return (
    <ul className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {projects.map((p) => (
        <li key={p.id}>
          <Link href={`/projects/${p.id}`} className="group block">
            <div className="light-table relative grid aspect-[4/3] grid-cols-3 grid-rows-2 gap-1.5 overflow-hidden rounded-[20px] p-2 transition-shadow group-hover:shadow-lift">
              {[0, 1, 2].map((i) => {
                const cover = p.covers[i];
                const place = i === 0 ? "col-span-2 row-span-2" : "";
                // eslint-disable-next-line @next/next/no-img-element
                return cover ? <img key={i} src={fileUrl(cover.id, i === 0 ? 640 : 320)} alt="" loading="lazy" className={`size-full min-h-0 rounded-xl object-cover ${place}`} /> : <span key={i} className={`rounded-xl border border-dashed border-[#cdd5e1] bg-white/60 ${place}`} />;
              })}
            </div>
            <p className="display mt-3 truncate font-medium">{p.name}</p>
            <p className="nums text-sm text-muted">{p.count === 0 ? "Empty" : `${p.count} ${p.count === 1 ? "file" : "files"}`}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
