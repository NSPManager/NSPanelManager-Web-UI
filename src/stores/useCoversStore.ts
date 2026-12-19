import { create } from "zustand";
import { devtools } from "zustand/middleware";

import type { NSPanelEntityState } from "@/generated/src/proto/protobuf_nspanel_entity";

//Cover entity states, keyed by coverId. Same shape as useLightsStore.
//Filled by stompService.subscribeToEntity; not used by any page yet.

interface CoversState {
  covers: Record<string, NSPanelEntityState>;
  isLoaded: boolean;
  updateCover: (coverData: NSPanelEntityState) => void;
  resetCovers: () => void;
}

export const useCoversStore = create<CoversState>()(
  devtools(
    (set) => ({
      covers: {},
      isLoaded: false,

      updateCover: (coverData) => {
        set(
          (state) => ({
            covers: {
              ...state.covers,
              [String(coverData.cover?.coverId)]:
                coverData,
            },
            isLoaded: true,
          }),
          false,
          "updateCover",
        );
      },

      resetCovers: () =>
        set(
          {
            covers: {},
            isLoaded: false,
          },
          false,
          "resetCovers",
        ),
    }),
    { name: "CoversStore" },
  ),
);
