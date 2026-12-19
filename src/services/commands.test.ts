import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  NSPanelConfig,
  NSPanelMQTTManagerCommand,
  NSPanelMQTTManagerCommand_AffectLightsOptions,
  NSPanelRoomStatus,
} from "@/generated/src/proto/protobuf_nspanel";
import { useConfigStore, useRoomsStore, useUIStore } from "@/stores";
import { LightType, SliderType } from "@/types";
import { stompService } from "./stompService";
import {
  activateScene,
  handleLightPageSlider,
  handleMainPageLightSlider,
  saveScene,
  setThermostatOption,
  setThermostatTemperature,
  toggleRoomLights,
} from "./commands";

//Replace the real transport: we only want to see which bytes would be sent.
vi.mock("./stompService", () => ({
  stompService: { publishManagerCommand: vi.fn() },
}));
const publish = vi.mocked(stompService.publishManagerCommand);

//Decode what commands.ts handed to the transport.
function lastSentCommand() {
  expect(publish).toHaveBeenCalled();
  const bytes = publish.mock.lastCall![0];
  return NSPanelMQTTManagerCommand.decode(bytes);
}

function setRoom(room: Partial<NSPanelRoomStatus>) {
  useRoomsStore
    .getState()
    .updateRoom(NSPanelRoomStatus.create({ id: 1, ...room }));
}

beforeEach(() => {
  publish.mockClear();
  useConfigStore.getState().setConfig(
    NSPanelConfig.create({
      nspanelId: 7,
      defaultRoom: 1,
      defaultLightBrightess: 50,
      roomInfos: [{ roomId: 1 }],
    }),
  );
  useRoomsStore.getState().resetRooms();
  useUIStore.getState().setMainPageMode("roomLights");
});

describe("toggleRoomLights", () => {
  it("turns ceiling lights on at the table lights' dim level", () => {
    setRoom({ numCeilingLightsOn: 0, tableLightsDimLevel: 30 });

    toggleRoomLights(LightType.CEILING, "1");

    const command = lastSentCommand();
    expect(command.nspanelId).toBe(7);
    expect(command.firstPageTurnOn).toMatchObject({
      affectLights: NSPanelMQTTManagerCommand_AffectLightsOptions.CEILING_LIGHTS,
      selectedRoom: 1,
      global: false,
      hasBrightnessValue: true,
      brightnessSliderValue: 30,
    });
  });

  it("falls back to the default brightness when the other light type is off", () => {
    setRoom({ numTableLightsOn: 0, ceilingLightsDimLevel: 0 });

    toggleRoomLights(LightType.TABLE, "1");

    expect(lastSentCommand().firstPageTurnOn?.brightnessSliderValue).toBe(50);
  });

  it("turns lights off (brightness 0) when they are on", () => {
    setRoom({ numCeilingLightsOn: 2, ceilingLightsDimLevel: 80 });

    toggleRoomLights(LightType.CEILING, "1");

    expect(lastSentCommand().firstPageTurnOn?.brightnessSliderValue).toBe(0);
  });

  it("sends nothing before the config (nspanelId) has arrived", () => {
    useConfigStore.setState({ config: null });
    setRoom({ numCeilingLightsOn: 0 });

    toggleRoomLights(LightType.CEILING, "1");

    expect(publish).not.toHaveBeenCalled();
  });
});

describe("handleMainPageLightSlider", () => {
  it("affects only ceiling lights when only they are on", () => {
    setRoom({ numCeilingLightsOn: 1, numTableLightsOn: 0 });

    handleMainPageLightSlider(60, SliderType.BRIGHTNESS);

    expect(lastSentCommand().firstPageTurnOn).toMatchObject({
      affectLights: NSPanelMQTTManagerCommand_AffectLightsOptions.CEILING_LIGHTS,
      hasBrightnessValue: true,
      brightnessSliderValue: 60,
      hasKelvinValue: false,
    });
  });

  it("uses the locked light type and sends kelvin for the colour temp slider", () => {
    setRoom({ numCeilingLightsOn: 1, numTableLightsOn: 1 });

    handleMainPageLightSlider(25, SliderType.COLORTEMP, LightType.TABLE);

    expect(lastSentCommand().firstPageTurnOn).toMatchObject({
      affectLights: NSPanelMQTTManagerCommand_AffectLightsOptions.TABLE_LIGHTS,
      hasBrightnessValue: false,
      hasKelvinValue: true,
      kelvinSliderValue: 25,
    });
  });
});

describe("handleLightPageSlider", () => {
  it("sends a LightCommand with only the moved value flagged", () => {
    handleLightPageSlider("12", SliderType.RGB, 200);

    expect(lastSentCommand().lightCommand).toMatchObject({
      lightIds: [12],
      hasHue: true,
      hue: 200,
      hasBrightness: false,
      hasColorTemperature: false,
      hasSaturation: false,
    });
  });
});

describe("scenes", () => {
  it("activateScene sends a toggle for the scene's page and slot", () => {
    activateScene(12, 3);
    const command = lastSentCommand();
    expect(command.toggleEntityFromEntitiesPage).toEqual({
      entityPageId: 12,
      entitySlot: 3,
    });
    expect(command.saveSceneCommand).toBeUndefined();
  });

  it("saveScene sends a SaveSceneCommand with page, slot and panel id", () => {
    saveScene(12, 0);
    const command = lastSentCommand();
    expect(command.saveSceneCommand).toEqual({ entityPageId: 12, entitySlot: 0 });
    expect(command.nspanelId).toBe(7);
  });
});

describe("thermostats", () => {
  it("setThermostatTemperature sends the new setpoint", () => {
    setThermostatTemperature(4, 21.5);
    expect(lastSentCommand().thermostatTemperatureCommand).toEqual({
      thermostatId: 4,
      temperature: 21.5,
    });
  });

  it("setThermostatOption sends option name and value", () => {
    setThermostatOption(4, "Fan", "High");
    expect(lastSentCommand().thermostatCommand).toEqual({
      thermostatId: 4,
      option: "Fan",
      newValue: "High",
    });
  });
});
