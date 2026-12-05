import React from 'react';

interface AvailabilityBadgeProps {
  status: 'Available' | 'Unavailable';
  availableCopies?: number;
  totalCopies?: number;
}

export const AvailabilityBadge: React.FC<AvailabilityBadgeProps> = ({
  status,
  availableCopies,
  totalCopies,
}) => {
  const isAvailable = status === 'Available';
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
        isAvailable
          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
          : 'bg-rose-50 text-rose-700 border border-rose-200'
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${isAvailable ? 'bg-emerald-500' : 'bg-rose-500'}`}
      />
      {typeof availableCopies === 'number' && typeof totalCopies === 'number'
        ? `${status} (${availableCopies}/${totalCopies})`
        : status}
    </span>
  );
};
