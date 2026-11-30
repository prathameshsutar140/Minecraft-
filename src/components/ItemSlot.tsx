import React from 'react';
import { ItemStack } from '../types/game';
import { ITEMS } from '../data/itemsAndBlocks';
import { getItemIconUrl } from '../engine/textures';

interface ItemSlotProps {
  stack: ItemStack | null;
  atlasCanvas: HTMLCanvasElement | null;
  selected?: boolean;
  size?: number;
  variant?: 'inventory' | 'hotbar';
  placeholder?: string;
  armorSilhouette?: 'helmet' | 'chestplate' | 'leggings' | 'boots';
  onMouseDown?: (e: React.MouseEvent) => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

const ArmorSilhouetteIcon: React.FC<{ kind: 'helmet' | 'chestplate' | 'leggings' | 'boots' }> = ({ kind }) => (
  <svg viewBox="0 0 16 16" className="w-[64%] h-[64%] opacity-40 pointer-events-none">
    {kind === 'helmet' && (
      <path d="M4 4h8v6h-2V8H6v2H4V4zm2 2v1h4V6H6z" fill="#3a3a3a" />
    )}
    {kind === 'chestplate' && (
      <path d="M2 3h4v2h4V3h4v5h-2v6H4V8H2V3z" fill="#3a3a3a" />
    )}
    {kind === 'leggings' && (
      <path d="M4 2h8v5h-1v7H8V8H8v6H5V7H4V2z" fill="#3a3a3a" />
    )}
    {kind === 'boots' && (
      <path d="M3 7h4v5h1v2H2v-3h1V7zm6 0h4v4h1v3H8v-2h1V7z" fill="#3a3a3a" />
    )}
  </svg>
);

export const ItemSlot: React.FC<ItemSlotProps> = ({
  stack,
  atlasCanvas,
  selected = false,
  size = 44,
  variant = 'inventory',
  placeholder,
  armorSilhouette,
  onMouseDown,
  onMouseEnter,
  onMouseLeave,
}) => {
  const def = stack ? ITEMS[stack.id] : null;
  const iconUrl = stack && atlasCanvas ? getItemIconUrl(stack.id, atlasCanvas) : null;
  const maxDur = def?.maxDurability;
  const durRatio =
    stack && maxDur && stack.durability !== undefined
      ? Math.max(0, Math.min(1, stack.durability / maxDur))
      : null;

  const titleText = def
    ? stack?.enchantment
      ? `${def.name} (${stack.enchantment.label} ${stack.enchantment.level})`
      : def.name
    : undefined;

  const slotClass = selected
    ? variant === 'hotbar'
      ? 'mc-hotbar-selected scale-[1.08] z-10'
      : 'bg-[#a0a0a0] border-2 border-[#ffffff] shadow-[inset_0_0_0_1px_#4a4a4a] z-10'
    : variant === 'hotbar'
      ? stack?.enchantment
        ? 'mc-hotbar-slot ring-1 ring-inset ring-[#c084fc]'
        : 'mc-hotbar-slot'
      : stack?.enchantment
        ? 'mc-slot ring-1 ring-inset ring-[#c084fc]'
        : 'mc-slot';

  return (
    <div
      onMouseDown={onMouseDown}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      style={{ width: size, height: size }}
      className={`relative flex items-center justify-center shrink-0 select-none ${slotClass}`}
      title={titleText}
    >
      {stack?.enchantment && (
        <div className="absolute inset-0 bg-[#a855f7]/20 pointer-events-none" />
      )}

      {!stack && armorSilhouette && <ArmorSilhouetteIcon kind={armorSilhouette} />}

      {!stack && !armorSilhouette && placeholder && (
        <span className="text-[10px] text-[#555555] font-mc pointer-events-none">
          {placeholder}
        </span>
      )}

      {stack && iconUrl && (
        <img
          src={iconUrl}
          alt={def?.name ?? stack.id}
          draggable={false}
          className="w-[74%] h-[74%] pixelated pointer-events-none"
        />
      )}

      {stack && stack.enchantment && (
        <span className="absolute top-0.5 left-0.5 text-[9px] leading-none font-bold text-[#e9d5ff] mc-text-shadow pointer-events-none">
          ✦
        </span>
      )}

      {stack && stack.count > 1 && (
        <span className="absolute bottom-0.5 right-1 text-[12px] leading-none font-bold text-white mc-text-shadow tabular-nums pointer-events-none">
          {stack.count}
        </span>
      )}

      {durRatio !== null && durRatio < 1 && (
        <div className="absolute bottom-1 left-1 right-1 h-1 bg-[#1e1e1e] pointer-events-none">
          <div
            className="h-full"
            style={{
              width: `${Math.round(durRatio * 100)}%`,
              backgroundColor:
                durRatio > 0.5 ? '#22c55e' : durRatio > 0.25 ? '#eab308' : '#ef4444',
            }}
          />
        </div>
      )}
    </div>
  );
};
