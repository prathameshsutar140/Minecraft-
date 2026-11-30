import React, { useEffect, useMemo, useState } from 'react';
import {
  ArmorSlotType,
  ChestState,
  EnchantmentData,
  FurnaceState,
  HudSnapshot,
  ItemId,
  ItemStack,
} from '../types/game';
import { CREATIVE_CATALOG, ITEMS } from '../data/itemsAndBlocks';
import { CRAFTING_RECIPES, CraftingRecipe, matchCraftingGrid } from '../data/recipes';
import { getItemIconUrl } from '../engine/textures';
import { ItemSlot } from './ItemSlot';
import { soundEngine } from '../engine/audio';

interface InventoryModalProps {
  hud: HudSnapshot;
  atlasCanvas: HTMLCanvasElement | null;
  onClose: () => void;
  onSetSlot: (zone: 'hotbar' | 'inventory' | 'armor', index: number, stack: ItemStack | null) => void;
  onUpdateFurnace: (posKey: string, state: FurnaceState) => void;
  onUpdateChest: (posKey: string, state: ChestState) => void;
  onGiveCreativeItem: (id: ItemId, count: number) => void;
  onEnchantItem: (
    zone: 'hotbar' | 'inventory',
    index: number,
    enchantment: EnchantmentData,
    xpCost: number
  ) => boolean;
}

type CreativeTab = 'all' | 'building' | 'nature' | 'combat' | 'items';

const ARMOR_TYPES: ArmorSlotType[] = ['helmet', 'chestplate', 'leggings', 'boots'];

function getCreativeTab(id: ItemId): CreativeTab {
  const def = ITEMS[id];
  if (!def) return 'items';
  if (
    def.toolCategory ||
    def.armorSlot ||
    id === 'bow' ||
    id === 'arrow' ||
    id === 'shield' ||
    id === 'mace' ||
    id === 'flint_and_steel'
  ) {
    return 'combat';
  }
  if (
    id.includes('leaves') ||
    id.includes('log') ||
    id.includes('grass') ||
    id.includes('sapling') ||
    id.includes('cactus') ||
    id.includes('dandelion') ||
    id.includes('poppy') ||
    id.includes('dirt') ||
    id.includes('sand') ||
    id.includes('gravel') ||
    id.includes('snow') ||
    id.includes('ice') ||
    id.includes('clay')
  ) {
    return 'nature';
  }
  if (def.blockId !== undefined) return 'building';
  return 'items';
}

