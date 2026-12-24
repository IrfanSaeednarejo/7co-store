"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState, type ElementType, type HTMLAttributes, type PropsWithChildren } from "react";
import { cn } from "../../lib/utils";

type Direction = "TOP" | "LEFT" | "BOTTOM" | "RIGHT";
const directions: Direction[] = ["TOP", "LEFT", "BOTTOM", "RIGHT"];
const movingMap: Record<Direction, string> = {
  TOP: "radial-gradient(20.7% 50% at 50% 0%, hsl(0, 0%, 100%) 0%, rgba(255, 255, 255, 0) 100%)",
  LEFT: "radial-gradient(16.6% 43.1% at 0% 50%, hsl(0, 0%, 100%) 0%, rgba(255, 255, 255, 0) 100%)",
  BOTTOM: "radial-gradient(20.7% 50% at 50% 100%, hsl(0, 0%, 100%) 0%, rgba(255, 255, 255, 0) 100%)",
  RIGHT: "radial-gradient(16.2% 41.2% at 100% 50%, hsl(0, 0%, 100%) 0%, rgba(255, 255, 255, 0) 100%)",
};
const highlight = "radial-gradient(75% 181.15942028985506% at 50% 50%, #34D59A 0%, rgba(255, 255, 255, 0) 100%)";

export function HoverBorderGradient({
  children,
  containerClassName,
  className,
  as: Tag = "button",
  duration = 1,
  clockwise = true,
  ...props
}: PropsWithChildren<{
  as?: ElementType;
  containerClassName?: string;
  className?: string;
  duration?: number;
  clockwise?: boolean;
} & HTMLAttributes<HTMLElement>>) {
  const [hovered, setHovered] = useState(false);
  const [direction, setDirection] = useState<Direction>("TOP");
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (hovered || reducedMotion) return;
    const interval = window.setInterval(() => {
      setDirection((current) => {
        const index = directions.indexOf(current);
        return directions[(index + (clockwise ? -1 : 1) + directions.length) % directions.length] ?? current;
      });
    }, duration * 1000);
    return () => window.clearInterval(interval);
  }, [hovered, reducedMotion, duration, clockwise]);

  return (
    <Tag
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={cn("relative flex rounded-full border content-center bg-black/20 hover:bg-black/10 transition duration-500 dark:bg-white/20 items-center flex-col flex-nowrap gap-10 h-min justify-center overflow-visible p-px decoration-clone w-fit", containerClassName)}
      {...props}
    >
      <div className={cn("w-auto text-white z-10 bg-black px-4 py-2 rounded-[inherit]", className)}>{children}</div>
      <motion.div
        aria-hidden="true"
        className="flex-none inset-0 overflow-hidden absolute z-0 rounded-[inherit] pointer-events-none"
        style={{ filter: "blur(2px)", position: "absolute", width: "100%", height: "100%" }}
        initial={{ background: movingMap[direction] }}
        animate={{ background: hovered ? highlight : movingMap[direction] }}
        transition={{ ease: "linear", duration: reducedMotion ? 0 : duration }}
      />
      <div aria-hidden="true" className="bg-black absolute z-1 flex-none inset-[2px] rounded-[100px] pointer-events-none" />
    </Tag>
  );
}
