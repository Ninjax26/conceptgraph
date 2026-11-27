import { useLayoutEffect, useRef, type ReactNode } from "react";
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";
import {
  IconBrightnessDown, IconBrightnessUp, IconCaretDownFilled, IconCaretLeftFilled, IconCaretRightFilled, IconCaretUpFilled,
  IconChevronUp, IconCommand, IconMicrophone, IconMoon, IconPlayerSkipForward, IconPlayerTrackNext, IconPlayerTrackPrev,
  IconSearch, IconTable, IconVolume, IconVolume2, IconVolume3, IconWorld,
} from "@tabler/icons-react";

import { useMediaQuery } from "@/lib/hooks";
import { cn } from "@/lib/utils";

/**
 * Scroll-driven laptop reveal, restored from c6430ca and adapted to the
 * design system. The lid starts at ~17° and, as the reader scrolls, the screen
 * descends, rotates toward the viewer and grows; the last part of the runway
 * holds the full 16:9 preview before the section releases. Everything animates
 * transforms and opacity only; the runway is measured by framer-motion, and the
 * keyboard scale uses a ResizeObserver rather than per-scroll layout reads.
 * Reduced motion or a cramped viewport renders a front-facing static frame in
 * normal document flow.
 */
export function MacbookReveal({ src, alt, children }: { src: string; alt: string; children?: ReactNode }): JSX.Element {
  const reduced = useReducedMotion();
  // Short or narrow viewports can't hold the opened 16:9 frame with its heading.
  const roomy = useMediaQuery("(min-width: 768px) and (min-height: 620px)");
  if (reduced || !roomy) return <StaticLaptop src={src} alt={alt}>{children}</StaticLaptop>;
  return <AnimatedLaptop src={src} alt={alt}>{children}</AnimatedLaptop>;
}

