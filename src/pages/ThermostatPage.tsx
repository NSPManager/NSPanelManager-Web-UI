import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Fan,
  Gauge,
  House,
  Settings2,
  Wind,
} from "lucide-react";
import {
  setThermostatOption,
  setThermostatTemperature,
} from "@/services/commands";
import { useThermostatsStore, useUIStore } from "@/stores";
import { cardBg, cardBorderShadow } from "@/styles";
import {
  cycleOption,
  formatTemperature,
  stepSetpoint,
} from "@/utils/thermostat";

//Setpoint: wait this long after the last ‹ › before sending, so three taps
//send one command.
const SETPOINT_SEND_DELAY_MS = 1000;
//If the manager never reports a new setpoint, show its value again after this.
const PENDING_TIMEOUT_MS = 5000;
//Option view: a chosen value is sent this long after the last ‹ ›.
const OPTION_SEND_DELAY_MS = 2000;
//Option view closes (back to the setpoint) this long after the last press.
const OPTION_CLOSE_DELAY_MS = 5000;

//The option names the manager sends, with an icon like on the panel.
//(The icons in the state are Nextion font glyphs a browser can't draw.)
const optionIcons: Record<string, ReactNode> = {
  Mode: <Gauge />,
  Fan: <Fan />,
  Presets: <House />,
  Swing: <Wind />,
  "H Swing": <ArrowLeftRight />,
};

type OptionChoice = { option: string; value: string };

