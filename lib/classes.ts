import { LEVEL_NAMES, type Class } from "./types";

/** How a class is named on printed school documents: "Basic 1 (Ikoyi)", "JSS 2A (Obalende)", "Nursery 2 Silver (Obalende)". */
export function printedClassLabel(c: Pick<Class, "campusName" | "level" | "arm">): string {
  const arm = c.arm ?? "";
  const name = `${LEVEL_NAMES[c.level]}${arm.length > 1 ? " " : ""}${arm}`;
  return c.campusName ? `${name} (${c.campusName})` : name;
}

/** How a class is named on staff screens, e.g. "Obalende · JS1A". */
export function classLabel(c: Pick<Class, "campusName" | "level" | "arm">): string {
  return `${c.campusName ?? "Campus"} · ${c.level}${c.arm ? c.arm : ""}`;
}
