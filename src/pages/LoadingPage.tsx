import { LoadingAnimation } from "@/components";
import { useConnectionStore } from "@/stores";
import type { ConnectionStatus } from "@/stores/useConnectionStore";
import { cardBorderShadow } from "@/styles";
import { Navigate } from "react-router-dom";

const statusText: Record<Exclude<ConnectionStatus, "ready">, string> = {
  connecting: "Connecting to manager...",
  registering: "Waiting for config from manager...",
};

function LoadingPage() {
  const status = useConnectionStore((state) => state.status);

  //replace: pressing back from the main page shouldn't land on the loading page
  if (status === "ready") return <Navigate to="/webapp/mainpage" replace />;

  return (
    <div className={`relative z-10 h-full flex justify-center items-center`}>
      <div
        className={`relative flex w-[80%] max-w-[455px] md:w-[40%] bg-black rounded-xl border ${cardBorderShadow} text-white/60 justify-center p-1`}
      >
        <LoadingAnimation />
        <span className="absolute bottom-5 text-white text-xs md:text-sm">
          {statusText[status]}
        </span>
      </div>
    </div>
  );
}

export default LoadingPage;
