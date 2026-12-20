import {
  NSPanelEntityState_Cover_CoverState as CoverState,
  type NSPanelEntityState_Cover,
} from "@/generated/src/proto/protobuf_nspanel_entity";
import type { CoverAxis } from "@/types";

//What the cover page offers for one axis, like the panel's cover page:
//- open and close also work by moving to 100 or 0 when the cover can only
//  take a position (see openCover/closeCover);
//- value is undefined when the cover doesn't report it.
export interface CoverAxisControls {
  canOpen: boolean;
  canClose: boolean;
  canStop: boolean;
  canSetValue: boolean;
  value: number | undefined;
  presets: number[];
}

export function coverAxisControls(
  cover: NSPanelEntityState_Cover,
  axis: CoverAxis,
): CoverAxisControls {
  if (axis === "position") {
    return {
      canOpen: cover.canOpen || cover.canSetPosition,
      canClose: cover.canClose || cover.canSetPosition,
      canStop: cover.canStop,
      canSetValue: cover.canSetPosition,
      value: cover.hasPosition ? cover.position : undefined,
      presets: [
        cover.positionPreset1,
        cover.positionPreset2,
        cover.positionPreset3,
      ],
    };
  }
  return {
    canOpen: cover.canOpenTilt || cover.canSetTiltPosition,
    canClose: cover.canCloseTilt || cover.canSetTiltPosition,
    canStop: cover.canStopTilt,
    canSetValue: cover.canSetTiltPosition,
    value: cover.hasTiltPosition ? cover.tiltPosition : undefined,
    presets: [cover.tiltPreset1, cover.tiltPreset2, cover.tiltPreset3],
  };
}

//The axis the page starts on: position, unless only the tilt can be set.
export function defaultCoverAxis(cover: NSPanelEntityState_Cover): CoverAxis {
  return !cover.canSetPosition && cover.canSetTiltPosition
    ? "tilt"
    : "position";
}

//Only covers that can set both get the position/tilt switch.
export function canSwitchCoverAxis(cover: NSPanelEntityState_Cover): boolean {
  return cover.canSetPosition && cover.canSetTiltPosition;
}

const stateTexts: Record<CoverState, string> = {
  [CoverState.OPEN]: "Open",
  [CoverState.CLOSED]: "Closed",
  [CoverState.OPENING]: "Opening…",
  [CoverState.CLOSING]: "Closing…",
  [CoverState.UNAVAILABLE]: "Unavailable",
  [CoverState.UNKNOWN]: "Unknown",
  [CoverState.UNRECOGNIZED]: "Unknown",
};

//"Open", or "Opening… 40%" when a position is known.
export function coverStateText(
  state: CoverState,
  value: number | undefined,
): string {
  const text = stateTexts[state] ?? "Unknown";
  return value === undefined ? text : `${text} ${value}%`;
}
