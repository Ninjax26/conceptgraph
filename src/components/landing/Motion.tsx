import type { ReactNode } from "react";
import { motion, useReducedMotion, type Variants } from "framer-motion";

/** Shared, restrained entrance motion for the landing page. Transform/opacity only. */
export const ease = [0.22, 1, 0.36, 1] as const;

export const rise: Variants = {
  hidden: { opacity: 0, y: 18 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.6, ease } },
};

export const stagger = (gap = 0.08, delay = 0): Variants => ({
  hidden: {},
  shown: { transition: { staggerChildren: gap, delayChildren: delay } },
});

/** Fades and lifts its children into place the first time they scroll into view. */
export function Reveal({ children, className, gap = 0.08, delay = 0, as = "div" }: {
  children: ReactNode; className?: string; gap?: number; delay?: number; as?: "div" | "ul" | "ol";
}): JSX.Element {
  const Component = motion[as];
  const reduced = useReducedMotion();
  return (
    <Component className={className} variants={stagger(gap, delay)} initial={reduced ? false : "hidden"}
      animate={reduced ? "shown" : undefined} whileInView={reduced ? undefined : "shown"}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}>
      {children}
    </Component>
  );
}

/** A headline line that slides up from behind a mask. */
export function MaskLine({ children, className }: { children: ReactNode; className?: string }): JSX.Element {
  return (
    <span className={`block overflow-hidden pb-[0.08em] ${className ?? ""}`}>
      <motion.span className="block" variants={{ hidden: { y: "105%" }, shown: { y: "0%", transition: { duration: 0.8, ease } } }}>
        {children}
      </motion.span>
    </span>
  );
}
