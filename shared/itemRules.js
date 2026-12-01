/** Equipment slots for a specific form. Records without an override use the mode's default. */
export function equipmentCapacity(record, fallback = 2) {
  const slots = record?.equipSlotNum;
  if (Number.isInteger(slots) && slots > 0) return slots;
  return Number.isInteger(fallback) && fallback > 0 ? fallback : 2;
}
