import { create } from "zustand";
import { devtools, persist } from "zustand/middleware";
import { generateFriendlyName, generateRandomMac } from "@/utils/utils";
import type { NSPanelConfig } from "@/generated/src/proto/protobuf_nspanel";

interface ConfigState {
  virtualMac: string;
  friendlyName: string;
  config: NSPanelConfig | null;
  isLoaded: boolean;
  roomOrder: string[];
  currentRoomId: string | null;
  //Which entity page of the current room the room page shows (index into
  //that room's entityPageIds). Reset to 0 whenever the room changes.
  currentEntityPageIndex: number;
  //Same for the scenes page: index into the current room's scenePageIds.
  currentScenePageIndex: number;
  resetDefaultRoom: boolean;

  initialize: () => void;
  setConfig: (newConfig: NSPanelConfig) => void;
  setDefaultRoom: () => void;
  setCurrentRoom: (id: string, entityPageIndex?: number) => void;
  //Room scenes page: go to a room and one of its scene pages.
  setCurrentScenePage: (roomId: string, scenePageIndex: number) => void;
  nextRoom: () => void;
  resetConfig: () => void;
}

export const useConfigStore = create<ConfigState>()(
  devtools(
    persist(
      (set, get) => ({
        virtualMac: "",
        friendlyName: "",
        config: null,
        isLoaded: false,
        roomOrder: [],
        currentRoomId: null,
        currentEntityPageIndex: 0,
        currentScenePageIndex: 0,
        resetDefaultRoom: false,

        initialize: () => {
          const state = get();

          if (!state.virtualMac) {
            const mac = generateRandomMac();

            set({
              virtualMac: mac,
              friendlyName: generateFriendlyName(mac),
            });
          }
        },

        setConfig: (newConfig) => {
          // Extract the room order from the config
          const order =
            newConfig.roomInfos?.map((room) => String(room.roomId)) || [];

          set(
            {
              config: newConfig,
              isLoaded: true,
              roomOrder: order,
              currentRoomId: String(newConfig.defaultRoom) || order[0] || null,
              currentEntityPageIndex: 0,
              currentScenePageIndex: 0,
            },
            false,
            "setConfig",
          );
        },
        setDefaultRoom: () =>
          set(
            {
              currentRoomId: String(get().config?.defaultRoom),
              currentEntityPageIndex: 0,
              currentScenePageIndex: 0,
            },
            false,
            "setDefaultRoom",
          ),
        setCurrentRoom: (roomId: string, entityPageIndex?: number) => {
          set(
            {
              currentRoomId: roomId,
              currentEntityPageIndex: entityPageIndex || 0,
              currentScenePageIndex: 0,
            },
            false,
            "setCurrentRoom",
          );
        },
        setCurrentScenePage: (roomId, scenePageIndex) =>
          set(
            {
              currentRoomId: roomId,
              currentScenePageIndex: scenePageIndex,
              //Only a room change resets the room page to its first page.
              ...(roomId !== get().currentRoomId
                ? { currentEntityPageIndex: 0 }
                : {}),
            },
            false,
            "setCurrentScenePage",
          ),
        nextRoom: () => {
          const roomOrder = get().roomOrder;
          const currentRoom = get().currentRoomId;
          if (currentRoom) {
            const currentRoomIndex = roomOrder.indexOf(currentRoom);
            const nextRoomIndex = (currentRoomIndex + 1) % roomOrder.length;
            const nextRoom = roomOrder[nextRoomIndex];
            //Room and page index in one set() so the room page never sees
            //the new room with the old room's page index.
            set(
              {
                currentRoomId: nextRoom,
                currentEntityPageIndex: 0,
                currentScenePageIndex: 0,
              },
              false,
              "nextRoom",
            );
          }
        },

        resetConfig: () =>
          set(
            {
              config: null,
              isLoaded: false,
              roomOrder: [],
              currentRoomId: null,
            },
            false,
            "resetConfig",
          ),
      }),
      {
        name: "panel-config-storage",
        partialize: (state) => ({
          virtualMac: state.virtualMac,
          friendlyName: state.friendlyName,
        }),
      },
    ),
    { name: "ConfigStore" },
  ),
);
useConfigStore.getState().initialize();
