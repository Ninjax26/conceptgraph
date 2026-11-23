import { ArrowUpRight, BookOpen, FileStack, Layers3, Waypoints, Wrench } from "lucide-react";
import { Hero } from "@/components/ui/animated-hero";
import { MacbookScroll } from "@/components/ui/macbook-scroll";

const samples = [
  { title: "Computing Foundations", detail: "Trace the steps from HTTP to HTTPS and explore how safe retries work.", icon: BookOpen, href: "/sample" },
  { title: "Equipment Documentation", detail: "Compare a fictional pump specification with a scanned inspection record.", icon: Wrench, href: "/sample?course=technical" },
];

export default function Home() {
  return <main className="atlas-page">
    <Hero />
    <section className="atlas-library" aria-labelledby="library-heading">
      <div className="atlas-wrap">
        <h2 id="library-heading">Explore a sample collection</h2>
        <p>Choose a collection to try saved questions, inspect citations, and explore its graph. No sign-in needed.</p>
        <div className="collection-grid">{samples.map(({ title, detail, href, icon: Icon }) => <a key={title} href={href} className="collection-link">
          <span className="collection-icon"><Icon size={24} strokeWidth={1.6} /></span>
          <span><strong>{title}</strong><small>{detail}</small></span><ArrowUpRight className="collection-arrow" size={20} />
        </a>)}</div>
      </div>
    </section>
    <section id="architecture" className="atlas-wrap atlas-workflow" aria-labelledby="workflow-heading">
      <h2 id="workflow-heading">From PDF to cited answer</h2>
      <div>{[
        { icon: FileStack, title: "Read the document", detail: "Extract text and headings by page. Use OCR when a scan has little readable text." },
        { icon: Waypoints, title: "Connect concepts", detail: "Link ideas through supported relationships and keep the source page for each connection." },
        { icon: Layers3, title: "Follow the evidence", detail: "Compare vector search with graph-assisted retrieval and inspect the passages behind an answer." },
      ].map(({ icon: Icon, title, detail }) => <article key={title}><Icon size={22} /><h3>{title}</h3><p>{detail}</p></article>)}</div>
      <details><summary>What did graph retrieval improve in testing?</summary><p>On a 22-question, three-PDF evaluation, graph expansion found all required sources in the raw top five for 17 of 17 supported questions. Vector search did so for 16. Both had the same score after evidence filtering, and graph expansion added latency.</p>
        <a href="https://github.com/Ninjax26/conceptgraph-portfolio/blob/main/evaluation/ablation-provider-current.md" target="_blank" rel="noreferrer">Read the evaluation <ArrowUpRight size={14} /></a></details>
    </section>
    <MacbookScroll title="Inside the reviewer workspace" src="/dashboard-network-preview.webp" />
  </main>;
}
