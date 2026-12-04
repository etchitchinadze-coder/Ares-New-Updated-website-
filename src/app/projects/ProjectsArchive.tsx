"use client";

import { useState } from "react";
import type { Project } from "@/lib/content";
import ProjectTile from "@/components/ProjectTile";
import { matches } from "@/components/home/ProjectsBento";

const FILTERS = [
  { key: "all", label: "ყველა" },
  { key: "residential", label: "საცხოვრებელი" },
  { key: "commercial", label: "კომერციული" },
  { key: "education", label: "საგანმანათლებლო" },
  { key: "fire", label: "სახანძრო" },
  { key: "elec", label: "ელექტრო" },
  { key: "plumb", label: "წყალი და კანალიზაცია" },
  { key: "mech", label: "ვენტილაცია და გათბობა" },
];

export default function ProjectsArchive({ projects }: { projects: Project[] }) {
  const [f, setF] = useState("all");
  const shown = projects.filter((p) => matches(p, f));
  return (
    <>
      <div className="chips" role="group" aria-label="პროექტების ფილტრი">
        {FILTERS.filter((x) => x.key === "all" || projects.some((p) => matches(p, x.key))).map((x) => (
          <button key={x.key} className="chip" aria-pressed={f === x.key} onClick={() => setF(x.key)}>
            {x.label}
          </button>
        ))}
      </div>
      <div className="prj-grid" aria-live="polite">
        {shown.map((p) => (
          <div key={`${f}-${p.slug}`} style={{ animation: "tileIn .6s var(--ease) both" }}>
            <ProjectTile p={p} sizes="(max-width: 820px) 100vw, (max-width: 1023px) 50vw, 33vw" />
          </div>
        ))}
      </div>
      <p className="muted" style={{ marginTop: 28, fontSize: 15 }}>
        ნაჩვენებია {shown.length} პროექტი
      </p>
    </>
  );
}
