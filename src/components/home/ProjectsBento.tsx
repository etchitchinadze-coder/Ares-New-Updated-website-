"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Project } from "@/lib/content";
import ProjectTile from "@/components/ProjectTile";

const FILTERS = [
  { key: "all", label: "ყველა" },
  { key: "residential", label: "საცხოვრებელი" },
  { key: "commercial", label: "კომერციული" },
  { key: "education", label: "საგანმანათლებლო" },
  { key: "fire", label: "სახანძრო" },
  { key: "elec", label: "ელექტრო" },
];

export function matches(p: Project, f: string) {
  if (f === "all") return true;
  if (f === "fire" || f === "elec" || f === "mech" || f === "plumb") return p.systems.includes(f);
  return p.types.includes(f);
}

const SIZES = [
  "(max-width: 820px) 100vw, (max-width: 1023px) 100vw, 66vw",
  "(max-width: 820px) 100vw, (max-width: 1023px) 50vw, 33vw",
];

export default function ProjectsBento({ projects, limit = 5, showFooter = true }: { projects: Project[]; limit?: number; showFooter?: boolean }) {
  const [f, setF] = useState("all");
  const shown = useMemo(() => projects.filter((p) => matches(p, f)).slice(0, limit), [projects, f, limit]);
  return (
    <>
      <div className="chips" role="group" aria-label="პროექტების ფილტრი">
        {FILTERS.map((x) => (
          <button key={x.key} className="chip" aria-pressed={f === x.key} onClick={() => setF(x.key)}>
            {x.label}
          </button>
        ))}
      </div>
      <div className="bento" aria-live="polite">
        {shown.map((p, i) => (
          <div key={`${f}-${p.slug}`} className={`tile t${i}`}>
            <ProjectTile p={p} sizes={SIZES[i === 0 ? 0 : 1]} />
          </div>
        ))}
      </div>
      {showFooter && (
        <div className="prj-foot">
          <span className="muted">ნაჩვენებია {shown.length} პროექტი</span>
          <Link className="btn btn-outline" href="/projects">
            ყველა პროექტი →
          </Link>
        </div>
      )}
    </>
  );
}
