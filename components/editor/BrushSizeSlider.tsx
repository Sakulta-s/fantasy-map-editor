'use client';

interface BrushSizeSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (value: number) => void;
}

export default function BrushSizeSlider({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = 'px',
  onChange,
}: BrushSizeSliderProps) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between text-xs font-medium tracking-wide text-parchment/80">
        {label}
        <span className="tabular-nums text-parchment">
          {value}
          {suffix}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[#5b4a35] accent-plains"
      />
    </label>
  );
}
