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

//The next value of a thermostat option (‹ › on the thermostat page), wrapping
//around at both ends. A current value that isn't in the list starts at the
//first (or, going back, the last) value.
export function cycleOption(
  values: string[],
  current: string,
  direction: 1 | -1,
): string | undefined {
  if (values.length === 0) return undefined;
  const index = values.indexOf(current);
  if (index === -1)
    return direction === 1 ? values[0] : values[values.length - 1];
  return values[(index + direction + values.length) % values.length];
}
