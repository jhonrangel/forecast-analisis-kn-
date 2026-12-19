import React, { useEffect, useRef, useState } from 'react';
import { formatPct } from '../utils/calculations';

interface ArcGaugeProps {
  valuePct: number;
  targetPct?: number;
  title: string;
  subtitle: string;
  metricText: string;
  secondaryMetricText?: string;
  color?: string;
  externalHovered?: boolean;
}

export const ArcGauge: React.FC<ArcGaugeProps> = ({
  valuePct,
  targetPct = 75,
  title,
  subtitle,
  metricText,
  secondaryMetricText,
  color = '#0099DA',
  externalHovered,
}) => {
  const [internalHovered, setInternalHovered] = useState(false);
  const hovered = externalHovered !== undefined ? externalHovered : internalHovered;

  const [animatedPct, setAnimatedPct] = useState(valuePct);
  const rafRef = useRef<number | null>(null);
  const prevHoveredRef = useRef(false);

  const runFillAnimation = (targetVal: number) => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setAnimatedPct(targetVal);
      return;
    }

    const duration = 560;
    const start = performance.now();
    setAnimatedPct(0);

    const step = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      // Smooth ease-out cubic curve
      const eased = 1 - Math.pow(1 - t, 3);
      setAnimatedPct(targetVal * eased);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        setAnimatedPct(targetVal);
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(step);
  };

  // Run fill animation on mount or when value changes
  useEffect(() => {
    runFillAnimation(valuePct);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [valuePct]);

  // Replay smooth 0 -> valuePct fill effect whenever mouse enters the card!
  useEffect(() => {
    if (hovered && !prevHoveredRef.current) {
      runFillAnimation(valuePct);
    }
    prevHoveredRef.current = hovered;
  }, [hovered, valuePct]);

  const clampedVal = Math.max(0, Math.min(100, animatedPct));
  const clampedTarget = Math.max(5, Math.min(98, targetPct));

  const cx = 80;
  const cy = 76;
  const r = 56;
  const circumference = Math.PI * r;
  const dashOffset = circumference * (1 - clampedVal / 100);

  // Target tick coordinates
  const targetAngle = Math.PI * (1 - clampedTarget / 100);
  const innerR = r - 9;
  const outerR = r + 10;
  const tx1 = cx + innerR * Math.cos(targetAngle);
  const ty1 = cy - innerR * Math.sin(targetAngle);
  const tx2 = cx + outerR * Math.cos(targetAngle);
  const ty2 = cy - outerR * Math.sin(targetAngle);

  // Leading tip orb riding the filling arc
  const tipAngle = Math.PI * (1 - clampedVal / 100);
  const tipX = cx + r * Math.cos(tipAngle);
  const tipY = cy - r * Math.sin(tipAngle);

  const arcPath = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;
  const cleanId = title.replace(/[^a-zA-Z0-9]/g, '');
  const filterId = `glow-${cleanId}`;
  const gradId = `arc-grad-${cleanId}`;

  return (
    <div
      onMouseEnter={() => {
        if (externalHovered === undefined) setInternalHovered(true);
      }}
      onMouseLeave={() => {
        if (externalHovered === undefined) setInternalHovered(false);
      }}
      className="flex flex-col items-center text-center select-none py-1"
    >
      <div className="relative w-[168px] h-[98px] flex items-center justify-center">
        <svg
          viewBox="0 0 160 94"
          className={`w-full h-full overflow-visible transition-transform duration-300 ease-out ${
            hovered ? 'scale-108' : ''
          }`}
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#043366" />
              <stop offset="55%" stopColor={color} />
              <stop offset="100%" stopColor="#38BDF8" />
            </linearGradient>

            <filter id={filterId} x="-35%" y="-35%" width="170%" height="170%">
              <feDropShadow
                dx="0"
                dy="3"
                stdDeviation={hovered ? '6' : '2.5'}
                floodColor={color}
                floodOpacity={hovered ? '0.52' : '0.22'}
              />
            </filter>
          </defs>

          {/* Soft Blue Halo behind active arc when hovered */}
          <path
            d={arcPath}
            fill="none"
            stroke={color}
            strokeWidth={hovered ? 21 : 13}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            opacity={hovered ? 0.16 : 0}
            className="transition-opacity duration-200"
          />

          {/* Background Track */}
          <path
            d={arcPath}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth={13}
            strokeLinecap="round"
          />

          {/* Animated Gradient Blue Filled Arc */}
          <path
            d={arcPath}
            fill="none"
            stroke={hovered ? `url(#${gradId})` : color}
            strokeWidth={hovered ? 14.5 : 13}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ filter: `url(#${filterId})` }}
          />

          {/* Leading Comet / Glowing Tip Orb while filling or hovered */}
          {(hovered || Math.abs(animatedPct - valuePct) > 0.2) && (
            <g>
              <circle
                cx={tipX}
                cy={tipY}
                r={8}
                fill="#38BDF8"
                opacity={0.3}
              />
              <circle
                cx={tipX}
                cy={tipY}
                r={4.8}
                fill="#FFFFFF"
                stroke={color}
                strokeWidth={2.8}
              />
            </g>
          )}

          {/* Threshold Target Tick Mark */}
          <line
            x1={tx1}
            y1={ty1}
            x2={tx2}
            y2={ty2}
            stroke="#043366"
            strokeWidth={hovered ? 3 : 2.2}
            strokeLinecap="round"
          />

          {hovered && (
            <text
              x={tx2 + 4}
              y={ty2 - 3}
              textAnchor="start"
              className="fill-[#043366] text-[9px] font-mono-num font-bold"
            >
              {clampedTarget}%
            </text>
          )}

          {/* Live Animated Centered Percentage */}
          <text
            x={cx}
            y={cy - 6}
            textAnchor="middle"
            className={`font-mono-num font-bold ${
              hovered ? 'text-[23px]' : 'text-[22px]'
            }`}
            fill={hovered ? '#043366' : color}
          >
            {formatPct(animatedPct)}
          </text>
        </svg>
      </div>

      <div className="mt-1 space-y-0.5">
        <div className="text-sm font-semibold text-slate-900 leading-tight transition-colors group-hover:text-[#043366]">
          {title}
        </div>
        <div className="text-xs text-slate-500 leading-tight">{subtitle}</div>
        <div className="text-xs font-mono-num font-semibold text-slate-800 pt-0.5">
          {metricText}
        </div>
        {secondaryMetricText && (
          <div className="text-[11px] font-mono-num font-medium text-slate-500 leading-tight">
            {secondaryMetricText}
          </div>
        )}
      </div>
    </div>
  );
};
