// Invented data for the public demo (backend-demo.js) and for the local
// emulators (scripts/seed-demo.mjs). Nothing here is a real drive.
import { getSunTimes } from "./sun.js";

const LAT = 39.7589, LON = -84.1916; // Dayton, Ohio (city center)
const SUPERVISORS = [{ id: "parent1", label: "Parent 1" }, { id: "parent2", label: "Parent 2" }];

function split(startMs, endMs) {
  let day = 0;
  for (let t = startMs; t < endMs; t += 60000) {
    const { sunrise, sunset } = getSunTimes(new Date(new Date(t).setHours(0, 0, 0, 0)), LAT, LON);
    if (t >= sunrise.getTime() && t < sunset.getTime()) day++;
  }
  const total = Math.round((endMs - startMs) / 60000);
  return { dayMinutes: day, nightMinutes: total - day };
}

// [days ago, start hour, start minute, minutes, supervisor, conditions, note]
const DRIVES = [
  [58, 10, 0, 35, "parent1", ["parking"], "First time behind the wheel, empty lot"],
  [56, 16, 30, 40, "parent2", ["parking", "residential"], ""],
  [53, 11, 15, 50, "parent1", ["residential"], "Stop signs and right turns"],
  [50, 19, 0, 45, "parent1", ["residential"], "First drive after dark"],
  [47, 14, 0, 60, "parent2", ["residential"], ""],
  [44, 9, 30, 75, "parent1", ["highway"], "On-ramps and merging"],
  [41, 18, 45, 55, "parent2", ["residential", "rain"], "Light rain, wipers on"],
  [38, 13, 0, 90, "parent1", ["highway", "residential"], "Errands across town"],
  [35, 20, 0, 40, "parent1", ["highway"], ""],
  [31, 15, 30, 65, "parent2", ["residential"], "Parallel parking practice"],
  [28, 10, 0, 120, "other", ["highway"], "Road trip leg"],
  [24, 19, 30, 50, "parent2", ["residential"], ""],
  [21, 12, 0, 45, "parent1", ["parking", "residential"], "Three-point turns"],
  [17, 18, 15, 70, "parent1", ["highway", "rain"], "Night highway in rain"],
  [14, 16, 0, 55, "parent2", ["residential"], ""],
  [10, 8, 30, 80, "parent1", ["highway", "snow"], "First snow, slow and steady"],
  [6, 19, 0, 60, "parent2", ["residential"], ""],
  [3, 14, 30, 45, "parent1", ["residential"], "Grocery run"],
];

// Dates count back from `now`, so the demo always looks current.
export function demoData(now = new Date()) {
  const drives = DRIVES.map(([ago, h, m, mins, supervisor, conditions, notes], i) => {
    const start = new Date(now); start.setDate(start.getDate() - ago); start.setHours(h, m, 0, 0);
    const startTime = start.getTime(), endTime = startTime + mins * 60000;
    return {
      id: "demo" + String(i + 1).padStart(2, "0"),
      schemaVersion: 2, startTime, endTime, sortTime: startTime,
      ...split(startTime, endTime),
      supervisor, supervisorName: supervisor === "other" ? "Family friend" : "",
      conditions, notes,
    };
  });
  const permit = new Date(now); permit.setDate(permit.getDate() - 60); permit.setHours(12, 0, 0, 0);
  const config = {
    lat: LAT, lon: LON, label: "Dayton, OH", supervisors: SUPERVISORS,
    permitIssuedDate: permit.getTime(),
  };
  return { drives, config };
}

// The demo's day changes at 08:00 UTC (3 or 4 a.m. in Ohio), just before the
// nightly reset runs. A visitor's copy from an earlier day is out of date.
export function demoDay(now = new Date()) {
  return new Date(now.getTime() - 8 * 3600000).toISOString().slice(0, 10);
}
