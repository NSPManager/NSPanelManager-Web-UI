import { Client, type StompSubscription } from "@stomp/stompjs";
import { convertProtbuf } from "@/services/protoService";

import {
  useConfigStore,
  useConnectionStore,
  useCoversStore,
  useEntityPagesStore,
  useLightsStore,
  useMediaPlayersStore,
  useRoomsStore,
  useScenePagesStore,
  useThermostatsStore,
} from "@/stores";
import {
  NSPanelConfig,
  NSPanelRoomEntitiesPage,
  NSPanelRoomStatus,
  NSPanelWeatherUpdate,
} from "@/generated/src/proto/protobuf_nspanel";
import type { NSPanelEntityState } from "@/generated/src/proto/protobuf_nspanel_entity";
import { useWeatherStore } from "@/stores/useWeatherStore";

//This variable gets an address when we receive register accept from manager.
//All topics using it are subscribed after that, so no default is needed.
//(Which manager the dev server connects to is set in vite.config.ts via VITE_MANAGER_HOST.)
let MANAGER_ADDRESS = "";

type SubLevel =
  | "registerAccept"
  | "config"
  | "weather"
  | "globalRoom"
  | "rooms"
  | "entityPages"
  | "entities"
  | "scenePages";

const subscriptions: Record<SubLevel, Record<string, StompSubscription>> = {
  registerAccept: {},
  config: {},
  weather: {},
  globalRoom: {},
  rooms: {},
  entityPages: {},
  entities: {},
  scenePages: {},
};

let client: Client | null = null;

let registerRequestTimerId: ReturnType<typeof setInterval> | null = null;
// let browserStatusOnlineTimerId: ReturnType<typeof setInterval> | null = null;

function startRegisterRequestTimer() {
  const interval = 5000;
  if (registerRequestTimerId !== null) return;
  console.log(
    `Starting to send register requests every ${interval / 1000} seconds`,
  );

  registerRequestTimerId = setInterval(() => {
    console.log("Sent register request");
    stompService.sendRegisterRequest();
  }, interval);
}

function stopRegisterRequestTimer() {
  if (registerRequestTimerId === null) return;

  clearInterval(registerRequestTimerId);
  registerRequestTimerId = null;
  console.log(
    "Received register accept. Stopping transmission of register requests.",
  );
}

// function startStatusOnlineTimer() {
//   const interval = 30000;
//   if (browserStatusOnlineTimerId !== null) return;
//   stompService.sendBrowserStatusOnline();
//   console.log(
//     `Starting to send browser status ONLINE every ${interval / 1000} seconds`,
//   );
//   browserStatusOnlineTimerId = setInterval(() => {
//     stompService.sendBrowserStatusOnline();
//     console.log("Sent browser status ONLINE");
//   }, interval);
// }

//Put an incoming entity state in the store for its type.
//NSPanelEntityState is a oneof: exactly one of these is set.
export function storeEntityState(entityData: NSPanelEntityState) {
  if (entityData.light?.lightId) {
    useLightsStore.getState().updateLight(entityData);
  } else if (entityData.thermostat?.thermostatId) {
    useThermostatsStore.getState().updateThermostat(entityData);
  } else if (entityData.mediaPlayer?.mediaPlayerId) {
    useMediaPlayersStore.getState().updateMediaPlayer(entityData);
  } else if (entityData.cover?.coverId) {
    useCoversStore.getState().updateCover(entityData);
  }
}

