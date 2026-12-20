//Everything the web panel *sends* to the manager lives here.
//
//Dependency direction (no cycles):
//  pages/components ──▶ commands ──▶ stompService ──▶ stores
//                          └─────────────(reads)───────▶ stores
//Stores only hold data; they never import services.

import { stompService } from "@/services/stompService";
import {
  useConfigStore,
  useCoversStore,
  useLightsStore,
  useRoomsStore,
  useUIStore,
} from "@/stores";
import { LightType, SliderType, type CoverAxis } from "@/types";
import {
  NSPanelMQTTManagerCommand,
  type NSPanelMQTTManagerCommand_CoverCommand,
  NSPanelMQTTManagerCommand_CoverCommand_Action,
  type NSPanelMQTTManagerCommand_FirstPageTurnLightOn,
  type NSPanelMQTTManagerCommand_LightCommand,
  type NSPanelMQTTManagerCommand_SaveSceneCommand,
  NSPanelMQTTManagerCommand_ThermostatCommand,
  NSPanelMQTTManagerCommand_ThermostatTemperatureCommand,
  NSPanelMQTTManagerCommand_ToggleEntityFromEntitiesPage,
} from "@/generated/src/proto/protobuf_nspanel";

export interface LightCommandOptions {
  brightness?: number;
  colorTemp?: number;
  rgb?: number;
  saturation?: number;
}

type ManagerCommandPayload = Omit<NSPanelMQTTManagerCommand, "nspanelId">;

// ─── Low level: build and send protobuf commands ───────────────────────────

//Adds our nspanelId, encodes to protobuf and hands the bytes to the transport.
export function sendNspanelMqttManagerCommand(
  commandPayload: ManagerCommandPayload,
) {
  const nspanelId = useConfigStore.getState().config?.nspanelId;
  if (!nspanelId) return;

  const payload: NSPanelMQTTManagerCommand = {
    nspanelId: nspanelId,
    ...commandPayload,
  };

  console.log("Sending to manager: ", payload);
  stompService.publishManagerCommand(
    NSPanelMQTTManagerCommand.encode(payload).finish(),
  );
}

export function sendMainPageLightCommand(
  type: LightType,
  options: LightCommandOptions,
  roomId: number,
) {
  const { brightness, colorTemp } = options;
  const command: NSPanelMQTTManagerCommand_FirstPageTurnLightOn = {
    affectLights: type, // 1 for Table, 2 for Ceiling
    selectedRoom: roomId,
    global: useUIStore.getState().mainPageMode === "allLights",
    hasBrightnessValue: brightness !== undefined,
    hasKelvinValue: colorTemp !== undefined,
    brightnessSliderValue: brightness ?? 0,
    kelvinSliderValue: colorTemp ?? 0,
  };
  sendNspanelMqttManagerCommand({ firstPageTurnOn: command });
}

export function sendLightCommand(options: LightCommandOptions, lightId: number) {
  const { brightness, colorTemp, rgb, saturation } = options;
  const command: NSPanelMQTTManagerCommand_LightCommand = {
    lightIds: [lightId],
    brightness: brightness ?? 0,
    colorTemperature: colorTemp ?? 0,
    hue: rgb ?? 0,
    saturation: saturation ?? 0,
    hasBrightness: brightness !== undefined,
    hasColorTemperature: colorTemp !== undefined,
    hasHue: rgb !== undefined,
    hasSaturation: saturation !== undefined,
  };
  sendNspanelMqttManagerCommand({ lightCommand: command });
}

export interface CoverCommandOptions {
  action?: NSPanelMQTTManagerCommand_CoverCommand_Action;
  position?: number;
  tiltPosition?: number;
}

export function sendCoverCommand(coverId: number, options: CoverCommandOptions) {
  const { action, position, tiltPosition } = options;
  const command: NSPanelMQTTManagerCommand_CoverCommand = {
    coverId,
    action: action ?? NSPanelMQTTManagerCommand_CoverCommand_Action.NONE,
    hasPosition: position !== undefined,
    position: position ?? 0,
    hasTiltPosition: tiltPosition !== undefined,
    tiltPosition: tiltPosition ?? 0,
  };
  sendNspanelMqttManagerCommand({ coverCommand: command });
}