//Thermostat page, opened from a thermostat on the room page. Works like the
//panel: current temperature, setpoint with ‹ ›, and the option buttons below.
//Pressing an option button shows that option in place of the setpoint, and
//‹ › step through its values:
//- the chosen value is sent 2 s after the last ‹ ›;
//- pressing the same option button again cancels an unsent choice;
//- the option view closes 5 s after the last press. Closing it, switching
//  option or leaving the page sends an unsent choice right away.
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

  //The option shown in place of the setpoint, or null for the setpoint.
  const [editingOption, setEditingOption] = useState<string | null>(null);
  //Chosen with ‹ › but not sent yet (kept across manager updates).
  const [unsentChoice, setUnsentChoice] = useState<OptionChoice | null>(null);
  //Sent but not confirmed: shown until the next update from the manager.
  const [sentOptions, setSentOptions] = useState<Record<string, string>>({});
  const [lastThermostat, setLastThermostat] = useState(thermostat);
  if (thermostat !== lastThermostat) {
    setLastThermostat(thermostat);
    setSentOptions({});
  }

  //Timers and the values they send. Refs, because timer callbacks run later
  //and must see the latest values (state in their closure would be old).
  const setpointTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const unsentSetpoint = useRef<number | null>(null);
  const optionSendTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const optionCloseTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const unsentOption = useRef<OptionChoice | null>(null);

  //Leaving the page still sends whatever hasn't been sent.
  useEffect(() => {
    const id = Number(thermostatId);
    return () => {
      clearTimeout(setpointTimer.current);
      clearTimeout(optionSendTimer.current);
      clearTimeout(optionCloseTimer.current);
      if (unsentSetpoint.current !== null)
        setThermostatTemperature(id, unsentSetpoint.current);
      if (unsentOption.current)
        setThermostatOption(
          id,
          unsentOption.current.option,
          unsentOption.current.value,
        );
      unsentSetpoint.current = null;
      unsentOption.current = null;
    };
  }, [thermostatId]);

  if (!thermostat) {
    return (
      <div className="relative z-10 flex h-full items-center justify-center">
        Waiting for thermostat state from manager...
      </div>
    );
  }

  const id = thermostat.thermostatId;
  const setpoint = pendingSetpoint ?? thermostat.setTemperature;
  const editing = thermostat.options.find((o) => o.name === editingOption);

  function shownValue(optionName: string, currentValue: string) {
    if (unsentChoice?.option === optionName) return unsentChoice.value;
    return sentOptions[optionName] ?? currentValue;
  }

  function changeSetpoint(direction: 1 | -1) {
    const next = stepSetpoint(setpoint, thermostat!.stepSize, direction);
    setPendingSetpoint(next);
    unsentSetpoint.current = next;
    clearTimeout(setpointTimer.current);
    setpointTimer.current = setTimeout(() => {
      setThermostatTemperature(id, next);
      unsentSetpoint.current = null;
      setpointTimer.current = setTimeout(
        () => setPendingSetpoint(null),
        PENDING_TIMEOUT_MS,
      );
    }, SETPOINT_SEND_DELAY_MS);
  }

  function sendUnsentOption() {
    clearTimeout(optionSendTimer.current);
    const choice = unsentOption.current;
    if (!choice) return;
    unsentOption.current = null;
    setUnsentChoice(null);
    setSentOptions((sent) => ({ ...sent, [choice.option]: choice.value }));
    setThermostatOption(id, choice.option, choice.value);
  }

  function restartCloseTimer() {
    clearTimeout(optionCloseTimer.current);
    optionCloseTimer.current = setTimeout(() => {
      sendUnsentOption();
      setEditingOption(null);
    }, OPTION_CLOSE_DELAY_MS);
  }

  function pressOption(optionName: string) {
    if (editingOption === optionName) {
      //Same button again: cancel an unsent choice and close.
      clearTimeout(optionSendTimer.current);
      clearTimeout(optionCloseTimer.current);
      unsentOption.current = null;
      setUnsentChoice(null);
      setEditingOption(null);
      return;
    }
    sendUnsentOption(); // switching option: send the previous one first
    setEditingOption(optionName);
    restartCloseTimer();
  }

  function stepOption(direction: 1 | -1) {
    if (!editing) return;
    const next = cycleOption(
      editing.options.map((o) => o.value),
      shownValue(editing.name, editing.currentValue),
      direction,
    );
    restartCloseTimer();
    if (next === undefined) return; // option has no values
    const choice = { option: editing.name, value: next };
    unsentOption.current = choice;
    setUnsentChoice(choice);
    clearTimeout(optionSendTimer.current);
    optionSendTimer.current = setTimeout(
      sendUnsentOption,
      OPTION_SEND_DELAY_MS,
    );
  }

  function pressArrow(direction: 1 | -1) {
    if (editing) stepOption(direction);
    else changeSetpoint(direction);
  }

  const arrowButton =
    "flex items-center justify-center h-20 w-16 md:h-28 md:w-24 short:h-16 select-none cursor-pointer active:opacity-60 transition-all";

  return (
    <div className="absolute inset-0 h-full grid grid-rows-[auto_1fr] gap-1 p-1 md:p-2 md:gap-2">
      {/* ROW 1 NAVIGATION AND NAME */}
      <div
        className={`grid grid-cols-[auto_2px_1fr] md:grid-cols-[auto_4px_1fr] border ${cardBorderShadow} rounded-xl ${orientation === "landscape" ? "h-20 max-lg:[@media(min-aspect-ratio:2/1)]:h-10" : "h-20"}`}
      >
        <div
          onClick={() => navigate("/webapp/roompage")}
          className={`flex px-5 h-full ${cardBg} rounded-l-xl items-center justify-center select-none cursor-pointer active:opacity-60 duration-50 transition-all`}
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
        className={`flex flex-col items-center justify-evenly min-h-0 min-w-0 p-2 rounded-xl ${cardBg} border ${cardBorderShadow} select-none`}
      >
        {/* CURRENT TEMPERATURE */}
        <div className="flex flex-col short:flex-row short:gap-2 items-center">
          <div className="text-white/60">Room</div>
          <div className="text-2xl md:text-4xl short:text-2xl tabular-nums">
            {formatTemperature(
              thermostat.hasCurrentTemperature
                ? thermostat.currentTemperature
                : undefined,
            )}
          </div>
        </div>

        {/* SETPOINT, OR THE OPTION BEING CHANGED, WITH ‹ › */}
        <div className="flex max-w-full items-center gap-2 md:gap-6">
          <button
            aria-label="Previous"
            onClick={() => pressArrow(-1)}
            className={arrowButton}
          >
            <ChevronLeft size={48} />
          </button>
          <div className="flex flex-col items-center min-w-0 w-48 md:w-72">
            {editing ? (
              <>
                <div className="text-[#ffc101]">{editing.name}</div>
                <div className="text-3xl md:text-5xl short:text-3xl truncate max-w-full">
                  {shownValue(editing.name, editing.currentValue)}
                </div>
              </>
            ) : (
              <>
                <div className="text-white/60">Set</div>
                <div
                  className={`text-5xl md:text-7xl short:text-5xl tabular-nums ${pendingSetpoint !== null ? "text-[#ffc101]" : ""}`}
                >
                  {formatTemperature(setpoint)}
                </div>
              </>
            )}
          </div>
          <button
            aria-label="Next"
            onClick={() => pressArrow(1)}
            className={arrowButton}
          >
            <ChevronRight size={48} />
          </button>
        </div>

        {/* OPTIONS: only those the thermostat has */}
        {thermostat.options.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2 md:gap-4">
            {thermostat.options.map((option) => (
              <button
                key={option.name}
                onClick={() => pressOption(option.name)}
                className={`flex flex-col items-center gap-1 min-w-16 px-2 py-1 cursor-pointer active:opacity-60 transition-all ${option.name === editingOption ? "text-[#ffc101]" : ""}`}
              >
                {optionIcons[option.name] ?? <Settings2 />}
                <span className="text-sm md:text-base">{option.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default ThermostatPage;
