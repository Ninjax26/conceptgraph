import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  motion, useInView, useMotionTemplate, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform,
} from "framer-motion";
import {
  IconBrightnessDown, IconBrightnessUp, IconCaretDownFilled, IconCaretLeftFilled, IconCaretRightFilled, IconCaretUpFilled,
  IconChevronUp, IconCommand, IconMicrophone, IconMoon, IconPlayerPauseFilled, IconPlayerPlayFilled, IconPlayerSkipForward,
  IconPlayerTrackNext, IconPlayerTrackPrev, IconSearch, IconTable, IconVolume, IconVolume2, IconVolume3, IconWorld,
} from "@tabler/icons-react";

import { useMediaQuery } from "@/lib/hooks";
import { cn } from "@/lib/utils";

export type ScreenMedia = { webm: string; mp4: string; poster: string; label: string };

/**
 * Scroll-driven laptop reveal (restored from c6430ca). The lid starts at ~17°;
 * as the reader scrolls the screen descends, rotates toward the viewer, powers
 * on and grows while the keyboard deck folds away, then the full 16:9 frame
 * holds before the section releases. The screen plays a muted recording of the
 * real sample explorer only while it faces the viewer and is on screen, and a
 * visible control pauses it (WCAG 2.2.2). Only transforms and opacity animate.
 * Reduced motion or a cramped viewport renders a front-facing static frame in
 * normal flow; with reduced motion the recording does not autoplay.
 */
export function MacbookReveal({ media, children }: { media: ScreenMedia; children?: ReactNode }): JSX.Element {
  const reduced = useReducedMotion();
  // Short or narrow viewports can't hold the opened 16:9 frame with its heading.
  const roomy = useMediaQuery("(min-width: 768px) and (min-height: 620px)");
  if (reduced || !roomy) return <StaticLaptop media={media} autoplay={!reduced}>{children}</StaticLaptop>;
  return <AnimatedLaptop media={media}>{children}</AnimatedLaptop>;
}

