"use client";

import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { HeroWebGLErrorBoundary } from "./hero-webgl-boundary";

const HeroWebGL = dynamic(
  () => import("./hero-webgl").then((module) => module.HeroWebGL),
  { ssr: false },
);

function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl")),
    );
  } catch {
    return false;
  }
}

interface HeroWebGLStageProps {
  /** Static visual shown while loading, when WebGL is unavailable, or for reduced motion. */
  fallback: ReactNode;
}

/**
 * Progressive WebGL stage:
 * - shows a static fallback first (never blocks the hero),
 * - lazy-loads the Three.js scene on the client after mount,
 * - skips the scene for reduced-motion users and unsupported devices,
 * - pauses rendering while offscreen or when the tab is hidden,
 * - falls back permanently if the WebGL context is lost or creation fails.
 */
export function HeroWebGLStage({ fallback }: HeroWebGLStageProps) {
  const localize = translator(useLocale());

  const containerRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [visible, setVisible] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  const [lowPower, setLowPower] = useState(false);

  useEffect(() => {
    // Defer capability detection to the next frame so the static fallback paints first.
    const frame = window.requestAnimationFrame(() => {
      const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      const smallScreen = window.matchMedia("(max-width: 767px)").matches;
      setLowPower(smallScreen);

      if (reducedMotion || !supportsWebGL()) {
        setFailed(true);
        return;
      }
      setMounted(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const element = containerRef.current;
    if (!element || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setVisible(entry.isIntersecting);
      },
      { threshold: 0.05 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    function handleVisibility() {
      setPageVisible(!document.hidden);
    }
    const frame = window.requestAnimationFrame(handleVisibility);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  const showCanvas = mounted && !failed;
  const showFallback = !showCanvas || !ready;

  return (
    <div ref={containerRef} className="absolute inset-0 overflow-hidden">
      {showCanvas ? (
        <HeroWebGLErrorBoundary fallback={fallback}>
          <div
            className={
              ready
                ? "absolute inset-0 opacity-100 transition-opacity duration-700 motion-reduce:transition-none"
                : "absolute inset-0 opacity-0"
            }
          >
            <HeroWebGL
              active={visible && pageVisible && !paused}
              lowPower={lowPower}
              onReady={() => setReady(true)}
              onFail={() => setFailed(true)}
            />
          </div>
        </HeroWebGLErrorBoundary>
      ) : null}

      {showCanvas && ready && (
        <button
          type="button"
          onClick={() => setPaused(!paused)}
          className="absolute bottom-2 right-1 z-10 min-h-10 rounded-full border border-white/30 bg-brand-950/90 px-4 text-xs font-semibold text-white hover:bg-brand-900"
        >
          {paused ? localize("Play 3D") : localize("Pause 3D")}
        </button>
      )}
      {showFallback ? (
        <div
          aria-hidden={showCanvas ? true : undefined}
          className="absolute inset-0"
        >
          {fallback}
        </div>
      ) : null}
    </div>
  );
}
