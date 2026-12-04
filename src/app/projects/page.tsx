import type { Metadata } from "next";
import { getProjects } from "@/lib/content";
import { Crumbs, CtaBlock } from "@/components/PageBits";
import ProjectsArchive from "./ProjectsArchive";

export const metadata: Metadata = {
  title: "პროექტები",
  description: "ARES Holding-ის პროექტები: საცხოვრებელი, კომერციული და საგანმანათლებლო ობიექტები საქართველოს სხვადასხვა ქალაქში.",
  alternates: { canonical: "/projects" },
};

export default function ProjectsPage() {
  const projects = getProjects();
  return (
    <>
      <section className="page-hero">
        <div className="wrap">
          <Crumbs items={[{ href: "/projects", label: "პროექტები" }]} />
          <h1 className="h1">პროექტები</h1>
          <p>საცხოვრებელი, კომერციული და საგანმანათლებლო ობიექტები საქართველოს სხვადასხვა ქალაქში.</p>
        </div>
      </section>
      <section className="bg-black" style={{ paddingBottom: "var(--sec)" }}>
        <div className="wrap">
          <ProjectsArchive projects={projects} />
        </div>
      </section>
      <CtaBlock />
    </>
  );
}
