import { create } from "zustand";
import { devtools } from "zustand/middleware";

//Where we are in the connection flow with the manager. Set by stompService.
//  connecting  → websocket not (yet) open, or it closed and stompjs is retrying
//  registering → websocket open, sending register_request and waiting for accept + config
//  ready       → config received; the app can show real pages
export type ConnectionStatus = "connecting" | "registering" | "ready";

interface ConnectionState {
  status: ConnectionStatus;
  setStatus: (status: ConnectionStatus) => void;
}

export const useConnectionStore = create<ConnectionState>()(
  devtools(
    (set) => ({
      status: "connecting",
      setStatus: (status) => set({ status }, false, `setStatus/${status}`),
    }),
    { name: "ConnectionStore" },
  ),
);
