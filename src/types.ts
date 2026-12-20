export const LightType = {
  ALL: 0,
  TABLE: 1,
  CEILING: 2,
} as const;

// This line allows you to use 'LightType' as a type in your function arguments
export type LightType = (typeof LightType)[keyof typeof LightType];

export const SliderType = {
  BRIGHTNESS: 1,
  COLORTEMP: 2,
  RGB: 3,
  SATURATION: 4,
  POSITION: 5, //cover position or tilt, 0-100
};

export type SliderType = (typeof SliderType)[keyof typeof SliderType];

//A cover can have two "axes": its position (0 = closed, 100 = open) and the
//tilt of its slats. The cover page shows one at a time.
export type CoverAxis = "position" | "tilt";
