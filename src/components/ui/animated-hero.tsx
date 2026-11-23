import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowRight, ArrowUpRight, BookOpen, FileText, GitBranch } from "lucide-react";

const words = ["intelligent", "contextual", "syllabus-bounded", "graph-driven", "fast"];

// Opening sentences from the three cited pages in the public Computing Foundations fixture.
const path = [
  { concept: "HTTP", page: 1, excerpt: "HTTP defines requests and responses between a client and a server." },
  { concept: "TLS", page: 2, excerpt: "TLS protects data in transit using encryption and integrity checks." },
  { concept: "HTTPS", page: 3, excerpt: "HTTPS carries HTTP messages over TLS." },
];

export function Hero() {
  const [word, setWord] = useState(0);
  const [selected, setSelected] = useState(1);
  const reducedMotion = useReducedMotion();
  const source = path[selected];
  useEffect(() => {
    if (reducedMotion) return;
    const timer = window.setInterval(() => setWord((index) => (index + 1) % words.length), 2400);
    return () => window.clearInterval(timer);
  }, [reducedMotion]);

  return <section className="atlas-hero">
    <div className="atlas-intro">
      <p className="atlas-kicker"><GitBranch size={15} aria-hidden="true" /> PDF question answering</p>
      <h1 className="atlas-title"><span>Academic RAG</span><br />that is
        <span className="atlas-word" aria-hidden="true">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={word} initial={reducedMotion ? false : { y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.22 }}>{words[word]}.</motion.span>
          </AnimatePresence>
        </span><span className="sr-only"> contextual.</span>
      </h1>
      <p className="atlas-lede">Ask a question across your PDFs. Follow the connections between ideas, then open the page behind each answer.</p>
      <div className="atlas-actions">
        <a className="atlas-primary" href="/sample">Try the public demo <ArrowRight size={17} /></a>
        <a className="atlas-secondary" href="#architecture">How it works <ArrowDown size={15} /></a>
      </div>
    </div>
    <div className="atlas-instrument" role="group" aria-label="Interactive computing sample">
      <div className="instrument-bar"><span><GitBranch size={15} /> Concept explorer</span><span>Computing Foundations</span></div>
      <div className="instrument-map">
        <p>What should I learn before HTTPS?</p>
        <div className="orbit-path" role="group" aria-label="Select a concept to read its source">
          {path.map(({ concept }, index) => <div key={concept} className="orbit-stop">
            <button type="button" className="orbit-node" aria-pressed={selected === index} onClick={() => setSelected(index)}>{concept}</button>
            {index < path.length - 1 && <span className="orbit-line" aria-hidden="true"><ArrowRight size={13} /></span>}
          </div>)}
        </div>
        <span className="instrument-hint">Select a concept to inspect its source</span>
      </div>
      <div className="instrument-source" aria-live="polite">
        <div><BookOpen size={15} /> Source excerpt <span>p. {source.page}</span></div>
        <blockquote>“{source.excerpt}”</blockquote>
        <a href={`/sample/web-foundations.pdf#page=${source.page}`} target="_blank" rel="noreferrer" aria-label={`Open web-foundations.pdf, page ${source.page}, in a new tab`}><FileText size={13} /> web-foundations.pdf <ArrowUpRight size={14} /></a>
      </div>
    </div>
  </section>;
}
