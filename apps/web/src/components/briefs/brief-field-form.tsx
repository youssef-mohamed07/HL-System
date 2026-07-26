'use client';

import { Input, Label, NativeSelect, Textarea } from '@hl/ui';

export type BriefFieldDef = {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'select' | 'multiselect' | 'date' | 'number';
  required?: boolean;
  options?: string[];
  placeholder?: string;
};

export function BriefFieldForm({
  fields,
  values,
  onChange,
}: {
  fields: BriefFieldDef[];
  values: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
}) {
  if (!fields.length) {
    return <p className="text-sm text-muted-foreground">No custom fields on this template.</p>;
  }

  const setValue = (key: string, value: unknown) => onChange({ ...values, [key]: value });

  return (
    <div className="grid gap-5 md:grid-cols-2">
      {fields.map((field) => {
        const value = values[field.key];
        return (
          <div
            key={field.key}
            className={
              field.type === 'textarea' || field.type === 'multiselect'
                ? 'space-y-1.5 md:col-span-2'
                : 'space-y-1.5'
            }
          >
            <Label>
              {field.label}
              {field.required ? ' *' : ''}
            </Label>
            {field.type === 'textarea' ? (
              <Textarea
                value={String(value ?? '')}
                placeholder={field.placeholder}
                rows={2}
                onChange={(e) => setValue(field.key, e.target.value)}
              />
            ) : null}
            {field.type === 'select' ? (
              <NativeSelect
                value={String(value ?? '')}
                onChange={(e) => setValue(field.key, e.target.value)}
              >
                <option value="">Select…</option>
                {(field.options ?? []).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </NativeSelect>
            ) : null}
            {field.type === 'multiselect' ? (
              <div className="mt-1 flex flex-wrap gap-2">
                {(field.options ?? []).map((opt) => {
                  const selected = Array.isArray(value) ? value.includes(opt) : false;
                  return (
                    <label
                      key={opt}
                      className={`cursor-pointer rounded-full border px-3 py-1 text-xs ${
                        selected ? 'border-primary bg-primary/10 text-primary' : 'border-border'
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={selected}
                        onChange={() => {
                          const current = Array.isArray(value) ? [...value] : [];
                          setValue(
                            field.key,
                            selected ? current.filter((v) => v !== opt) : [...current, opt],
                          );
                        }}
                      />
                      {opt}
                    </label>
                  );
                })}
              </div>
            ) : null}
            {field.type === 'text' || field.type === 'date' || field.type === 'number' ? (
              <Input
                type={field.type === 'text' ? 'text' : field.type}
                value={String(value ?? '')}
                placeholder={field.placeholder}
                onChange={(e) =>
                  setValue(
                    field.key,
                    field.type === 'number' ? Number(e.target.value) : e.target.value,
                  )
                }
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
