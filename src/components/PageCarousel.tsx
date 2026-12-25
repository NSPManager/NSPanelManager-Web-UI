import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { animate, motion, useMotionValue, type PanInfo } from "motion/react";
import { useUIStore } from "@/stores";
import { cardBg, cardBorderShadow } from "@/styles";
import { neighbours, type PageRef } from "@/utils/pageSequence";

interface Props {
  sequence: PageRef[];
  //Position of the page on screen. Must be a valid index into sequence.
  currentIndex: number;
  headerText?: string;
  //Called when a swipe or ◀ ▶ has slid to another page.
  onChange: (target: PageRef) => void;
  onBack: () => void;
  renderPage: (pageId: number) => ReactNode;
}

const SLIDE = { duration: 0.22, ease: "easeOut" } as const;

//Header with back, ◀ title ▶, and a horizontally swipeable row of pages.
//Shows the previous, current and next page side by side and slides between
//them. Used by RoomPage (entity pages) and ScenesPage (scene pages).
function PageCarousel({
  sequence,
  currentIndex,
  headerText,
  onChange,
  onBack,
  renderPage,
}: Props) {
  const orientation = useUIStore((state) => state.orientation);
  const { prev, next } = neighbours(sequence.length, currentIndex);

  const didDrag = useRef(false);
  const W = window.innerWidth;
  const pageX = useMotionValue(0);
  const axis = useRef<"x" | "y" | "blocked" | null>(null);

  function slideTo(dir: "prev" | "next") {
    if (sequence.length === 1) return;
    animate(pageX, dir === "prev" ? W : -W, SLIDE).then(() =>
      onChange(sequence[dir === "prev" ? prev : next]),
    );
  }

  const onPan = (_: unknown, info: PanInfo) => {
    if (sequence.length === 1) return;
    if (axis.current === "blocked") return;
    if (!axis.current) {
      // decide axis after 8px
      const { x, y } = info.offset;
      if (Math.abs(x) < 8 && Math.abs(y) < 8) return;
      axis.current = Math.abs(y) > Math.abs(x) ? "y" : "x";
      didDrag.current = true;
    }
    if (axis.current !== "x") return; // drag is not horizontal return

    pageX.set(info.offset.x);
  };

  const onPanEnd = (_: unknown, info: PanInfo) => {
    if (axis.current !== "x") return;
    const { x: dx } = info.offset;
    const vx = info.velocity.x;

    if (dx > W * 0.25 || vx > 500) slideTo("prev");
    else if (-dx > W * 0.25 || -vx > 500) slideTo("next");
    else animate(pageX, 0, SLIDE); // not far enough: back to center
  };

  useLayoutEffect(() => {
    pageX.jump(0);
  }, [currentIndex, pageX]);

  const onPointerDownCapture = (e: React.PointerEvent) => {
    didDrag.current = false;
    const blocked = (e.target as HTMLElement).closest("[data-no-swipe]");
    axis.current = blocked ? "blocked" : null;
  };

  const onClickCapture = (e: React.MouseEvent) => {
    if (didDrag.current) {
      e.stopPropagation(); // React handlers on buttons never run
      e.preventDefault(); // Links don't navigate
      didDrag.current = false;
    }
  };

  const slides = [
    { offset: -1, ref: sequence[prev] },
    { offset: 0, ref: sequence[currentIndex] },
    { offset: 1, ref: sequence[next] },
  ];

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div className="absolute inset-0 grid grid-rows-[auto_1fr] gap-1 p-1 md:p-2 md:gap-2">
        {/* ROW 1 NAVIGATION AND HEADER TEXT*/}
        <div
          className={`grid grid-cols-[auto_2px_auto_1fr_auto] md:grid-cols-[auto_4px_auto_1fr_auto] border ${cardBorderShadow} rounded-xl ${orientation === "landscape" ? "h-20 max-lg:[@media(min-aspect-ratio:2/1)]:h-10" : "h-20"}`}
        >
          <div
            onClick={onBack}
            className={`flex px-5 h-full ${cardBg} rounded-l-xl items-center justify-center select-none cursor-pointer active:opacity-60 duration-50 transition-all`}
          >
            <ChevronLeft />
          </div>
          <div className="grid grid-rows-[1fr_60%_1fr]">
            <div className={`${cardBg}`}></div>
            <div className="bg-transparent"></div>
            <div className={`${cardBg}`}></div>
          </div>
          <div
            onClick={() => slideTo("prev")}
            className={`flex px-5 h-full ${cardBg} items-center justify-center select-none cursor-pointer active:opacity-60 duration-50 transition-all`}
          >
            <ChevronLeft />
          </div>
          <div
            className={`flex h-full ${cardBg} items-center justify-center select-none`}
          >
            {headerText}
          </div>
          <div
            onClick={() => slideTo("next")}
            className={`flex px-5 h-full ${cardBg} rounded-r-xl items-center justify-center select-none cursor-pointer active:opacity-60 duration-50 transition-all`}
          >
            <ChevronRight />
          </div>
        </div>
        {/* Pages */}
        <div className="relative min-h-0 -mx-1 md:-mx-2 overflow-hidden">
          <motion.div
            style={{ touchAction: "none", x: pageX }}
            onPointerDownCapture={onPointerDownCapture}
            onClickCapture={onClickCapture}
            onPan={onPan}
            onPanEnd={onPanEnd}
            className="absolute inset-0"
          >
            {slides.map(({ offset, ref }) => (
              <div
                //Keyed by page so the next page keeps its DOM when it becomes
                //current. With fewer than 3 pages prev/current/next repeat,
                //so key by slot instead to keep the keys unique.
                key={sequence.length >= 3 ? ref.pageId : `${offset}`}
                className={`absolute inset-0 px-1 md:px-2`}
                style={{ transform: `translateX(${offset * 100}%)` }}
              >
                {renderPage(ref.pageId)}
              </div>
            ))}
          </motion.div>
        </div>
      </div>
    </div>
  );
}

export default PageCarousel;
