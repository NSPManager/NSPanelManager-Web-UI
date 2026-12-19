import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, Minus, Plus } from "lucide-react";
import type { NSPanelEntityState_Thermostat_ThermostatOption } from "@/generated/src/proto/protobuf_nspanel_entity";
import {
  setThermostatOption,
  setThermostatTemperature,
} from "@/services/commands";
import { useThermostatsStore, useUIStore } from "@/stores";
import { cardBg, cardBorderShadow } from "@/styles";
import { formatTemperature, stepSetpoint } from "@/utils/thermostat";

//Wait this long after the last +/- before sending, so tapping + three times
//sends one command (the panel also sends when you stop changing it).
const SEND_DELAY_MS = 1000;
//If the manager never reports a new setpoint, show its value again after this.
const PENDING_TIMEOUT_MS = 5000;

//Thermostat page, opened from a thermostat on the room page.
function ThermostatPage() {
  const navigate = useNavigate();
  const { id: thermostatId = "" } = useParams();
  const orientation = useUIStore((state) => state.orientation);
  const thermostat = useThermostatsStore(
    (state) => state.thermostats[thermostatId]?.thermostat,
  );

  //Setpoint changed here but not yet confirmed by the manager. Shown instead
  //of the manager's value until a new value arrives from the manager.
  const [pendingSetpoint, setPendingSetpoint] = useState<number | null>(null);
  const managerSetpoint = thermostat?.setTemperature;
  const [lastManagerSetpoint, setLastManagerSetpoint] =
    useState(managerSetpoint);
  if (managerSetpoint !== lastManagerSetpoint) {
    setLastManagerSetpoint(managerSetpoint);
    setPendingSetpoint(null);
  }

  //Same for options: the chosen value is highlighted until the next update.
  const [pendingOptions, setPendingOptions] = useState<Record<string, string>>(
    {},
  );
  const [lastThermostat, setLastThermostat] = useState(thermostat);
  if (thermostat !== lastThermostat) {
    setLastThermostat(thermostat);
    setPendingOptions({});
  }

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const unsentSetpoint = useRef<number | null>(null);

  //Leaving the page before the delay is over still sends the new setpoint.
  useEffect(() => {
    const id = Number(thermostatId);
    return () => {
      clearTimeout(timer.current);
      if (unsentSetpoint.current !== null)
        setThermostatTemperature(id, unsentSetpoint.current);
      unsentSetpoint.current = null;
    };
  }, [thermostatId]);

  if (!thermostat) {
    return (
      <div className="relative z-10 flex h-full items-center justify-center">
        Waiting for thermostat state from manager...
      </div>
    );
  }

  const setpoint = pendingSetpoint ?? thermostat.setTemperature;

  function changeSetpoint(direction: 1 | -1) {
    const id = thermostat!.thermostatId;
    const next = stepSetpoint(setpoint, thermostat!.stepSize, direction);
    setPendingSetpoint(next);
    unsentSetpoint.current = next;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setThermostatTemperature(id, next);
      unsentSetpoint.current = null;
      timer.current = setTimeout(
        () => setPendingSetpoint(null),
        PENDING_TIMEOUT_MS,
      );
    }, SEND_DELAY_MS);
  }

  function chooseOption(
    option: NSPanelEntityState_Thermostat_ThermostatOption,
    value: string,
  ) {
    setPendingOptions((pending) => ({ ...pending, [option.name]: value }));
    setThermostatOption(thermostat!.thermostatId, option.name, value);
  }

  const stepButton = `flex items-center justify-center h-16 w-16 md:h-20 md:w-20 rounded-full ${cardBg} border ${cardBorderShadow} select-none cursor-pointer active:opacity-60 transition-all`;

  return (
    <div className="absolute inset-0 h-full grid grid-rows-[auto_1fr] gap-1 p-1 md:p-2 md:gap-2">
      {/* ROW 1 NAVIGATION AND NAME */}
      <div
        className={`grid grid-cols-[auto_2px_1fr] md:grid-cols-[auto_4px_1fr] border ${cardBorderShadow} rounded-xl ${orientation === "landscape" ? "h-20 max-lg:[@media(min-aspect-ratio:2/1)]:h-10" : "h-20"}`}
      >
        <div
          onClick={() => navigate("/webapp/roompage")}
          className={`flex p-5 h-full ${cardBg} rounded-l-xl items-center justify-center select-none cursor-pointer active:opacity-60 duration-50 transition-all`}
        >
          <ChevronLeft />
        </div>
        <div className="grid grid-rows-[1fr_60%_1fr]">
          <div className={cardBg}></div>
          <div className="bg-transparent"></div>
          <div className={cardBg}></div>
        </div>
        <div
          className={`flex h-full ${cardBg} rounded-r-xl items-center justify-center select-none`}
        >
          {thermostat.name}
        </div>
      </div>

      <div
        className={`grid min-h-0 gap-1 md:gap-2 ${orientation === "landscape" ? "grid-cols-2" : "grid-rows-[auto_1fr]"}`}
      >
        {/* SETPOINT */}
        <div
          className={`flex flex-col items-center justify-center gap-4 p-4 rounded-xl ${cardBg} border ${cardBorderShadow} select-none`}
        >
          <div className="text-white/60">
            Now{" "}
            {formatTemperature(
              thermostat.hasCurrentTemperature
                ? thermostat.currentTemperature
                : undefined,
            )}
          </div>
          <div className="flex items-center gap-6 md:gap-10">
            <button
              aria-label="Lower"
              onClick={() => changeSetpoint(-1)}
              className={stepButton}
            >
              <Minus />
            </button>
            <div
              className={`text-5xl md:text-7xl tabular-nums ${pendingSetpoint !== null ? "text-[#ffc101]" : ""}`}
            >
              {formatTemperature(setpoint)}
            </div>
            <button
              aria-label="Raise"
              onClick={() => changeSetpoint(1)}
              className={stepButton}
            >
              <Plus />
            </button>
          </div>
        </div>

        {/* OPTIONS: Mode, Fan, Presets, Swing, H Swing (only those it has) */}
        <div
          data-no-swipe
          style={{ touchAction: "pan-y" }}
          className="flex flex-col gap-1 md:gap-2 min-h-0 overflow-y-auto"
        >
          {thermostat.options.map((option) => {
            const current = pendingOptions[option.name] ?? option.currentValue;
            return (
              <div
                key={option.name}
                className={`flex flex-col gap-2 p-3 rounded-xl ${cardBg} border ${cardBorderShadow} select-none`}
              >
                <div className="text-white/60">{option.name}</div>
                <div className="flex flex-wrap gap-2">
                  {option.options.map(({ value }) => (
                    <button
                      key={value}
                      onClick={() => chooseOption(option, value)}
                      className={`px-4 py-2 rounded-full cursor-pointer active:opacity-60 transition-all ${value === current ? "bg-[#ffc101] text-black" : "bg-white/10"}`}
                    >
                      {value}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default ThermostatPage;
