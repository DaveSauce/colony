// Every step function, by name. Importing this file also declares every rule. See docs/designs/barn_spike.md, file 26.
import type { Snapshot } from "../snapshot";
import type { StepResult } from "../types";
import { affairsStep } from "./affairs";
import { attendanceStep } from "./attendance";
import { clashesStep } from "./clashes";
import { endcheckStep } from "./endcheck";
import { flirtingStep } from "./flirting";
import { hungerStep } from "./hunger";
import { jealousyStep } from "./jealousy";
import { moodStep } from "./mood";
import { ordersStep } from "./orders";
import { pressuresStep } from "./pressures";
import { rationingStep } from "./rationing";
import { stormStep } from "./storm";
import { strainStep } from "./strain";
import { workStep } from "./work";

export type StepFn = (snap: Snapshot) => StepResult;

/** The step functions built so far. Steps not listed here are added in later stages. */
export const STEP_FNS: Partial<Record<string, StepFn>> = {
  orders: ordersStep,
  storm: stormStep,
  attendance: attendanceStep,
  work: workStep,
  rationing: rationingStep,
  pressures: pressuresStep,
  clashes: clashesStep,
  flirting: flirtingStep,
  affairs: affairsStep,
  jealousy: jealousyStep,
  hunger: hungerStep,
  strain: strainStep,
  endcheck: endcheckStep,
  mood: moodStep,
};
