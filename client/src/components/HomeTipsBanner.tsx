import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Lightbulb, ChevronRight, X } from "lucide-react";
import { motion, useReducedMotion, type MotionValue } from "motion/react";
import { FEATURE_TIPS, LATEST_TIP_VERSION, type FeatureTip } from "@/data/tips";
import { useSheetPageMotion } from "@/hooks/useSheetPageMotion";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

const SEEN_TIPS_STORAGE_KEY = "gilteun-seen-tips-version";

function hasSeenLatestTips(): boolean {
  try {
    return window.localStorage.getItem(SEEN_TIPS_STORAGE_KEY) === LATEST_TIP_VERSION;
  } catch {
    return false;
  }
}

function markLatestTipsSeen(): void {
  try {
    window.localStorage.setItem(SEEN_TIPS_STORAGE_KEY, LATEST_TIP_VERSION);
  } catch {
    // 프라이빗 브라우징 등에서 localStorage 접근이 차단되어도 동작을 유지한다
  }
}

interface HomeTipsBannerProps {
  className?: string;
}

export function HomeTipsBanner({ className }: HomeTipsBannerProps) {
  const [open, setOpen] = useState(false);
  const [openSession, setOpenSession] = useState(0);
  const [hasUnreadNew, setHasUnreadNew] = useState(() => !hasSeenLatestTips());
  const hasPreloadedRef = useRef(false);

  const latestTip = FEATURE_TIPS[0];

  useEffect(() => {
    if (!open || hasPreloadedRef.current) return;
    hasPreloadedRef.current = true;
    for (const tip of FEATURE_TIPS) {
      for (const step of tip.steps ?? []) {
        if (step.imageSrc) {
          const img = new Image();
          img.src = step.imageSrc;
        }
      }
    }
  }, [open]);

  const handleOpen = () => {
    setOpenSession((prev) => prev + 1);
    setOpen(true);
    if (hasUnreadNew) {
      setHasUnreadNew(false);
    }
    markLatestTipsSeen();
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className={cn(
          "w-full min-h-11 rounded-xl border bg-card px-3.5 py-2.5 sm:px-4 sm:py-3 hover:bg-accent transition-colors flex items-center justify-between gap-3 text-left",
          className,
        )}
      >
        <div className="min-w-0 flex items-center gap-2">
          <Lightbulb className="size-4 text-primary shrink-0" />
          {hasUnreadNew ? (
            <Badge className="shrink-0">NEW</Badge>
          ) : (
            <Badge variant="secondary" className="shrink-0">
              팁
            </Badge>
          )}
          <span className="truncate text-sm font-medium">{latestTip.title}</span>
        </div>
        <span className="inline-flex items-center gap-0.5 shrink-0 text-xs font-semibold text-primary whitespace-nowrap">
          <span className="sm:hidden">보기</span>
          <span className="hidden sm:inline">자세히 보기</span>
          <ChevronRight className="size-4" />
        </span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="max-w-2xl sm:max-w-2xl h-[min(82dvh,680px)] max-h-[88dvh] flex flex-col p-0 gap-0 overflow-hidden"
          showCloseButton={false}
        >
          <TipsModalContent key={openSession} open={open} onClose={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}

interface TipsModalContentProps {
  open: boolean;
  onClose: () => void;
}

function TipsModalContent({ open, onClose }: TipsModalContentProps) {
  const [index, setIndex] = useState(0);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const shouldReduceMotion = useReducedMotion();

  const {
    x: pageX,
    previewX,
    activeTargetPage,
    isDragging,
    isAnimating,
    bindPageDrag,
    goToPageWithMotion,
    stepPageWithMotion,
  } = useSheetPageMotion({
    currentPage: index,
    pageCount: FEATURE_TIPS.length,
    containerRef: viewportRef,
    enabled: open,
    isBlocked: () => false,
    onCommitPage: setIndex,
    reducedMotion: !!shouldReduceMotion,
    animateNonAdjacent: true,
    axisThreshold: { touch: 8, pen: 8 },
  });

  const displayIndex = isAnimating && activeTargetPage !== null ? activeTargetPage : index;
  const displayTip = FEATURE_TIPS[displayIndex];
  const isLastSlide = displayIndex === FEATURE_TIPS.length - 1;
  const renderedIndices = activeTargetPage !== null && activeTargetPage !== index ? [index, activeTargetPage] : [index];

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        if (stepPageWithMotion(-1)) e.preventDefault();
      } else if (e.key === "ArrowRight") {
        if (stepPageWithMotion(1)) e.preventDefault();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, stepPageWithMotion]);

  return (
    <>
      {/* 고정 헤더 */}
      <div className="px-4 py-3 sm:px-5 border-b flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold text-primary">{displayTip.category}</span>
          {displayTip.isNew && <Badge>NEW</Badge>}
          <span className="text-xs text-muted-foreground tabular-nums">
            {displayIndex + 1} / {FEATURE_TIPS.length}
          </span>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-11 shrink-0"
          aria-label="닫기"
          onClick={onClose}
        >
          <X />
        </Button>
      </div>

      {/* 손가락 추종 좌우 스와이프 뷰포트 */}
      <div
        ref={viewportRef}
        data-testid="tips-viewport"
        className="relative flex-1 min-h-0 overflow-hidden touch-pan-y select-none"
        {...bindPageDrag()}
      >
        {renderedIndices.map((tipIndex) => {
          const tip = FEATURE_TIPS[tipIndex];
          const isCurrent = tipIndex === index;
          return (
            <TipSlidePanel
              key={tip.id}
              tip={tip}
              isCurrent={isCurrent}
              x={isCurrent ? pageX : previewX}
              isMoving={isDragging || isAnimating}
            />
          );
        })}
      </div>

      {/* 고정 푸터 */}
      <div className="border-t bg-muted/30 px-4 py-3 sm:px-5 flex items-center justify-between gap-2 shrink-0">
        <Button
          type="button"
          variant="outline"
          className="h-11"
          disabled={displayIndex === 0}
          onClick={() => stepPageWithMotion(-1)}
        >
          이전
        </Button>

        <div className="flex items-center gap-1">
          {FEATURE_TIPS.map((tip, i) => (
            <button
              key={tip.id}
              type="button"
              aria-label={`${i + 1}번 팁 보기`}
              onClick={() => goToPageWithMotion(i)}
              className="flex h-8 items-center justify-center px-1 cursor-pointer"
            >
              <span
                className={cn(
                  "h-2 rounded-full transition-all",
                  i === displayIndex ? "w-5 bg-primary" : "w-2 bg-border hover:bg-muted-foreground",
                )}
              />
            </button>
          ))}
        </div>

        {isLastSlide ? (
          <Button type="button" className="h-11" onClick={onClose}>
            닫기
          </Button>
        ) : (
          <Button type="button" className="h-11" onClick={() => stepPageWithMotion(1)}>
            다음
          </Button>
        )}
      </div>
    </>
  );
}

