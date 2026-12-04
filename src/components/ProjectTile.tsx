import Image from "next/image";
import Link from "next/link";
import { SYSTEMS, type SystemKey } from "@/lib/site";
import type { Project } from "@/lib/content";

const SYS_LABEL: Record<SystemKey, string> = { fire: "სახანძრო", elec: "ელექტრო", plumb: "წყალი და კანალიზაცია", mech: "ვენტილაცია და გათბობა" };

export function systemsLine(systems: SystemKey[]) {
  return systems.map((s) => SYS_LABEL[s]).join(" · ");
}

export default function ProjectTile({ p, sizes, priority }: { p: Project; sizes: string; priority?: boolean }) {
  return (
    <Link href={`/projects/${p.slug}`} className="prj-tile">
      {p.cover && <Image src={p.cover} alt={`${p.title}, ${p.city}`} fill sizes={sizes} className="photo" priority={priority} />}
      <div className="meta">
        <div className="city">{p.city}</div>
        <div className="name">{p.title}</div>
        <div className="sys">{systemsLine(p.systems)}</div>
      </div>
      <div className="sysbar" aria-hidden>
        {p.systems.map((s) => (
          <span key={s} style={{ background: SYSTEMS[s].color }} />
        ))}
      </div>
    </Link>
  );
}