function AnimatedLaptop({ src, alt, children }: { src: string; alt: string; children?: ReactNode }): JSX.Element {
  const runway = useRef<HTMLElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const deckScale = useMotionValue(1);
  const { scrollYProgress } = useScroll({ target: runway, offset: ["start 56px", "end end"] });
  // A light spring smooths fast and reverse scrolling without lagging behind.
  const progress = useSpring(scrollYProgress, { stiffness: 220, damping: 34, mass: 0.35 });

  useLayoutEffect(() => {
    const node = screen.current;
    if (!node) return undefined;
    const update = () => deckScale.set(node.offsetWidth / 512);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [deckScale]);

  // 0 → 0.72: open and grow. 0.72 → 1: hold the full frame, then release.
  const lid = useTransform(progress, [0, 0.62], [17, 0]);
  const scale = useTransform(progress, [0, 0.72], [0.7, 1]);
  const lift = useTransform(progress, [0, 0.72], ["-5%", "0%"]);
  const deckOpacity = useTransform(progress, [0.18, 0.62], [1, 0]);
  const deckAngle = useTransform(progress, [0, 0.62], [66, 88]);
  const glow = useTransform(progress, [0.2, 0.72], [0.25, 0.9]);
  const headingOpacity = useTransform(progress, [0, 0.12], [1, 0.85]);

  return (
    <section ref={runway} className="mac-runway" aria-label="The reviewer workspace">
      <div className="mac-stage">
        <motion.div style={{ opacity: headingOpacity }} className="relative z-10 px-5 text-center">{children}</motion.div>
        <motion.div ref={screen} className="mac-device" style={{ scale, y: lift }}>
          <motion.div aria-hidden="true" className="mac-glow" style={{ opacity: glow }} />
          <motion.div className="mac-display" style={{ rotateX: lid }}>
            <img src={src} width={1920} height={1080} alt={alt} loading="lazy" decoding="async" />
          </motion.div>
          <motion.div className="mac-deck" aria-hidden="true" style={{ opacity: deckOpacity, rotateX: deckAngle }}>
            <motion.div className="mac-keyboard" style={{ scale: deckScale }}>
              <div className="relative h-10 w-full"><div className="absolute inset-x-0 mx-auto h-4 w-[80%] bg-[#050505]" /></div>
              <div className="relative flex">
                <div className="mx-auto h-full w-[10%] overflow-hidden"><SpeakerGrid /></div>
                <div className="mx-auto h-full w-[80%]"><Keypad /></div>
                <div className="mx-auto h-full w-[10%] overflow-hidden"><SpeakerGrid /></div>
              </div>
              <div className="mx-auto my-1 h-32 w-[40%] rounded-xl" style={{ boxShadow: "0px 0px 1px 1px #00000020 inset" }} />
              <div className="absolute inset-x-0 bottom-0 mx-auto h-2 w-20 rounded-t-3xl bg-[#272729]" />
            </motion.div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}

function StaticLaptop({ src, alt, children }: { src: string; alt: string; children?: ReactNode }): JSX.Element {
  return (
    <section className="mac-static" aria-label="The reviewer workspace">
      <div className="px-5 text-center">{children}</div>
      <div className="relative mx-auto mt-8 w-[min(92%,64rem)]">
        <div aria-hidden="true" className="mac-glow opacity-80" />
        <div className="mac-display">
          <img src={src} width={1920} height={1080} alt={alt} loading="lazy" decoding="async" />
        </div>
        <div aria-hidden="true" className="mx-auto h-3 w-[104%] -translate-x-[2%] rounded-b-xl bg-[#2a2b30] shadow-[0_10px_24px_-12px_rgb(0_0_0/0.6)]" />
      </div>
    </section>
  );
}

function SpeakerGrid(): JSX.Element {
  return <div className="mt-2 flex h-40 gap-[2px] px-[0.5px]" style={{ backgroundImage: "radial-gradient(circle, #08080A 0.5px, transparent 0.5px)", backgroundSize: "3px 3px" }} />;
}

const ROWS = [
  ["~", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "delete"],
  ["tab", "Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P", "\\", ""],
  ["caps", "A", "S", "D", "F", "G", "H", "J", "K", "L", ";", "return"],
  ["shift", "Z", "X", "C", "V", "B", "N", "M", ",", ".", "/", "shift"],
];
const FN = [IconBrightnessDown, IconBrightnessUp, IconTable, IconSearch, IconMicrophone, IconMoon, IconPlayerTrackPrev, IconPlayerSkipForward, IconPlayerTrackNext, IconVolume3, IconVolume2, IconVolume];

function Keypad(): JSX.Element {
  const width = (label: string) => (label === "delete" || label === "tab" || !label ? "w-10" : label === "caps" || label === "return" ? "w-[2.85rem]" : label === "shift" ? "w-[3.65rem]" : "");
  return (
    <div className="mx-1 h-full rounded-md bg-[#050505] p-1 [transform:translateZ(0)]">
      <div className="mb-[2px] flex w-full shrink-0 gap-[2px]">
        <Key className="w-10 items-end justify-start pb-[2px] pl-[4px]">esc</Key>
        {FN.map((Icon, index) => <Key key={index}><Icon className="h-[6px] w-[6px]" /><span>F{index + 1}</span></Key>)}
      </div>
      {ROWS.map((row, rowIndex) => (
        <div className="mb-[2px] flex w-full shrink-0 gap-[2px]" key={rowIndex}>
          {row.map((label, index) => <Key className={width(label)} key={`${label}-${index}`}>{label}</Key>)}
        </div>
      ))}
      <div className="mb-[2px] flex w-full shrink-0 gap-[2px]">
        <Key inner="h-full justify-between py-[4px]"><span className="self-end pr-1">fn</span><IconWorld className="ml-1 h-[6px] w-[6px] self-start" /></Key>
        <Key inner="h-full justify-between py-[4px]"><IconChevronUp className="mr-1 h-[6px] w-[6px] self-end" /><span className="self-start pl-1">control</span></Key>
        <Key inner="h-full justify-between py-[4px]"><span className="self-start pl-1">option</span></Key>
        <Key className="w-8" inner="h-full justify-between py-[4px]"><IconCommand className="mr-1 h-[6px] w-[6px] self-end" /><span className="self-start pl-1">command</span></Key>
        <Key className="w-[8.2rem]" />
        <Key className="w-8" inner="h-full justify-between py-[4px]"><IconCommand className="ml-1 h-[6px] w-[6px] self-start" /><span className="self-start pl-1">command</span></Key>
        <Key inner="h-full justify-between py-[4px]"><span className="self-start pl-1">option</span></Key>
        <div className="mt-[2px] flex h-6 w-[4.9rem] flex-col items-center justify-end rounded-[4px] p-[0.5px]">
          <Key className="h-3 w-6"><IconCaretUpFilled className="h-[6px] w-[6px]" /></Key>
          <div className="flex">
            <Key className="h-3 w-6"><IconCaretLeftFilled className="h-[6px] w-[6px]" /></Key>
            <Key className="h-3 w-6"><IconCaretDownFilled className="h-[6px] w-[6px]" /></Key>
            <Key className="h-3 w-6"><IconCaretRightFilled className="h-[6px] w-[6px]" /></Key>
          </div>
        </div>
      </div>
    </div>
  );
}

function Key({ className, inner, children }: { className?: string; inner?: string; children?: ReactNode }): JSX.Element {
  return (
    <div className="rounded-[4px] bg-white/20 p-[0.5px] shadow-xl shadow-white [transform:translateZ(0)]">
      <div className={cn("flex h-6 w-6 items-center justify-center rounded-[3.5px] bg-[#0A090D]", className)}
        style={{ boxShadow: "0px -0.5px 2px 0 #0D0D0F inset, -0.5px 0px 2px 0 #0D0D0F inset" }}>
        <div className={cn("flex w-full flex-col items-center justify-center text-[5px] text-white", inner)}>{children}</div>
      </div>
    </div>
  );
}
