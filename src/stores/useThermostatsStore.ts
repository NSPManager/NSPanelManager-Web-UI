import { create } from "zustand";
import { devtools } from "zustand/middleware";

import type { NSPanelEntityState } from "@/generated/src/proto/protobuf_nspanel_entity";

//Thermostat entity states, keyed by thermostatId. Same shape as useLightsStore.
//Filled by stompService.subscribeToEntity; not used by any page yet.

interface ThermostatsState {
  thermostats: Record<string, NSPanelEntityState>;
  isLoaded: boolean;
  updateThermostat: (thermostatData: NSPanelEntityState) => void;
  resetThermostats: () => void;
}

export const useThermostatsStore = create<ThermostatsState>()(
  devtools(
    (set) => ({
      thermostats: {},
      isLoaded: false,

      updateThermostat: (thermostatData) => {
        set(
          (state) => ({
            thermostats: {
              ...state.thermostats,
              [String(thermostatData.thermostat?.thermostatId)]:
                thermostatData,
            },
            isLoaded: true,
          }),
          false,
          "updateThermostat",
        );
      },

      resetThermostats: () =>
        set(
          {
            thermostats: {},
            isLoaded: false,
          },
          false,
          "resetThermostats",
        ),
    }),
    { name: "ThermostatsStore" },
  ),
);
