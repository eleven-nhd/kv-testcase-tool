import type { Schema } from '../ingest/openapi.js';

/** A generated input plus the outcome the spec implies for it. */
export interface Case {
  label: string;
  value: unknown;
  valid: boolean;
}

export function validValue(schema: Schema | undefined, name = 'value'): unknown {
  if (!schema) return 'sample';
  if (schema.default !== undefined) return schema.default;
  if (schema.example !== undefined) return schema.example;
  if (Array.isArray(schema.enum)) return schema.enum[0];
  switch (schema.type) {
    case 'integer':
    case 'number': {
      const min = schema.minimum ?? 0;
      const max = schema.maximum ?? Number.MAX_SAFE_INTEGER;
      return Math.min(Math.max(min, 1), max);
    }
    case 'boolean':
      return true;
    case 'array': {
      const n = schema.minItems ?? 1;
      return Array.from({ length: n }, () => validValue(schema.items, name));
    }
    case 'object':
    case undefined: {
      if (!schema.properties) return schema.type === 'object' ? {} : 'sample';
      return Object.fromEntries(
        Object.entries<Schema>(schema.properties).map(([k, v]) => [k, validValue(v, k)]),
      );
    }
    default: {
      if (schema.format === 'date-time') return '2024-01-01T00:00:00Z';
      if (schema.format === 'date') return '2024-01-01';
      if (schema.format === 'email') return 'user@example.com';
      if (schema.format === 'uuid') return '123e4567-e89b-12d3-a456-426614174000';
      return stringOfLength(Math.max(schema.minLength ?? 0, Math.min(8, schema.maxLength ?? 8), 1), name);
    }
  }
}

function stringOfLength(n: number, seed = 'x'): string {
  const base = seed.replace(/\W/g, '') || 'x';
  return (base.repeat(Math.ceil(n / base.length)) + '').slice(0, n);
}

/**
 * A second, different valid value (used for updates, so "was updated" can be told apart from "nothing happened").
 * Strings get a distinct text, numbers move by one inside their bounds, enums pick another member.
 */
export function altValue(schema: Schema | undefined, name = 'value'): unknown {
  if (!schema) return 'sample-alt';
  if (Array.isArray(schema.enum)) return schema.enum[1] ?? schema.enum[0];
  switch (schema.type) {
    case 'integer':
    case 'number': {
      const base = validValue(schema, name) as number;
      const up = base + 1;
      return schema.maximum !== undefined && up > schema.maximum ? Math.max(schema.minimum ?? base - 1, base - 1) : up;
    }
    case 'boolean':
      return false;
    case 'array':
      return validValue(schema, name);
    case 'object':
    case undefined:
      return schema.properties
        ? Object.fromEntries(Object.entries<Schema>(schema.properties).map(([k, v]) => [k, altValue(v, k)]))
        : validValue(schema, name);
    default: {
      if (schema.format) return validValue(schema, name);
      const len = Math.max(schema.minLength ?? 0, Math.min(9, schema.maxLength ?? 9), 1);
      return stringOfLength(len, `${name}Alt`);
    }
  }
}

/** Boundary cases for a single scalar schema. valid=false means the spec says it must be rejected. */
export function boundaryCases(schema: Schema | undefined, name: string): Case[] {
  if (!schema) return [];
  const out: Case[] = [];
  if (schema.type === 'integer' || schema.type === 'number') {
    if (schema.minimum !== undefined) {
      out.push({ label: `${name} = minimum (${schema.minimum})`, value: schema.minimum, valid: true });
      out.push({ label: `${name} = minimum-1 (${schema.minimum - 1})`, value: schema.minimum - 1, valid: false });
    }
    if (schema.maximum !== undefined) {
      out.push({ label: `${name} = maximum (${schema.maximum})`, value: schema.maximum, valid: true });
      out.push({ label: `${name} = maximum+1 (${schema.maximum + 1})`, value: schema.maximum + 1, valid: false });
    }
  }
  if (schema.type === 'string') {
    if (schema.minLength !== undefined) {
      out.push({ label: `${name} length = minLength (${schema.minLength})`, value: stringOfLength(schema.minLength, name), valid: true });
      if (schema.minLength >= 1)
        out.push({ label: `${name} length = minLength-1 (${schema.minLength - 1})`, value: stringOfLength(schema.minLength - 1, name), valid: false });
    }
    if (schema.maxLength !== undefined) {
      out.push({ label: `${name} length = maxLength (${schema.maxLength})`, value: stringOfLength(schema.maxLength, name), valid: true });
      out.push({ label: `${name} length = maxLength+1 (${schema.maxLength + 1})`, value: stringOfLength(schema.maxLength + 1, name), valid: false });
    }
  }
  if (Array.isArray(schema.enum)) {
    out.push({ label: `${name} not in enum`, value: '__not_in_enum__', valid: false });
  }
  return out;
}

function wrongTypeValue(schema: Schema): unknown {
  return schema.type === 'string' ? 12345 : 'not-a-' + (schema.type ?? 'value');
}

/** Cases for a request body object: missing required fields, wrong types, per-field boundaries. */
export function bodyCases(schema: Schema | undefined): Case[] {
  if (!schema || schema.type !== 'object' || !schema.properties) return [];
  const base = validValue(schema) as Record<string, unknown>;
  const cases: Case[] = [];

  for (const req of schema.required ?? []) {
    const { [req]: _omit, ...rest } = base;
    cases.push({ label: `missing required "${req}"`, value: rest, valid: false });
  }
  for (const [k, ps] of Object.entries<Schema>(schema.properties)) {
    if (ps.type && ps.type !== 'object' && ps.type !== 'array') {
      cases.push({ label: `"${k}" has wrong type`, value: { ...base, [k]: wrongTypeValue(ps) }, valid: false });
    }
    for (const c of boundaryCases(ps, k)) {
      cases.push({ label: c.label, value: { ...base, [k]: c.value }, valid: c.valid });
    }
  }
  return cases;
}
