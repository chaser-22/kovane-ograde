"use client";

import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { Tool } from "./icons";

export type Option<T extends string> = { id: T; label: string; art?: ReactNode; hint?: string };

/** Pick one of a few, shown all at once. Native radios, so arrows work. */
export function Choice<T extends string>({
  legend,
  value,
  options,
  onChange,
  columns,
  variant = "tiles",
}: {
  legend: string;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  columns?: number;
  variant?: "tiles" | "cards" | "swatches";
}) {
  const name = useId();
  return (
    <fieldset className="choice" data-variant={variant}>
      <legend>{legend}</legend>
      <div style={{ "--columns": columns ?? options.length } as CSSProperties}>
        {options.map((option) => (
          <label key={option.id}>
            <input type="radio" name={name} checked={value === option.id} onChange={() => onChange(option.id)} />
            <span>
              {option.art}
              <b>{option.label}</b>
              {option.hint && <small>{option.hint}</small>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="toggle">
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <i aria-hidden="true" />
    </label>
  );
}

export function Stepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <span>{label}</span>
      <button type="button" aria-label={`${label}: manje`} disabled={value <= min} onClick={() => onChange(value - 1)}>
        <Tool name="minus" />
      </button>
      <output aria-live="polite">{value}</output>
      <button type="button" aria-label={`${label}: više`} disabled={value >= max} onClick={() => onChange(value + 1)}>
        <Tool name="plus" />
      </button>
    </div>
  );
}

/** A measurement that can be dragged, nudged or typed. */
export function Dimension({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const within = (number: number) => Math.min(max, Math.max(min, Math.round(number)));
  function commit() {
    if (draft !== null && draft.trim() && Number.isFinite(Number(draft))) onChange(within(Number(draft)));
    setDraft(null);
  }
  return (
    <div className="dimension">
      <div>
        <label htmlFor={id}>{label}</label>
        <button type="button" aria-label={`${label}: 5 cm manje`} onClick={() => onChange(within(Math.ceil(value / 5) * 5 - 5))}>
          <Tool name="minus" />
        </button>
        <span>
          <input
            id={id}
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            value={draft ?? value}
            onChange={(event) => {
              setDraft(event.target.value);
              // Apply as soon as the typed number makes sense.
              const number = event.target.valueAsNumber;
              if (number >= min && number <= max) onChange(Math.round(number));
            }}
            onBlur={commit}
            onKeyDown={(event) => event.key === "Enter" && commit()}
          />
          <small>cm</small>
        </span>
        <button type="button" aria-label={`${label}: 5 cm više`} onClick={() => onChange(within(Math.floor(value / 5) * 5 + 5))}>
          <Tool name="plus" />
        </button>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step="1"
        value={value}
        aria-label={`${label}, klizač`}
        aria-valuetext={`${value} centimetara`}
        style={{ "--fill": `${((value - min) / (max - min)) * 100}%` } as CSSProperties}
        onChange={(event) => {
          setDraft(null);
          onChange(event.target.valueAsNumber);
        }}
      />
    </div>
  );
}
