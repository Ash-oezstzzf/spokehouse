/**
 * Replaces `{key}` placeholders in a template. Unknown keys are left as-is so
 * a missing value is visible instead of silently disappearing.
 *
 * fill('{count} available', { count: 4 }) -> '4 available'
 */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : match,
  );
}
