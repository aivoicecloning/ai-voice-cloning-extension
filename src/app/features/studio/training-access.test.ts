import { expect, test } from "vitest";
import { canOpenTraining } from "./training-access";

const own = { id: "own", isPreset: false };
const free = { isGuest: false, isAdmin: false };
const paid = { ...free, trainingIncluded: true };

test("only eligible owners see training, including the owner of an unfinished job after expiry", () => {
  expect(canOpenTraining(null, own)).toBe(false);
  expect(canOpenTraining(free, own)).toBe(false);
  expect(canOpenTraining({ ...paid, isGuest: true }, own)).toBe(false);
  expect(canOpenTraining(paid, own)).toBe(true);
  expect(canOpenTraining({ ...free, isAdmin: true }, own)).toBe(true);
  expect(canOpenTraining(paid, { ...own, isPreset: true })).toBe(false);
  expect(canOpenTraining({ ...free, activeTrainingVoiceIds: ["other"] }, own)).toBe(false);
  expect(canOpenTraining({ ...free, activeTrainingVoiceIds: ["own"] }, own)).toBe(true);
});
