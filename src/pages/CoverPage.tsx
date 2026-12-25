import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Blinds,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Rotate3d,
  Square,
} from "lucide-react";
import { Slider } from "@/components";
import {
  closeCover,
  openCover,
  setCoverPosition,
  stopCover,
} from "@/services/commands";
import { useCoversStore, useUIStore } from "@/stores";
import { cardBg, cardBorderShadow } from "@/styles";
import { SliderType, type CoverAxis } from "@/types";
import {
  canSwitchCoverAxis,
  coverAxisControls,
  coverStateText,
  defaultCoverAxis,
} from "@/utils/cover";

//A position sent from here is shown until the cover reports it, or this long,
//so the slider doesn't jump back while the motor starts (like the panel).
const PENDING_TIMEOUT_MS = 5000;

type PendingValue = { axis: CoverAxis; value: number };

//Cover page, opened from a cover on the room page. Laid out like the panel:
//presets | open, stop, close | position slider. Covers that can set both
//position and tilt get a button in the header that switches all three
//columns to the tilt. Controls the cover doesn't have are hidden.
function CoverPage() {
  const navigate = useNavigate();
  const { id: coverId = "" } = useParams();
  const orientation = useUIStore((state) => state.orientation);
  const cover = useCoversStore((state) => state.covers[coverId]?.cover);

  //The axis picked with the header button, or null to use the default.
  const [chosenAxis, setChosenAxis] = useState<CoverAxis | null>(null);
  const [pending, setPending] = useState<PendingValue | null>(null);

  const pendingTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(pendingTimer.current), []);

  if (!cover) {
    return (
      <div className="relative z-10 flex h-full items-center justify-center">
        Waiting for cover state from manager...
      </div>
    );
  }

  const id = cover.coverId;
  const canSwitch = canSwitchCoverAxis(cover);
  const axis = canSwitch && chosenAxis ? chosenAxis : defaultCoverAxis(cover);
  const controls = coverAxisControls(cover, axis);

  //The cover reached the requested value: show what it reports from now on.
  if (
    pending &&
    coverAxisControls(cover, pending.axis).value === pending.value
  ) {
    setPending(null);
  }

  const pendingValue = pending?.axis === axis ? pending.value : undefined;
  const shownValue = pendingValue ?? controls.value;

  function sendValue(value: number) {
    setCoverPosition(id, axis, value);
    setPending({ axis, value });
    clearTimeout(pendingTimer.current);
    pendingTimer.current = setTimeout(
      () => setPending(null),
      PENDING_TIMEOUT_MS,
    );
  }

  const column = "grid grid-rows-3 gap-1 md:gap-2 min-h-0";
  const button = `flex items-center justify-center rounded-xl ${cardBg} border ${cardBorderShadow} select-none cursor-pointer active:opacity-60 transition-all`;

  return (
    <div className="absolute inset-0 h-full grid grid-rows-[auto_1fr] gap-1 p-1 md:p-2 md:gap-2">
      {/* ROW 1 NAVIGATION, NAME AND STATE, POSITION/TILT SWITCH */}
      <div
        className={`grid ${canSwitch ? "grid-cols-[auto_2px_1fr_auto]" : "grid-cols-[auto_2px_1fr]"} border ${cardBorderShadow} rounded-xl ${orientation === "landscape" ? "h-20 max-lg:[@media(min-aspect-ratio:2/1)]:h-10" : "h-20"}`}
      >
        <div
          onClick={() => navigate("/webapp/roompage")}
          className={`flex px-5 h-full ${cardBg} rounded-l-xl items-center justify-center select-none cursor-pointer active:opacity-60 duration-50 transition-all`}
        >
          <ChevronLeft />
        </div>
        <div className="grid grid-rows-[1fr_60%_1fr]">
          <div className={cardBg}></div>
          <div className="bg-transparent"></div>
          <div className={cardBg}></div>
        </div>
        <div
          className={`flex flex-col h-full ${cardBg} ${canSwitch ? "" : "rounded-r-xl"} items-center justify-center select-none leading-tight`}
        >
          <span>{cover.name}</span>
          <span
            className={`text-sm tabular-nums ${pendingValue !== undefined ? "text-[#ffc101]" : "text-white/60"}`}
          >
            {coverStateText(cover.state, shownValue)}
          </span>
        </div>
        {canSwitch && (
          <button
            aria-label={axis === "position" ? "Show tilt" : "Show position"}
            onClick={() =>
              setChosenAxis(axis === "position" ? "tilt" : "position")
            }
            className={`flex w-16 items-center justify-center ${cardBg} rounded-r-xl select-none cursor-pointer active:opacity-60 transition-all ${axis === "tilt" ? "text-[#ffc101]" : ""}`}
          >
            <Rotate3d />
          </button>
        )}
      </div>

      {/* PRESETS | OPEN, STOP, CLOSE | SLIDER */}
      <div className="grid grid-cols-3 gap-1 md:gap-2 min-h-0">
        <div className={column}>
          {controls.canSetValue &&
            controls.presets.map((preset, index) => (
              <button
                key={index}
                onClick={() => sendValue(preset)}
                className={`${button} md:text-xl tabular-nums`}
              >
                {preset}%
              </button>
            ))}
        </div>

        <div className={column}>
          {controls.canOpen ? (
            <button
              aria-label="Open"
              onClick={() => openCover(id, axis)}
              className={button}
            >
              <ChevronUp size={48} />
            </button>
          ) : (
            <div />
          )}
          {controls.canStop ? (
            <button
              aria-label="Stop"
              onClick={() => stopCover(id, axis)}
              className={button}
            >
              <Square size={32} />
            </button>
          ) : (
            <div />
          )}
          {controls.canClose ? (
            <button
              aria-label="Close"
              onClick={() => closeCover(id, axis)}
              className={button}
            >
              <ChevronDown size={48} />
            </button>
          ) : (
            <div />
          )}
        </div>

        {controls.canSetValue ? (
          <div
            data-no-swipe
            onClick={(e) => e.stopPropagation()}
            className={`flex rounded-xl ${cardBg} border ${cardBorderShadow}`}
          >
            <Slider
              key={axis}
              value={shownValue ?? 0}
              orientation="vertical"
              sliderType={SliderType.POSITION}
              icon={
                axis === "position" ? (
                  <Blinds size={"100%"} className="w-full" />
                ) : (
                  <Rotate3d size={"100%"} className="w-full" />
                )
              }
              onCommit={sendValue}
            />
          </div>
        ) : (
          <div />
        )}
      </div>
    </div>
  );
}

export default CoverPage;
