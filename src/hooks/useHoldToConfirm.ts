import { useEffect, useRef, useState } from "react";
import { startHoldTimer } from "@/utils/holdTimer";

const MOVE_TOLERANCE_PX = 8;

//Press and hold for durationMs to confirm (like saving a scene on the panel).
//Releasing early or moving more than 8 px cancels. Spread `handlers` on the
//element and show `progress` (0..1) while holding.
//Put data-no-swipe on the element too, so holding doesn't start a swipe.
export function useHoldToConfirm(onConfirm: () => void, durationMs = 3000) {
  const [progress, setProgress] = useState(0);
  const cancelTimer = useRef<(() => void) | null>(null);
  const startPoint = useRef({ x: 0, y: 0 });

  const cancel = () => {
    cancelTimer.current?.();
    cancelTimer.current = null;
    setProgress(0);
  };

  //Stop the timer if the component goes away mid-hold.
  useEffect(() => () => cancelTimer.current?.(), []);

  const handlers = {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return; // only left mouse button / touch / pen
      //Keep getting move/up events even if the finger slides off the element.
      e.currentTarget.setPointerCapture?.(e.pointerId);
      startPoint.current = { x: e.clientX, y: e.clientY };
      cancelTimer.current?.();
      cancelTimer.current = startHoldTimer({
        durationMs,
        onProgress: setProgress,
        onComplete: () => {
          cancelTimer.current = null;
          setProgress(0);
          onConfirm();
        },
      });
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      if (!cancelTimer.current) return;
      const dx = e.clientX - startPoint.current.x;
      const dy = e.clientY - startPoint.current.y;
      if (Math.hypot(dx, dy) > MOVE_TOLERANCE_PX) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    //A long touch would otherwise open the context menu / text selection.
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    //The click after releasing must not reach a parent (e.g. activate scene).
    onClick: (e: React.MouseEvent) => e.stopPropagation(),
  };

  return { progress, handlers };
}
