import { create } from "zustand";
import { devtools } from "zustand/middleware";

import type { NSPanelEntityState } from "@/generated/src/proto/protobuf_nspanel_entity";

//Media player entity states, keyed by mediaPlayerId. Same shape as useLightsStore.
//Filled by stompService.subscribeToEntity; not used by any page yet.

interface MediaPlayersState {
  mediaPlayers: Record<string, NSPanelEntityState>;
  isLoaded: boolean;
  updateMediaPlayer: (mediaPlayerData: NSPanelEntityState) => void;
  resetMediaPlayers: () => void;
}

export const useMediaPlayersStore = create<MediaPlayersState>()(
  devtools(
    (set) => ({
      mediaPlayers: {},
      isLoaded: false,

      updateMediaPlayer: (mediaPlayerData) => {
        set(
          (state) => ({
            mediaPlayers: {
              ...state.mediaPlayers,
              [String(mediaPlayerData.mediaPlayer?.mediaPlayerId)]:
                mediaPlayerData,
            },
            isLoaded: true,
          }),
          false,
          "updateMediaPlayer",
        );
      },

      resetMediaPlayers: () =>
        set(
          {
            mediaPlayers: {},
            isLoaded: false,
          },
          false,
          "resetMediaPlayers",
        ),
    }),
    { name: "MediaPlayersStore" },
  ),
);
