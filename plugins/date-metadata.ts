import moment from "moment";

const minimumDateTimestamp = 1000;

export interface DateFieldMetadata {
  readonly present: boolean;
  readonly valid: boolean;
}

export function isValidDateMetadata(value: unknown): boolean {
  const timestamp = value instanceof Date
    ? value.getTime()
    : typeof value === "string"
      ? moment(value, moment.ISO_8601, true).valueOf()
      : Number.NaN;
  return Number.isFinite(timestamp) && timestamp > minimumDateTimestamp;
}

export function inspectDateField(
  record: Readonly<Record<string, unknown>>,
  key: string,
): DateFieldMetadata {
  const present = Object.hasOwn(record, key);
  return {
    present,
    valid: present && isValidDateMetadata(record[key]),
  };
}
