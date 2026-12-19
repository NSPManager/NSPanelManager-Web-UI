import { beforeEach, describe, expect, it } from "vitest";
import { NSPanelEntityState } from "@/generated/src/proto/protobuf_nspanel_entity";
import {
  useCoversStore,
  useLightsStore,
  useMediaPlayersStore,
  useThermostatsStore,
} from "@/stores";
import { storeEntityState } from "./stompService";

describe("storeEntityState", () => {
  beforeEach(() => {
    useLightsStore.getState().resetLights();
    useThermostatsStore.getState().resetThermostats();
    useMediaPlayersStore.getState().resetMediaPlayers();
    useCoversStore.getState().resetCovers();
  });

  it("puts each entity type in its own store, keyed by its id", () => {
    const light = NSPanelEntityState.create({ light: { lightId: 1 } });
    const thermostat = NSPanelEntityState.create({
      thermostat: { thermostatId: 2 },
    });
    const mediaPlayer = NSPanelEntityState.create({
      mediaPlayer: { mediaPlayerId: 3, mediaTitle: "Song" },
    });
    const cover = NSPanelEntityState.create({
      cover: { coverId: 4, position: 60 },
    });

    [light, thermostat, mediaPlayer, cover].forEach(storeEntityState);

    expect(useLightsStore.getState().lights).toEqual({ "1": light });
    expect(useThermostatsStore.getState().thermostats).toEqual({
      "2": thermostat,
    });
    expect(useMediaPlayersStore.getState().mediaPlayers).toEqual({
      "3": mediaPlayer,
    });
    expect(useCoversStore.getState().covers).toEqual({ "4": cover });
  });

  it("ignores a state with no known entity set", () => {
    storeEntityState(NSPanelEntityState.create({}));

    expect(useLightsStore.getState().isLoaded).toBe(false);
    expect(useCoversStore.getState().isLoaded).toBe(false);
  });
});
