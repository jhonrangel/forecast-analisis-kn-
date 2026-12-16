import React, { useRef, useState } from 'react';

interface HoverCardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  active?: boolean;
  tilt?: boolean;
  onHoverChange?: (hovered: boolean) => void;
}

export const InteractiveCard: React.FC<HoverCardProps> = ({
  children,
  className = '',
  onClick,
  active = false,
  tilt = true,
  onHoverChange,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [hoverState, setHoverState] = useState<{
    x: number;
    y: number;
    rx: number;
    ry: number;
    visible: boolean;
  }>({
    x: 0,
    y: 0,
    rx: 0,
    ry: 0,
    visible: false,
  });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const nx = (x / rect.width - 0.5) * 2; // -1 to 1
    const ny = (y / rect.height - 0.5) * 2; // -1 to 1
    setHoverState({
      x,
      y,
      rx: tilt ? -ny * 1.4 : 0,
      ry: tilt ? nx * 1.4 : 0,
      visible: true,
    });
  };

  return (
    <div
      ref={cardRef}
      onClick={onClick}
      onMouseEnter={() => onHoverChange?.(true)}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => {
        onHoverChange?.(false);
        setHoverState((s) => ({ ...s, rx: 0, ry: 0, visible: false }));
      }}
      style={{
        transform: hoverState.visible
          ? `perspective(1000px) rotateX(${hoverState.rx.toFixed(2)}deg) rotateY(${hoverState.ry.toFixed(2)}deg) translateY(-2px)`
          : 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)',
      }}
      className={`group relative overflow-hidden bg-white rounded-xl border transition-[border-color,box-shadow,transform] duration-200 ease-out hover:shadow-[0_14px_34px_-12px_rgba(4,51,102,0.22)] ${
        active
          ? 'border-[#0099DA] ring-1 ring-[#0099DA]/30 shadow-sm'
          : 'border-slate-200 hover:border-[#0099DA]/70'
      } ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      {/* Dynamic cursor-tracking blue radial aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-px transition-opacity duration-200"
        style={{
          opacity: hoverState.visible ? 1 : 0,
          background: `radial-gradient(280px circle at ${hoverState.x}px ${hoverState.y}px, rgba(0, 153, 218, 0.11), rgba(4, 51, 102, 0.03) 45%, transparent 72%)`,
        }}
      />

      {/* Crisp top edge light shimmer on hover */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 right-0 h-[2px] transition-opacity duration-200"
        style={{
          opacity: hoverState.visible ? 1 : 0,
          background: `radial-gradient(180px circle at ${hoverState.x}px 0px, #0099DA, transparent 80%)`,
        }}
      />

      <div className="relative z-10">{children}</div>
    </div>
  );
};
