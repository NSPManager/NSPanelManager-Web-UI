//Setpoint one step up or down. Rounded to whole steps, so float errors
//(0.1 + 0.2) don't build up and the value stays on the thermostat's grid.
export function stepSetpoint(
  value: number,
  stepSize: number,
  direction: 1 | -1,
): number {
  const step = stepSize > 0 ? stepSize : 0.5; // missing step size: use 0.5
  const steps = Math.round(value / step) + direction;
  return Number((steps * step).toFixed(2));
}

//"21.5°", like the panel. Undefined (no sensor) shows a dash.
export function formatTemperature(value: number | undefined): string {
  return value === undefined ? "–" : `${value.toFixed(1)}°`;
}