export function sendToggleEntityFromEntitiesPage(
  entityPageId: number,
  entitySlot: number,
) {
  const command: NSPanelMQTTManagerCommand_ToggleEntityFromEntitiesPage = {
    entityPageId,
    entitySlot,
  };
  sendNspanelMqttManagerCommand({ toggleEntityFromEntitiesPage: command });
}

// ─── Main page / room selector (moved from useRoomsStore) ──────────────────

//Toggle ceiling or table lights.
//roomId is used when calling from the roomSelector. Not from main page.
export function toggleRoomLights(lightType: LightType, roomId?: string) {
  const { config, currentRoomId } = useConfigStore.getState();
  const { rooms, globalRoom } = useRoomsStore.getState();
  const mainPageMode = useUIStore.getState().mainPageMode;

  const activeData = roomId
    ? rooms[roomId]
    : mainPageMode === "allLights"
      ? globalRoom
      : currentRoomId !== null
        ? rooms[currentRoomId]
        : null;
  if (!activeData || !config?.defaultLightBrightess || !config?.nspanelId)
    return;

  const isCurrentlyOn =
    lightType === LightType.TABLE
      ? activeData.numTableLightsOn > 0
      : activeData.numCeilingLightsOn > 0;

  const otherLightTypeDimLevel =
    lightType === LightType.TABLE
      ? activeData.ceilingLightsDimLevel
      : activeData.tableLightsDimLevel;

  const brightness = isCurrentlyOn
    ? 0
    : otherLightTypeDimLevel
      ? otherLightTypeDimLevel
      : config.defaultLightBrightess;

  sendMainPageLightCommand(
    lightType,
    { brightness: brightness },
    roomId ? Number(roomId) : Number(currentRoomId),
  );
}

export function handleMainPageLightSlider(
  value: number,
  sliderType: SliderType,
  lockLightType?: typeof LightType.CEILING | typeof LightType.TABLE,
) {
  const { config, currentRoomId } = useConfigStore.getState();
  const { rooms, globalRoom } = useRoomsStore.getState();
  const mainPageMode = useUIStore.getState().mainPageMode;

  const activeData =
    mainPageMode === "allLights"
      ? globalRoom
      : currentRoomId !== null
        ? rooms[currentRoomId]
        : null;
  if (!activeData || !config?.nspanelId) return;

  const isCeilingOn = activeData.numCeilingLightsOn > 0;
  const isTableOn = activeData.numTableLightsOn > 0;

  let lightType: LightType;
  if (lockLightType) {
    lightType = lockLightType;
  } else {
    const key = `${isCeilingOn}-${isTableOn}`;

    const typeMap: Record<string, LightType> = {
      ["true-false"]: LightType.CEILING,
      ["false-true"]: LightType.TABLE,
      ["true-true"]: LightType.ALL,
      ["false-false"]: LightType.ALL,
    };
    lightType = typeMap[key];
  }
  const options: LightCommandOptions = {};
  if (sliderType === SliderType.BRIGHTNESS) {
    options.brightness = value;
  }
  if (sliderType === SliderType.COLORTEMP) {
    options.colorTemp = value;
  }

  sendMainPageLightCommand(lightType, options, Number(currentRoomId));
}

// ─── Light page (moved from useLightsStore) ────────────────────────────────

export function handleLightPageSlider(
  lightId: string,
  sliderType: SliderType,
  value: number,
) {
  const options: LightCommandOptions = {
    brightness: sliderType === SliderType.BRIGHTNESS ? value : undefined,
    colorTemp: sliderType === SliderType.COLORTEMP ? value : undefined,
    rgb: sliderType === SliderType.RGB ? value : undefined,
    saturation: sliderType === SliderType.SATURATION ? value : undefined,
  };
  sendLightCommand(options, Number(lightId));
}