function AnimatedLaptop({ media, children }: { media: ScreenMedia; children?: ReactNode }): JSX.Element {
  const runway = useRef<HTMLElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const deckScale = useMotionValue(1);
  const { scrollYProgress } = useScroll({ target: runway, offset: ["start 56px", "end end"] });
  // A soft spring smooths wheel steps, fast flicks and reverse scrolling.
  const progress = useSpring(scrollYProgress, { stiffness: 170, damping: 30, mass: 0.45, restDelta: 0.0005 });
  const visible = useInView(screen, { amount: 0.4 });
  const [facing, setFacing] = useState(false);
  useMotionValueEvent(progress, "change", (value) => setFacing(value > 0.42));

  useLayoutEffect(() => {
    const node = screen.current;
    if (!node) return undefined;
    const update = () => deckScale.set(node.offsetWidth / 512);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [deckScale]);

  // 0 → 0.66: open, power on and grow. 0.66 → 1: hold the full frame, then release.
  const lid = useTransform(progress, [0, 0.58], [17, 0]);
  const scale = useTransform(progress, [0, 0.66], [0.72, 1]);
  const lift = useTransform(progress, [0, 0.66], ["-5%", "0%"]);
  const deckAngle = useTransform(progress, [0, 0.6], [66, 89]);
  const deckOpacity = useTransform(progress, [0.3, 0.6], [1, 0]);
  const deckDrop = useTransform(progress, [0.3, 0.62], ["0%", "6%"]);
  const power = useTransform(progress, [0.12, 0.46], [1, 0]);
  const glow = useTransform(progress, [0.2, 0.66], [0.15, 0.9]);
  const glareX = useTransform(progress, [0, 0.66], ["-60%", "120%"]);
  const glareOpacity = useTransform(progress, [0, 0.3, 0.66, 0.8], [0, 0.55, 0.25, 0]);
  const shadowScale = useTransform(progress, [0, 0.66], [0.7, 1]);
  const shadowOpacity = useTransform(progress, [0, 0.66], [0.25, 0.55]);
  const headingY = useTransform(progress, [0, 0.4], [0, -10]);
  const glare = useMotionTemplate`translateX(${glareX}) skewX(-18deg)`;

  return (
    <section ref={runway} className="mac-runway" aria-label="Workspace preview">
      <div className="mac-stage">
        <motion.div style={{ y: headingY }} className="relative z-10 px-5 text-center">{children}</motion.div>
        <motion.div ref={screen} className="mac-device" style={{ scale, y: lift }}>
          <motion.div aria-hidden="true" className="mac-glow" style={{ opacity: glow }} />
          <motion.div aria-hidden="true" className="mac-shadow" style={{ scaleX: shadowScale, opacity: shadowOpacity }} />
          <motion.div className="mac-display" style={{ rotateX: lid }}>
            <span aria-hidden="true" className="mac-camera" />
            <div className="mac-screen">
              <ScreenVideo media={media} visible={facing && visible} autoplay showControl={facing} />
              <motion.div aria-hidden="true" className="mac-power" style={{ opacity: power }} />
              <motion.div aria-hidden="true" className="mac-glare" style={{ opacity: glareOpacity, transform: glare }} />
            </div>
          </motion.div>
          <motion.div className="mac-deck" aria-hidden="true" style={{ opacity: deckOpacity, rotateX: deckAngle, y: deckDrop }}>
            <div className="mac-hinge" />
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

function StaticLaptop({ media, autoplay, children }: { media: ScreenMedia; autoplay: boolean; children?: ReactNode }): JSX.Element {
  const frame = useRef<HTMLDivElement>(null);
  const visible = useInView(frame, { amount: 0.4 });
  return (
    <section className="mac-static" aria-label="Workspace preview">
      <div className="px-5 text-center">{children}</div>
      <div ref={frame} className="relative mx-auto mt-8 w-[min(92%,64rem)]">
        <div aria-hidden="true" className="mac-glow opacity-80" />
        <div className="mac-display">
          <span aria-hidden="true" className="mac-camera" />
          <div className="mac-screen"><ScreenVideo media={media} visible={visible} autoplay={autoplay} /></div>
        </div>
        <div aria-hidden="true" className="mx-auto h-3 w-[104%] -translate-x-[2%] rounded-b-xl bg-[#2a2b30] shadow-[0_10px_24px_-12px_rgb(0_0_0/0.6)]" />
      </div>
    </section>
  );
}

/**
 * Muted, looping recording. The reader's playback choice persists across
 * scrolling. Visibility always controls whether the video can play.
 */
function ScreenVideo({ media, visible, autoplay, showControl = true }: {
  media: ScreenMedia; visible: boolean; autoplay: boolean; showControl?: boolean;
}): JSX.Element {
  const video = useRef<HTMLVideoElement>(null);
  const [playPreference, setPlayPreference] = useState<boolean | null>(null);
  const [running, setRunning] = useState(false);
  const shouldPlay = visible && (playPreference ?? autoplay);

  useEffect(() => {
    const node = video.current;
    if (!node) return;
    const syncPlayback = () => {
      if (shouldPlay && document.visibilityState === "visible") {
        void node.play().catch(() => undefined);
      } else {
        node.pause();
      }
    };
    syncPlayback();
    document.addEventListener("visibilitychange", syncPlayback);
    return () => document.removeEventListener("visibilitychange", syncPlayback);
  }, [shouldPlay]);

  const toggle = () => {
    const node = video.current;
    if (!node) return;
    if (!node.paused) {
      setPlayPreference(false);
      node.pause();
    } else if (visible) {
      setPlayPreference(true);
      void node.play().catch(() => undefined);
    }
  };

  return (
    <>
      <video
        ref={video}
        className="mac-video"
        poster={media.poster}
        muted
        loop
        playsInline
        preload="none"
        width={1600}
        height={900}
        aria-label={media.label}
        onPlay={() => setRunning(true)}
        onPause={() => setRunning(false)}
      >
        <source src={media.webm} type="video/webm" />
        <source src={media.mp4} type="video/mp4" />
      </video>
      <button type="button" className={cn("mac-toggle", !showControl && "mac-toggle-hidden")} tabIndex={showControl ? 0 : -1} onClick={toggle} aria-label={running ? "Pause the workspace recording" : "Play the workspace recording"}>
        {running ? <IconPlayerPauseFilled className="h-3.5 w-3.5" aria-hidden="true" /> : <IconPlayerPlayFilled className="h-3.5 w-3.5" aria-hidden="true" />}
        <span className="max-sm:sr-only">{running ? "Pause" : "Play"}</span>
      </button>
    </>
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