const StevePaperdoll: React.FC<{
  armorSlots: (ItemStack | null)[];
  heldStack: ItemStack | null;
  atlasCanvas: HTMLCanvasElement | null;
  mousePos: { x: number; y: number };
}> = ({ armorSlots, heldStack, atlasCanvas, mousePos }) => {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
  const lookX =
    mousePos.x < 0 ? 0 : Math.max(-1.5, Math.min(1.5, ((mousePos.x - vw * 0.5) / vw) * 4));
  const lookY =
    mousePos.y < 0 ? 0 : Math.max(-1, Math.min(1, ((mousePos.y - vh * 0.45) / vh) * 3));

  const helmetId = armorSlots[0]?.id;
  const chestId = armorSlots[1]?.id;
  const legsId = armorSlots[2]?.id;
  const bootsId = armorSlots[3]?.id;

  const armorTint = (id?: ItemId) =>
    id?.startsWith('diamond_') ? '#38bdf8' : id?.startsWith('iron_') ? '#d4d4d8' : null;
  const armorShade = (id?: ItemId) =>
    id?.startsWith('diamond_') ? '#0284c7' : id?.startsWith('iron_') ? '#71717a' : null;

  const heldUrl = heldStack && atlasCanvas ? getItemIconUrl(heldStack.id, atlasCanvas) : null;

  return (
    <div className="relative w-[78px] sm:w-[92px] h-[142px] sm:h-[168px] bg-[#000000] border-2 border-[#373737] shadow-[inset_0_0_0_1px_#141414] flex items-center justify-center overflow-hidden shrink-0">
      <svg viewBox="0 0 32 56" className="w-[68px] sm:w-[78px] h-[126px] sm:h-[146px]">
        {/* Subtle ground shadow */}
        <ellipse cx="16" cy="52" rx="9" ry="2.2" fill="#18181b" />

        {/* Legs */}
        <rect x="11" y="34" width="5" height="16" fill="#2e2d7d" />
        <rect x="16" y="34" width="5" height="16" fill="#27266b" />
        {/* Boots base */}
        <rect x="11" y="47" width="5" height="3" fill="#44403c" />
        <rect x="16" y="47" width="5" height="3" fill="#3b3733" />

        {/* Equipped Leggings */}
        {legsId && (
          <>
            <rect x="11" y="34" width="10" height="4" fill={armorTint(legsId)!} />
            <rect x="11" y="37" width="4.5" height="9" fill={armorTint(legsId)!} />
            <rect x="16.5" y="37" width="4.5" height="9" fill={armorShade(legsId)!} />
          </>
        )}

        {/* Equipped Boots */}
        {bootsId && (
          <>
            <rect x="10.5" y="46" width="5" height="4.5" fill={armorTint(bootsId)!} />
            <rect x="16.5" y="46" width="5" height="4.5" fill={armorShade(bootsId)!} />
          </>
        )}

        {/* Torso (Teal Shirt + Collar) */}
        <rect x="11" y="18" width="10" height="16" fill="#0d9488" />
        <rect x="14" y="18" width="4" height="2" fill="#9a684b" />
        <rect x="11" y="32" width="10" height="2" fill="#0f766e" />

        {/* Left & Right Arms */}
        <rect x="6" y="18" width="5" height="5" fill="#0d9488" />
        <rect x="6" y="23" width="5" height="12" fill="#c6916d" />
        <rect x="21" y="18" width="5" height="5" fill="#0f766e" />
        <rect x="21" y="23" width="5" height="12" fill="#b7805c" />

        {/* Equipped Chestplate */}
        {chestId && (
          <>
            <rect x="10.5" y="18" width="11" height="15" fill={armorTint(chestId)!} />
            <rect x="13" y="18" width="6" height="3" fill={armorShade(chestId)!} />
            <rect x="5.5" y="18" width="5" height="6" fill={armorTint(chestId)!} />
            <rect x="21.5" y="18" width="5" height="6" fill={armorShade(chestId)!} />
          </>
        )}

        {/* Steve Head */}
        <rect x="10" y="5" width="12" height="12" fill="#c6916d" />
        {/* Hair */}
        <rect x="10" y="4.5" width="12" height="3.5" fill="#3a2315" />
        <rect x="10" y="7" width="2" height="2" fill="#3a2315" />
        <rect x="20" y="7" width="2" height="2" fill="#3a2315" />
        {/* Eyes (following cursor) */}
        <g transform={`translate(${lookX * 0.45}, ${lookY * 0.4})`}>
          <rect x="12" y="10" width="2.2" height="1.8" fill="#ffffff" />
          <rect x="13" y="10" width="1.2" height="1.8" fill="#4f46e5" />
          <rect x="17.8" y="10" width="2.2" height="1.8" fill="#ffffff" />
          <rect x="17.8" y="10" width="1.2" height="1.8" fill="#4f46e5" />
        </g>
        {/* Nose & Goatee */}
        <rect x="15" y="11.8" width="2" height="1.5" fill="#9c6647" />
        <rect x="14" y="14" width="4" height="2" fill="#452715" />
        <rect x="15" y="14" width="2" height="1" fill="#824d36" />

        {/* Equipped Helmet */}
        {helmetId && (
          <>
            <rect x="9.3" y="4" width="13.4" height="5" fill={armorTint(helmetId)!} />
            <rect x="9.3" y="8" width="2" height="5" fill={armorShade(helmetId)!} />
            <rect x="20.7" y="8" width="2" height="5" fill={armorShade(helmetId)!} />
            <rect x="15" y="7" width="2" height="3" fill={armorTint(helmetId)!} />
          </>
        )}
      </svg>

      {heldUrl && (
        <img
          src={heldUrl}
          alt={heldStack?.id}
          className="absolute right-1.5 bottom-7 w-6 h-6 pixelated pointer-events-none drop-shadow-[1px_1px_0_#000]"
        />
      )}
    </div>
  );
};