export function toggleLight(lightId: string) {
  //TODO check light type to know if to send defaultbrightness och average brightness. Probelm is currently there is no lightType on NSPanelEntityState_Light
  const isOn = useLightsStore.getState().lights[lightId]?.light?.state;
  const defaultLightBrightess =
    useConfigStore.getState().config?.defaultLightBrightess;
  sendLightCommand(
    { brightness: isOn ? 0 : defaultLightBrightess },
    Number(lightId),
  );
}

//Scenes. Activating a scene is the same "toggle" command as any entity on an
//entities page: the manager sees the slot holds a scene and activates it.
export function activateScene(scenePageId: number, slot: number) {
  sendToggleEntityFromEntitiesPage(scenePageId, slot);
}

//Saves the current state of the room's lights into the scene in that slot.
//Only NSPanelManager scenes can be saved (EntitySlot.canSaveScene).
export function saveScene(scenePageId: number, slot: number) {
  const command: NSPanelMQTTManagerCommand_SaveSceneCommand = {
    entityPageId: scenePageId,
    entitySlot: slot,
  };
  sendNspanelMqttManagerCommand({ saveSceneCommand: command });
}

//Thermostats.
export function setThermostatTemperature(
  thermostatId: number,
  temperature: number,
) {
  const command: NSPanelMQTTManagerCommand_ThermostatTemperatureCommand = {
    thermostatId,
    temperature,
  };
  sendNspanelMqttManagerCommand({ thermostatTemperatureCommand: command });
}

//option is the option's name ("Mode", "Fan", "Presets", "Swing", "H Swing")
//and newValue one of its values, exactly as the thermostat state sends them
//(the manager matches them against the labels it sent).
export function setThermostatOption(
  thermostatId: number,
  option: string,
  newValue: string,
) {
  const command: NSPanelMQTTManagerCommand_ThermostatCommand = {
    thermostatId,
    option,
    newValue,
  };
  sendNspanelMqttManagerCommand({ thermostatCommand: command });
}

//Covers (see CoverAxis in types.ts for position and tilt).
const { OPEN, CLOSE, STOP, OPEN_TILT, CLOSE_TILT, STOP_TILT } =
  NSPanelMQTTManagerCommand_CoverCommand_Action;

const coverActions = {
  position: { open: OPEN, close: CLOSE, stop: STOP },
  tilt: { open: OPEN_TILT, close: CLOSE_TILT, stop: STOP_TILT },
};

//Sends the position (or tilt) the cover should move to.
export function setCoverPosition(
  coverId: number,
  axis: CoverAxis,
  value: number,
) {
  sendCoverCommand(
    coverId,
    axis === "position" ? { position: value } : { tiltPosition: value },
  );
}

//Open and close use the cover's open/close action when it has one, and
//otherwise move it to 100 or 0, like the panel. Nothing is sent when the
//cover can do neither, or before its state has arrived.
export function openCover(coverId: number, axis: CoverAxis) {
  moveCoverToEnd(coverId, axis, "open");
}

export function closeCover(coverId: number, axis: CoverAxis) {
  moveCoverToEnd(coverId, axis, "close");
}

function moveCoverToEnd(
  coverId: number,
  axis: CoverAxis,
  end: "open" | "close",
) {
  const cover = useCoversStore.getState().covers[String(coverId)]?.cover;
  if (!cover) return;

  const can =
    axis === "position"
      ? { open: cover.canOpen, close: cover.canClose, set: cover.canSetPosition }
      : {
          open: cover.canOpenTilt,
          close: cover.canCloseTilt,
          set: cover.canSetTiltPosition,
        };

  if (can[end]) {
    sendCoverCommand(coverId, { action: coverActions[axis][end] });
  } else if (can.set) {
    setCoverPosition(coverId, axis, end === "open" ? 100 : 0);
  }
}

//The panel's stop button sends OPEN (a firmware bug); this sends a real STOP.
export function stopCover(coverId: number, axis: CoverAxis) {
  sendCoverCommand(coverId, { action: coverActions[axis].stop });
}