export const stompService = {
  //Initialize the connection
  init: () => {
    if (client) return;

    client = new Client({
      webSocketFactory: () => {
        //Page served over https needs a secure websocket (wss), otherwise the browser blocks it.
        const protocol = window.location.protocol === "https:" ? "wss" : "ws";
        return new WebSocket(
          `${protocol}://${window.location.host}/websocket/stomp`,
        );
      },
      reconnectDelay: 5000,
      onConnect: () => {
        console.log("STOMP Connected");
        useConnectionStore.getState().setStatus("registering");
        stompService.subscribeToRegisterAccept();
        stompService.sendRegisterRequest();
        startRegisterRequestTimer();
        // startStatusOnlineTimer();
      },
      //Fires on every close, including failed reconnect attempts. stompjs
      //reconnects by itself after reconnectDelay; onConnect then registers again.
      onWebSocketClose: () => {
        stompService.cleanup();
        stompService.cleanUpTimers();
        useConfigStore.setState({ config: null, isLoaded: false });
        //App sends the user back to the loading page when status isn't "ready".
        useConnectionStore.getState().setStatus("connecting");
      },
      onStompError: (frame) => {
        console.error("Broker reported error: " + frame.headers["message"]);
      },
    });

    const virtualMac = useConfigStore.getState().virtualMac;
    if (!virtualMac) return;

    const lastWillPayload = {
      mac: virtualMac,
      state: "offline",
    };

    client.connectHeaders = {
      last_will_topic: `mqtt/nspanel/${virtualMac}/status`,
      last_will_message: JSON.stringify(lastWillPayload),
      last_will_retained: "true",
    };

    client.activate();
  },

  sendRegisterRequest() {
    const virtualMac = useConfigStore.getState().virtualMac;
    const friendlyName = useConfigStore.getState().friendlyName;
    if (!virtualMac && !friendlyName) return;

    const registerCommand = {
      command: "register_request",
      mac_origin: virtualMac,
      friendly_name: friendlyName,
      version: "1.0.1",
      md5_firmware: "",
      md5_data_file: "",
      md5_tft_file: "",
      address: "",
      model: "web",
    };

    if (!client?.connected) return;

    client.publish({
      destination: "mqtt/nspanel/mqttmanager/command",
      body: JSON.stringify(registerCommand), // Sends as a text string
      headers: { "content-type": "text/plain" },
    });
  },

  sendBrowserStatusOnline() {
    const virtualMac = useConfigStore.getState().virtualMac;
    if (!virtualMac) return;
    const payload = {
      mac: virtualMac,
      state: "online",
    };

    // Convert the object to a JSON string
    const jsonBody = JSON.stringify(payload);

    if (!client?.connected) return;

    client.publish({
      headers: { retain: "true" },
      destination: `mqtt/nspanel/${virtualMac}/status`,
      body: jsonBody, // Use 'body' for strings/JSON instead of 'binaryBody'
    });
  },

  newConfigCleanUp: () => {
    //Every time new config arrives remove all dependant subscriptions and reset stores
    stompService.cleanup("weather");
    stompService.cleanup("globalRoom");
    stompService.cleanup("rooms");
    stompService.cleanup("entityPages");
    stompService.cleanup("entities");
    stompService.cleanup("scenePages");

    useWeatherStore.getState().resetWeather();
    useRoomsStore.getState().resetRooms();
    useEntityPagesStore.getState().resetEntityPages();
    useLightsStore.getState().resetLights();
    useThermostatsStore.getState().resetThermostats();
    useMediaPlayersStore.getState().resetMediaPlayers();
    useCoversStore.getState().resetCovers();
    useScenePagesStore.getState().resetScenePages();
  },

  subscribeToRegisterAccept: () => {
    //When we receive an accept from the manager on this topic we stop sending requests and
    //we start the config subscription
    if (!client?.connected || subscriptions.registerAccept["main"]) return;
    const virtualMac = useConfigStore.getState().virtualMac;
    if (!virtualMac) return;

    console.log("Subscribing to register accept topic");
    const sub = client.subscribe(
      `mqtt/nspanel/${virtualMac}/command`,
      (message) => {
        if (message.body) {
          stopRegisterRequestTimer();
          stompService.sendBrowserStatusOnline();
          try {
            //Decode Base64 string back to plain text JSON string
            const decodedString = atob(message.body);

            //Parse the plain text into a JS object
            const registerAccept = JSON.parse(decodedString);
            console.log("Register accept message:", registerAccept);
            console.log(
              `Setting manager address to: ${registerAccept.address}`,
            );
            MANAGER_ADDRESS = registerAccept.address;
            stompService.subscribeToConfig(registerAccept.config_topic);
          } catch (error) {
            console.error("Failed to decode or parse message:", error);
          }
        }
      },
    );

    subscriptions.registerAccept["main"] = sub;
  },

  subscribeToConfig: (configTopic: string) => {
    if (!client?.connected || subscriptions.config["main"]) return;
    configTopic = "mqtt/" + configTopic;
    console.log("Subscribing to config", configTopic);
    const sub = client.subscribe(configTopic, (message) => {
      const configData = convertProtbuf<NSPanelConfig>(
        message,
        "NSPanelConfig",
      );
      console.log("Received New Config");

      if (configData && configData.roomInfos) {
        stompService.newConfigCleanUp();
        useConfigStore.getState().setConfig(configData);
        useConnectionStore.getState().setStatus("ready");

        console.log(
          "Starting subscriptions to weather, global room, rooms, entityPages and ScenePages",
        );
        stompService.subscribeToWeather();
        stompService.subscribeToGlobalRoom();
        //Loop through roomInfo object containing entityPages, scenesPages and room ids to start subscriptions
        for (const room of configData.roomInfos) {
          const { roomId, entityPageIds, scenePageIds } = room;

          if (roomId) {
            stompService.subscribeToRoom(roomId);
          }
          if (entityPageIds && entityPageIds.length > 0) {
            for (const id of entityPageIds) {
              stompService.subscribeToEntityPage(id);
            }
          }
          if (scenePageIds && scenePageIds.length > 0)
            for (const id of scenePageIds) {
              stompService.subscribeToScenesPage(id);
            }
        }
        //Global scenes (shown in "All" mode) are scene pages without a room.
        //Same topic and message as room scene pages, same store.
        for (const id of configData.globalSceneEntityPageIds ?? []) {
          stompService.subscribeToScenesPage(id);
        }
      }
    });
    subscriptions.config["main"] = sub;
  },

  subscribeToWeather: () => {
    if (!client?.connected || subscriptions.weather["main"])
      return console.log(
        "Client not connected or weather subscription exists since before.",
      );

    const sub = client.subscribe(
      `mqtt/nspanel/mqttmanager_${MANAGER_ADDRESS}/status/weather`,
      (message) => {
        const weather = convertProtbuf<NSPanelWeatherUpdate>(
          message,
          "NSPanelWeatherUpdate",
        );
        if (weather) {
          useWeatherStore.getState().setWeather(weather);
          // useRoomsStore.getState().setGlobalRoom(weather);
        }
      },
    );
    subscriptions.weather["main"] = sub;
  },

  subscribeToGlobalRoom: () => {
    if (!client?.connected || subscriptions.globalRoom["main"])
      return console.log(
        "Client not connected or room subscription exists since before.",
      );

    const sub = client.subscribe(
      `mqtt/nspanel/mqttmanager_${MANAGER_ADDRESS}/all_rooms_status`,
      (message) => {
        const allRoomState = convertProtbuf<NSPanelRoomStatus>(
          message,
          "NSPanelRoomStatus",
        );
        if (allRoomState) {
          useRoomsStore.getState().setGlobalRoom(allRoomState);
        }
      },
    );
    subscriptions.globalRoom["main"] = sub;
  },

  subscribeToRoom: (id: number) => {
    if (!client?.connected || subscriptions.rooms[id])
      return console.log(
        "Client not connected or room subscription exists since before.",
      );

    const sub = client.subscribe(
      `mqtt/nspanel/mqttmanager_${MANAGER_ADDRESS}/room/${id}/state`,
      (message) => {
        const roomData = convertProtbuf<NSPanelRoomStatus>(
          message,
          "NSPanelRoomStatus",
        );
        if (roomData) {
          useRoomsStore.getState().updateRoom(roomData);
        }
      },
    );
    // console.log(`Starting subscriptions to room id: ${id}`);
    subscriptions.rooms[id] = sub;
  },

  subscribeToEntityPage: (id: number) => {
    if (!client?.connected || subscriptions.entityPages[id])
      return console.log(
        "Client not connected or entitypage subscription exists since before.",
      );

    const sub = client.subscribe(
      `mqtt/nspanel/mqttmanager_${MANAGER_ADDRESS}/entity_pages/${id}/state`,
      (message) => {
        const entityPageData = convertProtbuf<NSPanelRoomEntitiesPage>(
          message,
          "NSPanelRoomEntitiesPage",
        );
        if (entityPageData) {
          useEntityPagesStore.getState().updateEntityPage(entityPageData);
          console.log("Subscribing to Entities");

          //mqttStateTopic is only set for entities that can be controlled
          //individually (lights, thermostats, ...). subscribeToEntity routes
          //the state to the right store based on what the manager sends.
          for (const entity of entityPageData.entities) {
            if (entity.mqttStateTopic) {
              stompService.subscribeToEntity(entity.mqttStateTopic);
            }
          }
        }
      },
    );
    // console.log(`Starting subscription to entitypage id: ${id}`);
    subscriptions.entityPages[id] = sub;
  },

  subscribeToScenesPage: (id: number) => {
    if (!client?.connected || subscriptions.scenePages[id])
      return console.log(
        "Client not connected or scene page subscription exist since before.",
      );

    const sub = client.subscribe(
      `mqtt/nspanel/mqttmanager_${MANAGER_ADDRESS}/entity_pages/${id}/state`,
      (message) => {
        const scenePageData = convertProtbuf<NSPanelRoomEntitiesPage>(
          message,
          "NSPanelRoomEntitiesPage",
        );
        if (scenePageData) {
          useScenePagesStore.getState().updateScenePage(scenePageData);
        }
      },
    );
    // console.log(`Starting subscription to scene page id: ${id}`);
    subscriptions.scenePages[id] = sub;
  },

  subscribeToEntity: (mqttTopic: string) => {
    if (!client?.connected || subscriptions.entities[mqttTopic])
      return console.log(
        "Client not connected or entity subscription exist since before.",
      );

    const sub = client.subscribe(`mqtt/${mqttTopic}`, (message) => {
      const entityData = convertProtbuf<NSPanelEntityState>(
        message,
        "NSPanelEntityState",
      );
      if (entityData) storeEntityState(entityData);
    });
    subscriptions.entities[mqttTopic] = sub;
  },

  //Function used to remove subsciptions
  cleanup: (level?: SubLevel) => {
    if (level) {
      const category = subscriptions[level];
      Object.keys(category).forEach((key) => {
        console.log(`Unsubscribing from ${level}: ${key}`);
        if (client?.connected) {
          category[key].unsubscribe();
        }
        delete category[key];
      });
    } else {
      // Total Cleanup

      (Object.keys(subscriptions) as SubLevel[]).forEach((key) => {
        stompService.cleanup(key);
      });
      console.log("Reached total cleanup");
    }
  },
  cleanUpTimers: () => {
    if (registerRequestTimerId) {
      clearInterval(registerRequestTimerId);
      registerRequestTimerId = null;
    }
    // if (browserStatusOnlineTimerId) {
    //   clearInterval(browserStatusOnlineTimerId);
    //   browserStatusOnlineTimerId = null;
    // }
    console.log("Timers stopped and removed");
  },

  //Raw transport for NSPanelMQTTManagerCommand. Building and encoding the
  //command happens in commands.ts; this only knows where to send it.
  publishManagerCommand(binaryBody: Uint8Array) {
    if (!client?.connected) return;
    client.publish({
      destination: `mqtt/nspanel/mqttmanager_${MANAGER_ADDRESS}/command`,
      binaryBody,
    });
  },
};
