import HeroSequence from "@/components/HeroSequence";
import { Intro, Services, Process, Projects, Why, Blog, Cta } from "@/components/home/Sections";
import { getPosts, getProjects } from "@/lib/content";

export default function Home() {
  const projects = getProjects();
  const posts = getPosts();
  return (
    <>
      <h1 className="sr-only">ჩვენ ვქმნით საიმედო საინჟინრო სისტემებს</h1>
      <HeroSequence />
      <Intro />
      <Services />
      <Process />
      <Projects projects={projects} />
      <Why />
      <Blog posts={posts} />
      <Cta />
    </>
  );
}
