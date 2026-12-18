// Start/stop timer: turning a running timer into a time log. Pure functions, no database.
//
// Hours from the timer are measured, not typed in, so they are stronger evidence of time spent.
// Two guards keep them honest: a timer stopped within a minute is not logged, and a timer that
// ran for more than 16 hours was almost certainly forgotten, so it is not logged automatically.
const { toDateText } = require("./workDate");

const MIN_TIMER_MINUTES = 1;
const MAX_TIMER_HOURS = 16;

// Returns { hours, workDate } to log, or { error } explaining why it cannot be logged.
// A timer that runs past midnight is logged on the day it was started.
function timerToLog(startedAt, stoppedAt = new Date()) {
  const minutes = (new Date(stoppedAt) - new Date(startedAt)) / 60000;
  if (minutes < MIN_TIMER_MINUTES) {
    return { error: "TOO_SHORT", message: "The timer ran for less than a minute, so nothing was logged." };
  }
  const hours = Math.round((minutes / 60) * 100) / 100;
  if (hours > MAX_TIMER_HOURS) {
    return {
      error: "TOO_LONG",
      message: `The timer ran for ${hours}h, which looks forgotten. Discard it and log the real hours by hand.`,
    };
  }
  return { hours, workDate: toDateText(startedAt) };
}

// Split a list of time logs into timed and typed-in hours (for explainable flags).
function splitHours(logs) {
  const sum = (list) => Math.round(list.reduce((s, l) => s + l.hours, 0) * 100) / 100;
  return {
    timerHours: sum(logs.filter((l) => l.source === "TIMER")),
    manualHours: sum(logs.filter((l) => l.source !== "TIMER")),
  };
}

module.exports = { timerToLog, splitHours, MIN_TIMER_MINUTES, MAX_TIMER_HOURS };
