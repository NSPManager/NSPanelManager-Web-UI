import { create } from "zustand";
import { devtools } from "zustand/middleware";

type MainPageMode = "roomLights" | "allLights";
type Orientation = "landscape" | "portrait";

interface UIState {
  mainPageMode: MainPageMode;
  orientation: Orientation;
  isRoomSelectorOpen: boolean;
  pointerEventsLocked: boolean;
  lockPointerEvents: () => void;
  toggleMainPageMode: () => void;
  setMainPageMode: (mode: MainPageMode) => void;
  resetMainPagemode: () => void;
  setOrientation: (orientation: Orientation) => void;
  setIsRoomSelectorOpen: (isOpen: boolean) => void;
}

export const useUIStore = create<UIState>()(
  devtools(
    (set, get) => ({
      mainPageMode: "roomLights",
      orientation: "landscape",
      isRoomSelectorOpen: false,
      pointerEventsLocked: false, //Used together with long press before navigating to a new page to avoid ghost clicks when the new page renders
      lockPointerEvents: () => {
        set({ pointerEventsLocked: true }, false, "lockPointerEvents");
        setTimeout(
          () =>
            set({ pointerEventsLocked: false }, false, "unlockPointerEvents"),
          300,
        );
      },
      toggleMainPageMode: () =>
        set(
          {
            mainPageMode:
              get().mainPageMode === "roomLights" ? "allLights" : "roomLights",
          },
          false,
          "toggleMainPageMode",
        ),
      setMainPageMode: (mode) =>
        set({ mainPageMode: mode }, false, "setMainPageMode"),
      resetMainPagemode: () =>
        set({ mainPageMode: "roomLights" }, false, "resetMainPagemode"),
      setOrientation: (orientation: Orientation) =>
        set({ orientation: orientation }, false, "setOrientation"),
      setIsRoomSelectorOpen: (isOpen: boolean) =>
        set({ isRoomSelectorOpen: isOpen }, false, "setIsRoomSelectorOpen"),
    }),
    { name: "UIStore" },
  ),
);
