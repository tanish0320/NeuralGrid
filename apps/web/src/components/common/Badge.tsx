import React from 'react';

type BadgeType =
  | 'SYNTHETIC'
  | 'PUBLIC_SOURCE'
  | 'MODEL_PREDICTION'
  | 'PHYSICAL_HOST'
  | 'SIMULATED_ACTION'
  | 'CRITICAL'
  | 'HIGH'
  | 'MODERATE'
  | 'LOW';

interface BadgeProps {
  type: BadgeType;
  label?: string;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ type, label, className = '' }) => {
  const styles: Record<BadgeType, { bg: string; text: string; defaultLabel: string }> = {
    SYNTHETIC: {
      bg: 'bg-slate-100 border-slate-200',
      text: 'text-slate-600',
      defaultLabel: 'Synthetic',
    },
    PUBLIC_SOURCE: {
      bg: 'bg-blue-50 border-blue-200/80',
      text: 'text-blue-700',
      defaultLabel: 'Public Source',
    },
    MODEL_PREDICTION: {
      bg: 'bg-violet-50 border-violet-200/80',
      text: 'text-violet-700',
      defaultLabel: 'Model Prediction',
    },
    PHYSICAL_HOST: {
      bg: 'bg-emerald-50 border-emerald-200/80',
      text: 'text-emerald-700',
      defaultLabel: 'Physical Host',
    },
    SIMULATED_ACTION: {
      bg: 'bg-amber-50 border-amber-200/80',
      text: 'text-amber-700',
      defaultLabel: 'Simulated Action',
    },
    CRITICAL: {
      bg: 'bg-red-50 border-red-200',
      text: 'text-red-700',
      defaultLabel: 'Critical',
    },
    HIGH: {
      bg: 'bg-amber-50 border-amber-200',
      text: 'text-amber-700',
      defaultLabel: 'High',
    },
    MODERATE: {
      bg: 'bg-yellow-50 border-yellow-200',
      text: 'text-yellow-700',
      defaultLabel: 'Moderate',
    },
    LOW: {
      bg: 'bg-emerald-50 border-emerald-200',
      text: 'text-emerald-700',
      defaultLabel: 'Low',
    },
  };

  const style = styles[type] || styles.SYNTHETIC;

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${style.bg} ${style.text} ${className}`}
    >
      {label || style.defaultLabel}
    </span>
  );
};
