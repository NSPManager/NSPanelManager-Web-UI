// App.tsx
import { useEffect, useEffectEvent } from "react";
import { stompService } from "@/services/stompService";
import { useScreenOrientation } from "./hooks";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  useConfigStore,
  useConnectionStore,
  useIdleStore,
  useUIStore,
} from "./stores";
import { NSPanelConfig_NSPanelScreensaverMode } from "./generated/src/proto/protobuf_nspanel";
import SwipeStack from "./components/SwipeStack";

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const connectionStatus = useConnectionStore((state) => state.status);
  const isOnLoadingPage =
    location.pathname === "/webapp" || location.pathname === "/webapp/";
  const pointerEventsLocked = useUIStore((state) => state.pointerEventsLocked);
  const screenSaverMode = useConfigStore(
    (state) => state.config?.screensaverMode,
  );

  const screensaverActivationTimeout = useConfigStore(
    (state) => state.config?.screensaverActivationTimeout,
  );
  const resetIdleTimer = useIdleStore.getState().resetIdleTimer;

  useEffect(() => {
    stompService.init();
    // resetIdleTimer(handleIdleTimeout);

    return () => {
      console.log("Cleaning up");
      stompService.cleanup(); // Total cleanup on unmount
    };
  }, []);

  //Effect Event: always uses the latest handleIdleTimeout, but changing it
  //doesn't re-run the effect. Only a new timeout setting restarts the timer.
  const startIdleTimer = useEffectEvent(() =>
    resetIdleTimer(handleIdleTimeout),
  );
  useEffect(() => {
    if (screensaverActivationTimeout) {
      startIdleTimer();
    }
  }, [screensaverActivationTimeout]);

  useScreenOrientation();

  function handleIdleTimeout() {
    const currentPath = window.location.pathname;

    useConfigStore.getState().setDefaultRoom();
    useUIStore.getState().setMainPageMode("roomLights");
    useUIStore.setState({ isRoomSelectorOpen: false });
    if (
      screenSaverMode !== NSPanelConfig_NSPanelScreensaverMode.NO_SCREENSAVER &&
      useConfigStore.getState().config?.screensaverActivationTimeout !== 0
    ) {
      navigate("/webapp/screensaver");
    } else if (currentPath !== "/webapp" && currentPath !== "/webapp/") {
      navigate("/webapp/");
    }
  }

  return (
    <div
      onPointerDownCapture={() => resetIdleTimer(handleIdleTimeout)}
      onPointerMoveCapture={() => resetIdleTimer(handleIdleTimeout)}
      className={`relative h-[100dvh] w-full overflow-hidden bg-black text-white`}
    >
      {pointerEventsLocked && (
        <div className="fixed inset-0 z-[9999]" aria-hidden="true" />
      )}
      {/* Only the loading page may render without a ready connection. Anything
          else (connection lost, or a deep link opened before config arrived)
          goes back to it; LoadingPage moves on once status is "ready".
          SwipeStack renders the current page (and its background). */}
      {connectionStatus === "ready" || isOnLoadingPage ? (
        <SwipeStack />
      ) : (
        <Navigate to="/webapp/" replace />
      )}
    </div>
  );
}
export default App;