interface TipSlidePanelProps {
  tip: FeatureTip;
  isCurrent: boolean;
  x: MotionValue<number>;
  isMoving: boolean;
}

function TipSlidePanel({ tip, isCurrent, x, isMoving }: TipSlidePanelProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // 전환 완료 직전/인터럽트로 preview 역할로 놓인 슬라이드는 항상 최상단에서 시작한다.
  useLayoutEffect(() => {
    if (!isCurrent && scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [isCurrent]);

  return (
    <motion.div
      data-tip-slide={tip.id}
      data-tip-active={isCurrent}
      className="absolute inset-0"
      style={{
        x,
        pointerEvents: isCurrent ? "auto" : "none",
        willChange: isMoving ? "transform" : undefined,
      }}
      aria-hidden={!isCurrent}
      inert={!isCurrent}
    >
      <div ref={scrollRef} className="h-full overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-6">
        {isCurrent ? (
          <>
            <DialogTitle className="text-base sm:text-lg font-bold leading-snug">{tip.title}</DialogTitle>
            <DialogDescription className="mt-1.5 text-sm leading-relaxed">{tip.description}</DialogDescription>
          </>
        ) : (
          <>
            <h2 className="text-base sm:text-lg font-bold leading-snug">{tip.title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{tip.description}</p>
          </>
        )}

        {tip.steps && tip.steps.length > 0 && (
          <div className="mt-5 border-t pt-4">
            <ol className="flex flex-col gap-4">
              {tip.steps.map((step, stepIndex) => (
                <li key={step.title} className="rounded-xl border bg-muted/20 p-3.5 sm:p-4 flex flex-col gap-2.5">
                  <div className="flex items-start gap-2.5">
                    <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                      {stepIndex + 1}
                    </span>
                    <div className="min-w-0 flex-1 flex flex-col gap-1">
                      <div className="text-sm font-semibold">{step.title}</div>
                      <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{step.description}</p>
                    </div>
                  </div>
                  {step.imageSrc && (
                    <div className="w-full overflow-hidden rounded-lg border bg-background">
                      <img
                        src={step.imageSrc}
                        alt={step.imageAlt ?? step.title}
                        width={step.imageWidth}
                        height={step.imageHeight}
                        className="block w-full h-auto object-contain select-none"
                        decoding="async"
                        draggable={false}
                      />
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </motion.div>
  );
}