export const InventoryModal: React.FC<InventoryModalProps> = ({
  hud,
  atlasCanvas,
  onClose,
  onSetSlot,
  onUpdateFurnace,
  onUpdateChest,
  onGiveCreativeItem,
  onEnchantItem,
}) => {
  const [cursor, setCursor] = useState<ItemStack | null>(null);
  const [craftGrid, setCraftGrid] = useState<(ItemStack | null)[]>(() => new Array(9).fill(null));
  const [showRecipeBook, setShowRecipeBook] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [splitHalfMode, setSplitHalfMode] = useState(false);
  const [enchantTarget, setEnchantTarget] = useState<{ zone: 'hotbar' | 'inventory'; index: number } | null>(null);
  const [creativeSearch, setCreativeSearch] = useState('');
  const [creativeTab, setCreativeTab] = useState<CreativeTab>('all');
  const [mousePos, setMousePos] = useState({ x: -999, y: -999 });
  const [slotSize, setSlotSize] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 460 ? 34 : 42
  );

  useEffect(() => {
    const onResize = () => {
      setSlotSize(window.innerWidth < 460 ? 34 : 42);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const is3x3 = hud.activeContainer === 'crafting_table';
  const gridSize: 2 | 3 = is3x3 ? 3 : 2;
  const activePosKey = hud.activeBlockPos
    ? `${hud.activeBlockPos.x},${hud.activeBlockPos.y},${hud.activeBlockPos.z}`
    : '';

  const activeCraftSlice = useMemo(() => {
    if (gridSize === 3) return craftGrid;
    return [craftGrid[0], craftGrid[1], craftGrid[3], craftGrid[4]];
  }, [craftGrid, gridSize]);

  const matchedRecipe = useMemo(
    () => matchCraftingGrid(activeCraftSlice, gridSize),
    [activeCraftSlice, gridSize]
  );

  const handleClose = () => {
    for (let i = 0; i < craftGrid.length; i++) {
      const s = craftGrid[i];
      if (s) onGiveCreativeItem(s.id, s.count);
    }
    if (cursor) onGiveCreativeItem(cursor.id, cursor.count);
    setCraftGrid(new Array(9).fill(null));
    setCursor(null);
    onClose();
  };

  const handleSlotClick = (
    e: React.MouseEvent,
    getSlot: () => ItemStack | null,
    setSlot: (next: ItemStack | null) => void,
    validator?: (stack: ItemStack) => boolean
  ) => {
    e.preventDefault();
    const current = getSlot();
    const isRight = e.button === 2 || splitHalfMode;

    if (!cursor) {
      if (!current) return;
      soundEngine.playClick();
      if (isRight && current.count > 1) {
        const half = Math.ceil(current.count / 2);
        setCursor({ ...current, count: half });
        setSlot({ ...current, count: current.count - half });
      } else {
        setCursor({ ...current });
        setSlot(null);
      }
      return;
    }

    if (validator && !validator(cursor)) return;
    soundEngine.playClick();

    if (!current) {
      if (isRight) {
        setSlot({ ...cursor, count: 1 });
        if (cursor.count <= 1) setCursor(null);
        else setCursor({ ...cursor, count: cursor.count - 1 });
      } else {
        setSlot({ ...cursor });
        setCursor(null);
      }
      return;
    }

    const maxStack = ITEMS[current.id]?.stackSize ?? 64;
    if (current.id === cursor.id && maxStack > 1 && current.count < maxStack) {
      if (isRight) {
        setSlot({ ...current, count: current.count + 1 });
        if (cursor.count <= 1) setCursor(null);
        else setCursor({ ...cursor, count: cursor.count - 1 });
      } else {
        const transfer = Math.min(cursor.count, maxStack - current.count);
        setSlot({ ...current, count: current.count + transfer });
        if (cursor.count - transfer <= 0) setCursor(null);
        else setCursor({ ...cursor, count: cursor.count - transfer });
      }
      return;
    }

    setSlot({ ...cursor });
    setCursor({ ...current });
  };

  const craftOne = () => {
    if (!matchedRecipe) return;
    const resDef = ITEMS[matchedRecipe.result.id];
    const resStack: ItemStack = {
      id: matchedRecipe.result.id,
      count: matchedRecipe.result.count,
      durability: resDef?.maxDurability,
    };

    if (cursor) {
      if (cursor.id !== resStack.id || cursor.count + resStack.count > (resDef?.stackSize ?? 64)) return;
      setCursor({ ...cursor, count: cursor.count + resStack.count });
    } else {
      setCursor(resStack);
    }

    soundEngine.playClick();
    const next = [...craftGrid];
    const indices = gridSize === 3 ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : [0, 1, 3, 4];
    for (const idx of indices) {
      const s = next[idx];
      if (s) {
        if (s.count <= 1) next[idx] = null;
        else next[idx] = { ...s, count: s.count - 1 };
      }
    }
    setCraftGrid(next);
  };

  const ownedCounts = useMemo(() => {
    const counts = new Map<ItemId, number>();
    for (const s of [...hud.hotbar, ...hud.inventory]) {
      if (s) counts.set(s.id, (counts.get(s.id) ?? 0) + s.count);
    }
    return counts;
  }, [hud.hotbar, hud.inventory]);

  const canCraftRecipe = (r: CraftingRecipe): boolean => {
    if (!is3x3 && r.pattern && (r.pattern.length > 2 || r.pattern[0].length > 2)) return false;
    const req = new Map<ItemId, number>();
    if (r.ingredients) {
      for (const id of r.ingredients) req.set(id, (req.get(id) ?? 0) + 1);
    } else if (r.pattern && r.key) {
      for (const row of r.pattern) {
        for (const ch of row) {
          if (ch === ' ') continue;
          const k = r.key[ch];
          const chosen = Array.isArray(k)
            ? k.find((opt) => (ownedCounts.get(opt) ?? 0) > 0) ?? k[0]
            : k;
          req.set(chosen, (req.get(chosen) ?? 0) + 1);
        }
      }
    }
    for (const [id, need] of req) {
      if ((ownedCounts.get(id) ?? 0) < need) return false;
    }
    return true;
  };

  const quickCraftFromBook = (r: CraftingRecipe) => {
    if (!canCraftRecipe(r)) return;
    const consumed = new Map<ItemId, number>();
    const needList: ItemId[] = [];
    if (r.ingredients) {
      needList.push(...r.ingredients);
    } else if (r.pattern && r.key) {
      for (const row of r.pattern) {
        for (const ch of row) {
          if (ch === ' ') continue;
          const k = r.key[ch];
          const chosen = Array.isArray(k)
            ? k.find((opt) => (ownedCounts.get(opt) ?? 0) - (consumed.get(opt) ?? 0) > 0) ?? k[0]
            : k;
          needList.push(chosen);
          consumed.set(chosen, (consumed.get(chosen) ?? 0) + 1);
        }
      }
    }

    const tempHotbar = hud.hotbar.map((s) => (s ? { ...s } : null));
    const tempInv = hud.inventory.map((s) => (s ? { ...s } : null));
    for (const id of needList) {
      let took = false;
      for (let i = 0; i < tempInv.length && !took; i++) {
        const s = tempInv[i];
        if (s && s.id === id) {
          s.count -= 1;
          if (s.count <= 0) tempInv[i] = null;
          onSetSlot('inventory', i, tempInv[i]);
          took = true;
        }
      }
      for (let i = 0; i < tempHotbar.length && !took; i++) {
        const s = tempHotbar[i];
        if (s && s.id === id) {
          s.count -= 1;
          if (s.count <= 0) tempHotbar[i] = null;
          onSetSlot('hotbar', i, tempHotbar[i]);
          took = true;
        }
      }
    }

    soundEngine.playClick();
    onGiveCreativeItem(r.result.id, r.result.count);
  };

  const filteredCreative = useMemo(() => {
    const q = creativeSearch.trim().toLowerCase();
    return CREATIVE_CATALOG.filter((id) => {
      if (creativeTab !== 'all' && getCreativeTab(id) !== creativeTab) return false;
      if (q && !(ITEMS[id]?.name.toLowerCase().includes(q))) return false;
      return true;
    });
  }, [creativeSearch, creativeTab]);

  const furnace = hud.furnaceState;
  const chest = hud.chestState;

  const selectedEnchantStack = enchantTarget
    ? enchantTarget.zone === 'hotbar'
      ? hud.hotbar[enchantTarget.index]
      : hud.inventory[enchantTarget.index]
    : null;

  const enchantOptions = useMemo((): { enchantment: EnchantmentData; xpCost: number }[] => {
    if (!selectedEnchantStack) return [];
    const def = ITEMS[selectedEnchantStack.id];
    if (!def) return [];
    if (def.toolCategory === 'sword') {
      return [
        { enchantment: { id: 'sharpness', label: 'Sharpness', level: 1 }, xpCost: 1 },
        { enchantment: { id: 'sharpness', label: 'Sharpness', level: 2 }, xpCost: 2 },
        { enchantment: { id: 'unbreaking', label: 'Unbreaking', level: 2 }, xpCost: 3 },
      ];
    }
    if (def.toolCategory && def.toolCategory !== 'none') {
      return [
        { enchantment: { id: 'efficiency', label: 'Efficiency', level: 1 }, xpCost: 1 },
        { enchantment: { id: 'efficiency', label: 'Efficiency', level: 2 }, xpCost: 2 },
        { enchantment: { id: 'unbreaking', label: 'Unbreaking', level: 2 }, xpCost: 3 },
      ];
    }
    if (def.armorSlot) {
      return [
        { enchantment: { id: 'protection', label: 'Protection', level: 1 }, xpCost: 1 },
        { enchantment: { id: 'protection', label: 'Protection', level: 2 }, xpCost: 2 },
        { enchantment: { id: 'unbreaking', label: 'Unbreaking', level: 2 }, xpCost: 3 },
      ];
    }
    return [];
  }, [selectedEnchantStack]);

  const burnRatio =
    furnace && furnace.maxBurnTime > 0
      ? Math.max(0, Math.min(1, furnace.burnTime / furnace.maxBurnTime))
      : 0;
  const cookRatio =
    furnace && furnace.maxCookTime > 0
      ? Math.max(0, Math.min(1, furnace.cookTime / furnace.maxCookTime))
      : 0;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-2 sm:p-4 overflow-y-auto"
      onMouseMove={(e) => setMousePos({ x: e.clientX, y: e.clientY })}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="flex flex-col md:flex-row items-center md:items-start gap-3 max-w-[98vw] max-h-[94vh] overflow-y-auto">
        {/* Java Recipe Book Drawer */}
        {(hud.activeContainer === 'inventory' || hud.activeContainer === 'crafting_table') && showRecipeBook && (
          <div className="mc-panel w-full max-w-[330px] md:w-[248px] p-3 text-[#1f1f1f] flex flex-col gap-2 max-h-[210px] md:max-h-[450px]">
            <div className="flex items-center justify-between border-b border-[#808080] pb-1.5">
              <span className="text-xs font-bold">Recipe Book</span>
              <span className="text-[10px] text-[#444]">Click to Craft</span>
            </div>
            <div className="grid grid-cols-6 md:grid-cols-4 gap-1 overflow-y-auto pr-1">
              {CRAFTING_RECIPES.filter((r) => is3x3 || !r.pattern || (r.pattern.length <= 2 && r.pattern[0].length <= 2)).map(
                (r) => {
                  const craftable = canCraftRecipe(r);
                  const icon = atlasCanvas ? getItemIconUrl(r.result.id, atlasCanvas) : '';
                  return (
                    <button
                      key={r.id}
                      onClick={() => quickCraftFromBook(r)}
                      disabled={!craftable}
                      title={`${ITEMS[r.result.id]?.name} x${r.result.count}`}
                      className={`h-10 md:h-11 flex items-center justify-center relative border cursor-pointer ${
                        craftable
                          ? 'bg-[#6e9150] border-[#d5f5b3] hover:bg-[#82ab5e]'
                          : 'bg-[#7b7b7b] border-[#525252] opacity-55 cursor-not-allowed'
                      }`}
                    >
                      {icon && <img src={icon} alt={r.id} className="w-7 h-7 pixelated" />}
                      {r.result.count > 1 && (
                        <span className="absolute bottom-0.5 right-1 text-[10px] text-white mc-text-shadow">
                          {r.result.count}
                        </span>
                      )}
                    </button>
                  );
                }
              )}
            </div>
          </div>
        )}

        {/* Main Java Container Panel */}
        <div className="mc-panel p-3 sm:p-4 text-[#404040] flex flex-col gap-2.5 sm:gap-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-xs sm:text-sm font-bold text-[#383838]">
              {hud.activeContainer === 'crafting_table'
                ? 'Crafting'
                : hud.activeContainer === 'furnace'
                  ? 'Furnace'
                  : hud.activeContainer === 'chest'
                    ? 'Chest'
                    : hud.activeContainer === 'enchanting'
                      ? 'Enchant'
                      : hud.activeContainer === 'creative'
                        ? 'Creative Inventory'
                        : 'Crafting'}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setSplitHalfMode((v) => !v)}
                className={`mc-button px-2 py-1 text-[10px] cursor-pointer ${
                  splitHalfMode ? 'ring-2 ring-[#ffffa0]' : ''
                }`}
                title="Touch helper: Split/Place 1 item on tap"
              >
                {splitHalfMode ? 'Split: ON' : 'Split'}
              </button>
              {(hud.activeContainer === 'inventory' || hud.activeContainer === 'crafting_table') && (
                <button
                  onClick={() => setShowRecipeBook((v) => !v)}
                  className="mc-button px-2 py-1 text-[10px] flex items-center gap-1 cursor-pointer"
                  title="Toggle Recipe Book"
                >
                  <svg viewBox="0 0 12 12" className="w-3.5 h-3.5">
                    <rect x="2" y="1" width="8" height="10" fill="#2f6f24" stroke="#183b12" strokeWidth="1" />
                    <rect x="3" y="2" width="6" height="8" fill="#4f9d3a" />
                    <rect x="2" y="2" width="1" height="8" fill="#d97706" />
                  </svg>
                  <span>Recipes</span>
                </button>
              )}
              <button onClick={handleClose} className="mc-button px-2.5 py-1 text-[10px] cursor-pointer">
                ✕
              </button>
            </div>
          </div>

          {/* Java Enchanting Table Parchment UI */}
          {hud.activeContainer === 'enchanting' && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-[#9f9f9f] p-2.5 border-2 border-[#555555]">
              <div className="flex flex-col items-center gap-1">
                <ItemSlot
                  stack={selectedEnchantStack}
                  atlasCanvas={atlasCanvas}
                  size={48}
                  placeholder="Gear"
                />
                <span className="text-[10px] font-bold text-[#2f4f15]">
                  XP Lv: {hud.xpLevel}
                </span>
              </div>

              <div className="flex-1 flex flex-col gap-1.5 w-full">
                {!selectedEnchantStack ? (
                  <p className="text-[11px] text-[#2c2c2c] text-center">
                    Select a tool, weapon, or armor piece below to enchant.
                  </p>
                ) : enchantOptions.length === 0 ? (
                  <p className="text-[11px] text-[#7f1d1d] text-center">
                    This item cannot be enchanted.
                  </p>
                ) : (
                  enchantOptions.map((opt, idx) => {
                    const affordable = hud.gameMode === 'creative' || hud.xpLevel >= opt.xpCost;
                    return (
                      <button
                        key={idx}
                        disabled={!affordable}
                        onClick={() => {
                          if (!enchantTarget) return;
                          onEnchantItem(enchantTarget.zone, enchantTarget.index, opt.enchantment, opt.xpCost);
                        }}
                        className="mc-enchant-btn px-3 py-1.5 text-xs flex items-center justify-between cursor-pointer"
                      >
                        <span>✦ {opt.enchantment.label} {opt.enchantment.level}</span>
                        <span className="text-[#80ff20] font-mc-mono font-bold">
                          {hud.gameMode === 'creative' ? 'FREE' : `${opt.xpCost}`}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Java Creative Inventory with Category Tabs */}
          {hud.activeContainer === 'creative' && (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ['all', 'All'],
                    ['building', 'Blocks'],
                    ['nature', 'Nature'],
                    ['combat', 'Combat'],
                    ['items', 'Items'],
                  ] as [CreativeTab, string][]
                ).map(([tabKey, label]) => (
                  <button
                    key={tabKey}
                    onClick={() => setCreativeTab(tabKey)}
                    className={`px-2 py-1 text-[10px] font-bold border cursor-pointer ${
                      creativeTab === tabKey
                        ? 'bg-[#c6c6c6] border-t-white border-l-white border-r-[#555] border-b-[#c6c6c6] text-[#1f1f1f]'
                        : 'bg-[#8b8b8b] border-[#555] text-[#222] hover:bg-[#a0a0a0]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={creativeSearch}
                onChange={(e) => setCreativeSearch(e.target.value)}
                placeholder="Search Items"
                className="bg-[#000000] text-white px-2.5 py-1.5 text-xs border-2 border-[#a0a0a0] focus:outline-none focus:border-white"
              />
              <div className="grid grid-cols-9 gap-1 max-h-[200px] sm:max-h-[220px] overflow-y-auto p-1 bg-[#8b8b8b]/40">
                {filteredCreative.map((id) => (
                  <ItemSlot
                    key={id}
                    stack={{ id, count: 1 }}
                    atlasCanvas={atlasCanvas}
                    size={slotSize}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      const def = ITEMS[id];
                      const amt = e.shiftKey || e.button === 2 || splitHalfMode ? def.stackSize : 1;
                      soundEngine.playClick();
                      setCursor({ id, count: amt, durability: def.maxDurability });
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Authentic Java Survival Inventory (Armor + Live Steve Paperdoll + 2x2 Crafting) */}
          {hud.activeContainer === 'inventory' && (
            <div className="flex items-center justify-between gap-3 sm:gap-5 px-0.5">
              <div className="flex items-center gap-1.5 sm:gap-2">
                {/* 4 Armor Slots with Java Silhouettes */}
                <div className="flex flex-col gap-1">
                  {ARMOR_TYPES.map((slotType, idx) => (
                    <ItemSlot
                      key={slotType}
                      stack={hud.armorSlots[idx]}
                      atlasCanvas={atlasCanvas}
                      size={slotSize < 38 ? 34 : 40}
                      armorSilhouette={slotType}
                      onMouseDown={(e) =>
                        handleSlotClick(
                          e,
                          () => hud.armorSlots[idx],
                          (next) => onSetSlot('armor', idx, next),
                          (s) => ITEMS[s.id]?.armorSlot === slotType
                        )
                      }
                    />
                  ))}
                </div>

                {/* Live Interactive Steve Paperdoll Preview */}
                <StevePaperdoll
                  armorSlots={hud.armorSlots}
                  heldStack={hud.hotbar[hud.selectedHotbar]}
                  atlasCanvas={atlasCanvas}
                  mousePos={mousePos}
                />
              </div>

              {/* 2x2 Crafting Grid -> Result */}
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="grid grid-cols-2 gap-1">
                  {[0, 1, 3, 4].map((gridIdx) => (
                    <ItemSlot
                      key={gridIdx}
                      stack={craftGrid[gridIdx]}
                      atlasCanvas={atlasCanvas}
                      size={slotSize < 38 ? 36 : 42}
                      onMouseDown={(e) =>
                        handleSlotClick(
                          e,
                          () => craftGrid[gridIdx],
                          (next) => {
                            const copy = [...craftGrid];
                            copy[gridIdx] = next;
                            setCraftGrid(copy);
                          }
                        )
                      }
                    />
                  ))}
                </div>
                <svg viewBox="0 0 20 14" className="w-5 h-4 shrink-0">
                  <path d="M1 5h11V2l7 5-7 5V9H1V5z" fill="#8b8b8b" stroke="#4a4a4a" strokeWidth="1" />
                </svg>
                <ItemSlot
                  stack={
                    matchedRecipe
                      ? { id: matchedRecipe.result.id, count: matchedRecipe.result.count }
                      : null
                  }
                  atlasCanvas={atlasCanvas}
                  size={slotSize < 38 ? 38 : 44}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    craftOne();
                  }}
                />
              </div>
            </div>
          )}

          {/* 3x3 Crafting Table */}
          {hud.activeContainer === 'crafting_table' && (
            <div className="flex items-center justify-center gap-4 py-1">
              <div className="grid grid-cols-3 gap-1">
                {craftGrid.map((s, idx) => (
                  <ItemSlot
                    key={idx}
                    stack={s}
                    atlasCanvas={atlasCanvas}
                    size={44}
                    onMouseDown={(e) =>
                      handleSlotClick(
                        e,
                        () => craftGrid[idx],
                        (next) => {
                          const copy = [...craftGrid];
                          copy[idx] = next;
                          setCraftGrid(copy);
                        }
                      )
                    }
                  />
                ))}
              </div>
              <svg viewBox="0 0 22 15" className="w-6 h-4 shrink-0">
                <path d="M1 5h13V1l7 6.5L14 14v-4H1V5z" fill="#8b8b8b" stroke="#4a4a4a" strokeWidth="1" />
              </svg>
              <ItemSlot
                stack={
                  matchedRecipe
                    ? { id: matchedRecipe.result.id, count: matchedRecipe.result.count }
                    : null
                }
                atlasCanvas={atlasCanvas}
                size={48}
                onMouseDown={(e) => {
                  e.preventDefault();
                  craftOne();
                }}
              />
            </div>
          )}

          {/* Java Furnace UI with Pixel Flame & Arrow */}
          {hud.activeContainer === 'furnace' && furnace && (
            <div className="flex items-center justify-center gap-5 py-2">
              <div className="flex flex-col items-center gap-2">
                <ItemSlot
                  stack={furnace.input}
                  atlasCanvas={atlasCanvas}
                  size={44}
                  placeholder="Ore"
                  onMouseDown={(e) =>
                    handleSlotClick(
                      e,
                      () => furnace.input,
                      (next) => onUpdateFurnace(activePosKey, { ...furnace, input: next })
                    )
                  }
                />
                {/* 14x14 Pixel Flame Indicator */}
                <svg viewBox="0 0 14 14" className="w-7 h-7">
                  <defs>
                    <clipPath id="furnace-flame-clip">
                      <rect x="0" y={14 - Math.round(burnRatio * 14)} width="14" height={Math.round(burnRatio * 14)} />
                    </clipPath>
                  </defs>
                  <path
                    d="M6 1h2v2h1v2h2v3h1v4H2V8h1V5h2V3h1V1z"
                    fill="#525252"
                  />
                  <path
                    d="M6 1h2v2h1v2h2v3h1v4H2V8h1V5h2V3h1V1z"
                    fill="#f97316"
                    clipPath="url(#furnace-flame-clip)"
                  />
                  <path
                    d="M6 5h2v3h2v4H4V8h2V5z"
                    fill="#fde047"
                    clipPath="url(#furnace-flame-clip)"
                  />
                </svg>
                <ItemSlot
                  stack={furnace.fuel}
                  atlasCanvas={atlasCanvas}
                  size={44}
                  placeholder="Fuel"
                  onMouseDown={(e) =>
                    handleSlotClick(
                      e,
                      () => furnace.fuel,
                      (next) => onUpdateFurnace(activePosKey, { ...furnace, fuel: next }),
                      (s) => (ITEMS[s.id]?.fuelTicks ?? 0) > 0
                    )
                  }
                />
              </div>

              {/* 22x15 Pixel Smelting Progress Arrow */}
              <svg viewBox="0 0 22 15" className="w-12 h-8">
                <defs>
                  <clipPath id="furnace-arrow-clip">
                    <rect x="0" y="0" width={Math.round(cookRatio * 22)} height="15" />
                  </clipPath>
                </defs>
                <path d="M1 5h13V1l7 6.5L14 14v-4H1V5z" fill="#808080" />
                <path
                  d="M1 5h13V1l7 6.5L14 14v-4H1V5z"
                  fill="#ffffff"
                  clipPath="url(#furnace-arrow-clip)"
                />
              </svg>

              <ItemSlot
                stack={furnace.output}
                atlasCanvas={atlasCanvas}
                size={48}
                placeholder="Out"
                onMouseDown={(e) =>
                  handleSlotClick(
                    e,
                    () => furnace.output,
                    (next) => onUpdateFurnace(activePosKey, { ...furnace, output: next }),
                    () => false
                  )
                }
              />
            </div>
          )}

          {/* Chest 27-slot UI */}
          {hud.activeContainer === 'chest' && chest && (
            <div className="grid grid-cols-9 gap-1">
              {chest.slots.map((s, idx) => (
                <ItemSlot
                  key={idx}
                  stack={s}
                  atlasCanvas={atlasCanvas}
                  size={slotSize}
                  onMouseDown={(e) =>
                    handleSlotClick(
                      e,
                      () => chest.slots[idx],
                      (next) => {
                        const copy = [...chest.slots];
                        copy[idx] = next;
                        onUpdateChest(activePosKey, { slots: copy });
                      }
                    )
                  }
                />
              ))}
            </div>
          )}

          {/* Player Main 27-slot Inventory */}
          {hud.activeContainer !== 'creative' && (
            <div className="flex flex-col gap-1 border-t border-[#7c7c7c] pt-2">
              <span className="text-[10px] font-bold text-[#444]">Inventory</span>
              <div className="grid grid-cols-9 gap-1">
                {hud.inventory.map((s, idx) => (
                  <ItemSlot
                    key={idx}
                    stack={s}
                    atlasCanvas={atlasCanvas}
                    size={slotSize}
                    selected={
                      hud.activeContainer === 'enchanting' &&
                      enchantTarget?.zone === 'inventory' &&
                      enchantTarget.index === idx
                    }
                    onMouseDown={(e) => {
                      if (hud.activeContainer === 'enchanting') {
                        e.preventDefault();
                        if (s) setEnchantTarget({ zone: 'inventory', index: idx });
                        return;
                      }
                      handleSlotClick(
                        e,
                        () => hud.inventory[idx],
                        (next) => onSetSlot('inventory', idx, next)
                      );
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Player 9-slot Hotbar */}
          <div className="grid grid-cols-9 gap-1 pt-1 border-t border-[#5c5c5c]">
            {hud.hotbar.map((s, idx) => (
              <ItemSlot
                key={idx}
                stack={s}
                atlasCanvas={atlasCanvas}
                size={slotSize}
                selected={
                  hud.activeContainer === 'enchanting' &&
                  enchantTarget?.zone === 'hotbar' &&
                  enchantTarget.index === idx
                }
                onMouseDown={(e) => {
                  if (hud.activeContainer === 'enchanting') {
                    e.preventDefault();
                    if (s) setEnchantTarget({ zone: 'hotbar', index: idx });
                    return;
                  }
                  handleSlotClick(
                    e,
                    () => hud.hotbar[idx],
                    (next) => onSetSlot('hotbar', idx, next)
                  );
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Floating Cursor Item Stack */}
      {cursor && atlasCanvas && (
        <div
          className="fixed z-50 pointer-events-none"
          style={{ left: mousePos.x - 16, top: mousePos.y - 16 }}
        >
          <img
            src={getItemIconUrl(cursor.id, atlasCanvas)}
            alt={cursor.id}
            className="w-8 h-8 pixelated"
          />
          {cursor.count > 1 && (
            <span className="absolute -bottom-1 -right-1 text-xs font-bold text-white mc-text-shadow tabular-nums">
              {cursor.count}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
