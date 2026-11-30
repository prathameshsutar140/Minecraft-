import React, { useEffect, useRef, useState } from 'react';
import { AdvancementToast, ChatMessage, GameOptions, HudSnapshot } from '../types/game';
import { ITEMS } from '../data/itemsAndBlocks';
import { ItemSlot } from './ItemSlot';

interface HudOverlayProps {
  hud: HudSnapshot;
  atlasCanvas: HTMLCanvasElement | null;
  pointerLocked: boolean;
  showDebug: boolean;
  chatMessages: ChatMessage[];
  chatOpen: boolean;
  advancementToast: AdvancementToast | null;
  touchControlsMode: GameOptions['touchControls'];
  onCloseChat: () => void;
  onSendChat: (text: string) => void;
  onRequestLock: () => void;
  onSelectHotbar: (idx: number) => void;
  onToggleMute: () => void;
  muted: boolean;
  onOpenInventory: () => void;
  onPauseGame: () => void;
  onOpenChat: () => void;
  onToggleDebug: () => void;
  onToggleCamera: () => void;
  onTouchMove: (fwd: number, strafe: number) => void;
  onTouchAction: (action: 'jump' | 'sneak' | 'mine', pressed: boolean) => void;
  onTouchPlaceOrUse: () => void;
  onLookDelta: (dx: number, dy: number) => void;
  onToggleSprint: () => void;
  onToggleSneak: () => void;
}

const HeartIcon: React.FC<{ state: 'full' | 'half' | 'empty'; hardcore?: boolean }> = ({
  state,
  hardcore,
}) => (
  <svg viewBox="0 0 9 9" className="w-[15px] h-[15px] sm:w-[18px] sm:h-[18px]">
    {/* Java 9x9 Heart Outline + Empty Container */}
    <path d="M2 0h2v1h1V0h2v1h1v1h1v3H8v1H7v1H6v1H5v1H4V8H3V7H2V6H1V5H0V2h1V1h1V0z" fill="#000000" />
    <path d="M2 1h2v1h1V1h2v1h1v3H7v1H6v1H5v1H4V7H3V6H2V5H1V2h1V1z" fill="#2b0b0b" />
    {state !== 'empty' && (
      <>
        <path
          d={
            state === 'full'
              ? 'M2 1h2v1h1V1h2v1h1v3H7v1H6v1H5v1H4V7H3V6H2V5H1V2h1V1z'
              : 'M2 1h2v1h1v5H4V7H3V6H2V5H1V2h1V1z'
          }
          fill="#ff1313"
        />
        {/* Lower shading bevel */}
        <path
          d={
            state === 'full'
              ? 'M1 4h1v1h1v1h1v1h1V6h1V5h1V4h1v1H7v1H6v1H5v1H4V7H3V6H2V5H1V4z'
              : 'M1 4h1v1h1v1h1v1h1V6H4V5H2V4H1z'
          }
          fill="#bb0a0a"
        />
        {/* Pixel specular glint */}
        <rect x="2" y="2" width="1" height="1" fill="#ffc8c8" />
        <rect x="2" y="3" width="1" height="1" fill="#ff7373" />
      </>
    )}
    {hardcore && state !== 'empty' && (
      <>
        <rect x="2" y="3" width="1" height="1" fill="#180404" />
        <rect x="3" y="4" width="1" height="1" fill="#450a0a" />
        {state === 'full' && (
          <>
            <rect x="6" y="3" width="1" height="1" fill="#180404" />
            <rect x="5" y="4" width="1" height="1" fill="#450a0a" />
          </>
        )}
      </>
    )}
  </svg>
);

const HungerIcon: React.FC<{ state: 'full' | 'half' | 'empty' }> = ({ state }) => (
  <svg viewBox="0 0 9 9" className="w-[15px] h-[15px] sm:w-[18px] sm:h-[18px]">
    {/* Java 9x9 Drumstick */}
    <path d="M4 0h3v1h1v1h1v3H8v1H6v1H5v1H4v1H2V8H1V7H0V5h1V4h1V3h1V1h1V0z" fill="#1f140c" />
    <path d="M4 1h3v1h1v3H7v1H5v1H4v1H2V7H1V5h1V4h1V2h1V1z" fill="#3a2718" />
    {state !== 'empty' && (
      <>
        <path
          d={state === 'full' ? 'M4 1h3v1h1v3H7v1H5v1H4V5H3V4h1V1z' : 'M5 1h2v1h1v3H7v1H5V1z'}
          fill="#c46d29"
        />
        <path
          d={state === 'full' ? 'M4 5h2v1H5v1H4V5z' : 'M5 5h1v1H5V5z'}
          fill="#8c4714"
        />
        {state === 'full' && <rect x="5" y="2" width="1" height="1" fill="#f3b075" />}
      </>
    )}
    {/* Bone tip */}
    <rect x="1" y="6" width="2" height="1" fill="#e5e5e5" />
    <rect x="2" y="7" width="1" height="1" fill="#b8b8b8" />
  </svg>
);

const ArmorIcon: React.FC<{ state: 'full' | 'half' | 'empty' }> = ({ state }) => (
  <svg viewBox="0 0 9 9" className="w-[14px] h-[14px] sm:w-[16px] sm:h-[16px]">
    {/* Java 9x9 Chestplate */}
    <path d="M0 0h3v1h3V0h3v4H8v5H1V4H0V0z" fill="#0d0d0d" />
    <path d="M1 1h2v1h3V1h2v2H7v5H2V3H1V1z" fill="#3c3c3c" />
    {state !== 'empty' && (
      <>
        <path
          d={state === 'full' ? 'M1 1h2v1h3V1h2v2H7v5H2V3H1V1z' : 'M1 1h2v1h2v6H2V3H1V1z'}
          fill="#c8cdd4"
        />
        <rect x="2" y="2" width="1" height="2" fill="#ffffff" />
        {state === 'full' && <rect x="6" y="4" width="1" height="3" fill="#88909c" />}
      </>
    )}
  </svg>
);

const AirBubbleIcon: React.FC<{ filled: boolean }> = ({ filled }) => (
  <svg viewBox="0 0 9 9" className="w-[13px] h-[13px] sm:w-[15px] sm:h-[15px]">
    {filled ? (
      <>
        <path d="M2 1h5v1h1v5H7v1H2V7H1V2h1V1z" fill="#1d4ed8" />
        <path d="M2 2h5v5H2V2z" fill="#60a5fa" />
        <rect x="2" y="2" width="2" height="1" fill="#eff6ff" />
        <rect x="2" y="3" width="1" height="1" fill="#dbeafe" />
      </>
    ) : (
      <path d="M2 2h1v1H2V2zm4 0h1v1H6V2zM2 6h1v1H2V6zm4 0h1v1H6V6z" fill="#93c5fd" opacity="0.45" />
    )}
  </svg>
);

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  atlasCanvas,
  pointerLocked,
  showDebug,
  chatMessages,
  chatOpen,
  advancementToast,
  touchControlsMode,
  onCloseChat,
  onSendChat,
  onRequestLock,
  onSelectHotbar,
  onToggleMute,
  muted,
  onOpenInventory,
  onPauseGame,
  onOpenChat,
  onToggleDebug,
  onToggleCamera,
  onTouchMove,
  onTouchAction,
  onTouchPlaceOrUse,
  onLookDelta,
  onToggleSprint,
  onToggleSneak,
}) => {
  const [chatInput, setChatInput] = useState('');
  const [heldToast, setHeldToast] = useState<string | null>(null);
  const [isCoarseDevice, setIsCoarseDevice] = useState(false);
  const [activeDpad, setActiveDpad] = useState<'fwd' | 'back' | 'left' | 'right' | null>(null);
  const [hotbarSlotSize, setHotbarSlotSize] = useState(44);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastSlotRef = useRef<number>(hud.selectedHotbar);
  const lookTouchRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const dpadPointerRef = useRef<number | null>(null);
  const minePointerRef = useRef<number | null>(null);
  const jumpPointerRef = useRef<number | null>(null);

  useEffect(() => {
    const updateDevice = () => {
      const coarse =
        window.matchMedia('(pointer: coarse)').matches ||
        window.matchMedia('(any-pointer: coarse)').matches ||
        'ontouchstart' in window ||
        navigator.maxTouchPoints > 0;
      setIsCoarseDevice(coarse);
      setHotbarSlotSize(window.innerWidth < 460 ? 33 : window.innerWidth < 640 ? 38 : 44);
    };
    const onFirstTouch = () => {
      setIsCoarseDevice(true);
    };
    updateDevice();
    window.addEventListener('resize', updateDevice);
    window.addEventListener('touchstart', onFirstTouch, { passive: true });
    return () => {
      window.removeEventListener('resize', updateDevice);
      window.removeEventListener('touchstart', onFirstTouch);
    };
  }, []);

  const showTouchControls =
    touchControlsMode === 'on' || (touchControlsMode === 'auto' && isCoarseDevice);

  useEffect(() => {
    if (chatOpen) {
      setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setChatInput('');
    }
  }, [chatOpen]);

  useEffect(() => {
    if (lastSlotRef.current !== hud.selectedHotbar) {
      lastSlotRef.current = hud.selectedHotbar;
      const item = hud.hotbar[hud.selectedHotbar];
      if (item) {
        setHeldToast(ITEMS[item.id]?.name ?? item.id);
        const t = setTimeout(() => setHeldToast(null), 1600);
        return () => clearTimeout(t);
      } else {
        setHeldToast(null);
      }
    }
  }, [hud.selectedHotbar, hud.hotbar]);

  const startDpad = (
    e: React.PointerEvent<HTMLButtonElement>,
    dir: 'fwd' | 'back' | 'left' | 'right',
    fwd: number,
    strafe: number
  ) => {
    e.preventDefault();
    e.stopPropagation();
    dpadPointerRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if synthetic event
    }
    setActiveDpad(dir);
    onTouchMove(fwd, strafe);
  };

  const stopDpad = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (dpadPointerRef.current !== null && e.pointerId !== dpadPointerRef.current) return;
    dpadPointerRef.current = null;
    setActiveDpad(null);
    onTouchMove(0, 0);
  };

  const now = Date.now();
  const visibleMessages = chatOpen
    ? chatMessages.slice(-8)
    : chatMessages.filter((m) => now - m.timestamp < 7000).slice(-6);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Underwater / Lava / Portal / Damage screen tint */}
      {hud.isUnderwater && (
        <div className="absolute inset-0 bg-[#1e40af]/35 pointer-events-none" />
      )}
      {hud.isInLava && (
        <div className="absolute inset-0 bg-[#ea580c]/45 pointer-events-none" />
      )}
      {hud.portalCharge > 0 && (
        <div
          className="absolute inset-0 bg-[#7e22ce] pointer-events-none"
          style={{ opacity: Math.min(0.65, hud.portalCharge * 0.65) }}
        />
      )}
      {hud.damageFlash > 0 && (
        <div
          className="absolute inset-0 bg-[#dc2626] pointer-events-none"
          style={{ opacity: Math.min(0.42, hud.damageFlash) }}
        />
      )}

      {/* Spyglass Optical Scope Overlay (Java 1.17+ square aperture) */}
      {hud.isSpyglassZoom && hud.activeContainer === 'none' && !chatOpen && (
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="xMidYMid slice"
            className="w-full h-full"
          >
            <defs>
              <mask id="spyglass-aperture">
                <rect x="0" y="0" width="100" height="100" fill="#ffffff" />
                <rect x="26" y="26" width="48" height="48" rx="4" fill="#000000" />
              </mask>
            </defs>
            <rect
              x="0"
              y="0"
              width="100"
              height="100"
              fill="#050508"
              mask="url(#spyglass-aperture)"
            />
            <rect
              x="25.5"
              y="25.5"
              width="49"
              height="49"
              rx="4"
              fill="none"
              stroke="#1f2937"
              strokeWidth="1.4"
            />
            <rect
              x="26.3"
              y="26.3"
              width="47.4"
              height="47.4"
              rx="3.4"
              fill="none"
              stroke="#93c5fd"
              strokeOpacity="0.28"
              strokeWidth="0.5"
            />
          </svg>
        </div>
      )}

      {/* Exact Center Java Crosshair + Attack Cooldown Indicator */}
      {hud.activeContainer === 'none' && !chatOpen && (
        <>
          <div className="absolute inset-0 flex items-center justify-center mix-blend-difference pointer-events-none">
            <svg viewBox="0 0 16 16" className="w-[16px] h-[16px]">
              <rect x="7" y="1" width="2" height="14" fill="#ffffff" />
              <rect x="1" y="7" width="14" height="2" fill="#ffffff" />
            </svg>
          </div>
          {hud.attackCharge < 0.99 && (
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 translate-y-[15px] w-[20px] h-[4px] bg-black/75 border border-black pointer-events-none">
              <div
                className="h-full bg-white"
                style={{ width: `${Math.round(Math.max(0, Math.min(1, hud.attackCharge)) * 100)}%` }}
              />
            </div>
          )}
        </>
      )}

      {/* Top-Left Lock Pointer Prompt (desktop unlocked only; Java keeps HUD clean) */}
      {hud.activeContainer === 'none' && !chatOpen && !showTouchControls && !pointerLocked && (
        <div className="absolute top-3 left-3">
          <button
            onClick={(e) => {
              e.currentTarget.blur();
              onRequestLock();
            }}
            className="mc-button px-2.5 py-1 text-[10px] sm:text-[11px] cursor-pointer pointer-events-auto"
          >
            Click to Lock Mouse
          </button>
        </div>
      )}

      {/* Top-Right Compact Utility Controls */}
      <div className="absolute top-2.5 right-2.5 pointer-events-auto flex items-center gap-1">
        {hud.activeContainer === 'none' && !chatOpen && (
          <>
            <button
              onClick={(e) => {
                e.currentTarget.blur();
                onPauseGame();
              }}
              className="mc-button px-2 py-1 text-[10px] cursor-pointer"
              title="Game Menu (Esc)"
            >
              Esc
            </button>
            <button
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenChat();
              }}
              className="mc-button px-2 py-1 text-[10px] cursor-pointer"
              title="Chat / Commands (T)"
            >
              Chat
            </button>
            <button
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleDebug();
              }}
              className="mc-button px-2 py-1 text-[10px] cursor-pointer"
              title="Debug Screen (F3)"
            >
              F3
            </button>
            <button
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleCamera();
              }}
              className="mc-button px-2 py-1 text-[10px] cursor-pointer"
              title="Perspective (F5)"
            >
              F5
            </button>
          </>
        )}
        <button
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          className="mc-button px-2 py-1 text-[10px] cursor-pointer"
          title="Toggle Sound"
        >
          {muted ? 'Mute' : 'SFX'}
        </button>
      </div>

      {/* Java Advancement Toast */}
      {advancementToast && (
        <div className="absolute top-12 right-3 z-20 bg-[#212121] border-2 border-[#555555] px-3 py-2 flex items-center gap-2.5 shadow-lg max-w-[270px]">
          <div className="w-7 h-7 bg-[#4c6b22] border border-[#80ff20] flex items-center justify-center text-sm shrink-0">
            ★
          </div>
          <div className="flex flex-col leading-tight">
            <span className="text-[10px] font-bold text-[#ffff55] uppercase tracking-wider">
              Advancement Made!
            </span>
            <span className="text-xs text-white font-bold">{advancementToast.title}</span>
            <span className="text-[10px] text-[#d4d4d8]">{advancementToast.description}</span>
          </div>
        </div>
      )}

      {/* Target Block Info */}
      {hud.targetBlock && hud.activeContainer === 'none' && !showDebug && (
        <div className="absolute top-11 sm:top-3 left-1/2 -translate-x-1/2 bg-black/55 px-2.5 py-0.5 text-[11px] text-white/90 mc-text-shadow whitespace-nowrap">
          {hud.targetBlock.name}
          {hud.targetBlock.breakProgress > 0 && (
            <span className="ml-2 text-[#ffff55] font-mc-mono">
              {Math.round(hud.targetBlock.breakProgress * 100)}%
            </span>
          )}
        </div>
      )}

      {/* Authentic Java Edition F3 Debug Screen */}
      {showDebug && (
        <div className="absolute top-11 left-2 right-2 flex justify-between text-[11px] sm:text-[12px] leading-[1.35] font-mc-mono text-[#e0e0e0] pointer-events-none">
          <div className="flex flex-col items-start gap-[1px]">
            <span className="bg-black/50 px-1">Minecraft 1.21.4 (Java Edition / WebGL)</span>
            <span className="bg-black/50 px-1">
              {hud.debug.fps} fps T: {hud.debug.dayTime} Weather: {hud.debug.weather}
            </span>
            <span className="bg-black/50 px-1">
              C: {hud.debug.loadedChunks} E: {hud.debug.mobCount} Day: {hud.debug.dayCount}
            </span>
            <span className="bg-black/50 px-1 mt-1">
              XYZ: {hud.debug.x.toFixed(3)} / {hud.debug.y.toFixed(5)} / {hud.debug.z.toFixed(3)}
            </span>
            <span className="bg-black/50 px-1">
              Block: {Math.floor(hud.debug.x)} {Math.floor(hud.debug.y)} {Math.floor(hud.debug.z)} [Chunk {hud.debug.chunkX} {hud.debug.chunkZ}]
            </span>
            <span className="bg-black/50 px-1">
              Facing: {hud.debug.facing} ({hud.debug.yaw.toFixed(1)} / {hud.debug.pitch.toFixed(1)})
            </span>
            <span className="bg-black/50 px-1">
              Biome: minecraft:{hud.debug.biome}
            </span>
          </div>

          <div className="hidden sm:flex flex-col items-end gap-[1px] mt-3">
            <span className="bg-black/50 px-1">Java WebGL Voxel Engine</span>
            <span className="bg-black/50 px-1">Seed: {hud.debug.seed}</span>
            <span className="bg-black/50 px-1">
              Dimension: {hud.dimension === 'nether' ? 'minecraft:the_nether' : 'minecraft:overworld'}
            </span>
            <span className="bg-black/50 px-1">GameMode: {hud.gameMode}</span>
            {hud.targetBlock && (
              <span className="bg-black/50 px-1 text-[#ffff55] mt-1">
                Targeted Block: {hud.targetBlock.x}, {hud.targetBlock.y}, {hud.targetBlock.z} ({hud.targetBlock.name})
              </span>
            )}
          </div>
        </div>
      )}

      {/* Java Edition Chat Feed & Input */}
      {(visibleMessages.length > 0 || chatOpen) && (
        <div className="absolute left-3 bottom-36 sm:bottom-32 w-[min(460px,90vw)] flex flex-col gap-1 z-20">
          <div className="flex flex-col gap-0.5 bg-black/55 px-2.5 py-1.5">
            {visibleMessages.map((m) => (
              <div
                key={m.id}
                className="text-[11px] sm:text-[12px] font-mc-mono leading-snug mc-text-shadow"
                style={{ color: m.color ?? '#ffffff' }}
              >
                {m.text}
              </div>
            ))}
          </div>

          {chatOpen && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (chatInput.trim()) onSendChat(chatInput);
                onCloseChat();
              }}
              className="pointer-events-auto flex gap-1"
            >
              <input
                ref={inputRef}
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    onCloseChat();
                  }
                }}
                placeholder="Type chat or /command (/help, /gamemode, /time set, /give)..."
                className="flex-1 bg-black/85 text-white px-2.5 py-1.5 text-xs font-mc-mono border border-white/40 focus:outline-none"
              />
              <button type="submit" className="mc-button px-3 py-1 text-xs cursor-pointer">
                Send
              </button>
            </form>
          )}
        </div>
      )}

      {/* Mobile / Touch Controls Overlay */}
      {showTouchControls && hud.activeContainer === 'none' && !chatOpen && (
        <>
          <div
            className="absolute top-14 right-0 bottom-44 left-[42%] pointer-events-auto touch-none"
            onPointerDown={(e) => {
              if (lookTouchRef.current === null) {
                lookTouchRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
                e.currentTarget.setPointerCapture(e.pointerId);
              }
            }}
            onPointerMove={(e) => {
              if (lookTouchRef.current && lookTouchRef.current.id === e.pointerId) {
                const dx = e.clientX - lookTouchRef.current.x;
                const dy = e.clientY - lookTouchRef.current.y;
                lookTouchRef.current.x = e.clientX;
                lookTouchRef.current.y = e.clientY;
                onLookDelta(dx, dy);
              }
            }}
            onPointerUp={(e) => {
              if (lookTouchRef.current?.id === e.pointerId) {
                lookTouchRef.current = null;
              }
            }}
            onPointerCancel={() => {
              lookTouchRef.current = null;
            }}
          />

          {/* Bottom-Left Stone D-Pad */}
          <div className="absolute left-3 bottom-24 sm:bottom-20 grid grid-cols-3 gap-1.5 pointer-events-auto touch-none z-20">
            <div />
            <button
              type="button"
              onPointerDown={(e) => startDpad(e, 'fwd', 1, 0)}
              onPointerUp={stopDpad}
              onPointerCancel={stopDpad}
              onLostPointerCapture={stopDpad}
              className={`w-12 h-12 text-sm font-bold flex items-center justify-center touch-none ${
                activeDpad === 'fwd' ? 'mc-touch-btn-active' : 'mc-touch-btn'
              }`}
              aria-label="Move Forward"
            >
              ▲
            </button>
            <div />
            <button
              type="button"
              onPointerDown={(e) => startDpad(e, 'left', 0, -1)}
              onPointerUp={stopDpad}
              onPointerCancel={stopDpad}
              onLostPointerCapture={stopDpad}
              className={`w-12 h-12 text-sm font-bold flex items-center justify-center touch-none ${
                activeDpad === 'left' ? 'mc-touch-btn-active' : 'mc-touch-btn'
              }`}
              aria-label="Strafe Left"
            >
              ◀
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleSprint();
              }}
              className={`w-12 h-12 text-[10px] font-bold flex items-center justify-center touch-none ${
                hud.isSprinting ? 'mc-touch-btn-active' : 'mc-touch-btn'
              }`}
              title="Toggle Sprint"
            >
              RUN
            </button>
            <button
              type="button"
              onPointerDown={(e) => startDpad(e, 'right', 0, 1)}
              onPointerUp={stopDpad}
              onPointerCancel={stopDpad}
              onLostPointerCapture={stopDpad}
              className={`w-12 h-12 text-sm font-bold flex items-center justify-center touch-none ${
                activeDpad === 'right' ? 'mc-touch-btn-active' : 'mc-touch-btn'
              }`}
              aria-label="Strafe Right"
            >
              ▶
            </button>
            <div />
            <button
              type="button"
              onPointerDown={(e) => startDpad(e, 'back', -1, 0)}
              onPointerUp={stopDpad}
              onPointerCancel={stopDpad}
              onLostPointerCapture={stopDpad}
              className={`w-12 h-12 text-sm font-bold flex items-center justify-center touch-none ${
                activeDpad === 'back' ? 'mc-touch-btn-active' : 'mc-touch-btn'
              }`}
              aria-label="Move Backward"
            >
              ▼
            </button>
            <div />
          </div>

          {/* Bottom-Right Touch Action Buttons */}
          <div className="absolute right-3 bottom-24 sm:bottom-20 flex flex-col items-end gap-1.5 pointer-events-auto touch-none z-20">
            <div className="flex gap-1.5">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  minePointerRef.current = e.pointerId;
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore
                  }
                  onTouchAction('mine', true);
                }}
                onPointerUp={(e) => {
                  if (minePointerRef.current === e.pointerId || minePointerRef.current === null) {
                    minePointerRef.current = null;
                    onTouchAction('mine', false);
                  }
                }}
                onPointerCancel={() => {
                  minePointerRef.current = null;
                  onTouchAction('mine', false);
                }}
                onLostPointerCapture={() => {
                  minePointerRef.current = null;
                  onTouchAction('mine', false);
                }}
                className="mc-touch-btn active:bg-[#b91c1c]/80 w-14 h-12 text-[10px] font-bold flex items-center justify-center touch-none"
              >
                ATK
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onTouchPlaceOrUse();
                }}
                className={`active:bg-[#2563eb]/80 w-14 h-12 text-[10px] font-bold flex items-center justify-center touch-none ${
                  hud.isBlocking || hud.isSpyglassZoom ? 'mc-touch-btn-active' : 'mc-touch-btn'
                }`}
              >
                USE
              </button>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleSneak();
                }}
                className={`w-14 h-12 text-[10px] font-bold flex items-center justify-center touch-none ${
                  hud.isSneaking ? 'mc-touch-btn-active' : 'mc-touch-btn'
                }`}
              >
                SNEAK
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  jumpPointerRef.current = e.pointerId;
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore
                  }
                  onTouchAction('jump', true);
                }}
                onPointerUp={(e) => {
                  if (jumpPointerRef.current === e.pointerId || jumpPointerRef.current === null) {
                    jumpPointerRef.current = null;
                    onTouchAction('jump', false);
                  }
                }}
                onPointerCancel={() => {
                  jumpPointerRef.current = null;
                  onTouchAction('jump', false);
                }}
                onLostPointerCapture={() => {
                  jumpPointerRef.current = null;
                  onTouchAction('jump', false);
                }}
                className="mc-touch-btn active:bg-white/35 w-14 h-12 text-[10px] font-bold flex items-center justify-center touch-none"
              >
                JUMP
              </button>
            </div>
          </div>
        </>
      )}

      {/* Bottom Center Java Edition Survival Vitals + XP Bar + Hotbar */}
      <div className="absolute bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 max-w-[98vw]">
        {(hud.isBlocking || hud.isSwimming) && hud.activeContainer === 'none' && (
          <div className="flex items-center gap-1.5 mb-0.5">
            {hud.isBlocking && (
              <span className="bg-black/70 px-2 py-0.5 text-[10px] font-bold text-[#93c5fd] mc-text-shadow">
                Blocking
              </span>
            )}
            {hud.isSwimming && (
              <span className="bg-black/70 px-2 py-0.5 text-[10px] font-bold text-[#67e8f9] mc-text-shadow">
                Swimming
              </span>
            )}
          </div>
        )}

        {heldToast && (
          <div className="bg-black/60 px-2.5 py-0.5 text-[11px] sm:text-xs text-white mc-text-shadow mb-0.5">
            {heldToast}
          </div>
        )}

        <div className="flex items-end gap-1.5">
          <div className="flex flex-col items-center gap-1">
            {(hud.gameMode === 'survival' || hud.gameMode === 'hardcore') && (
              <div className="w-full flex flex-col gap-1 px-0.5">
                {/* Armor (left) & Air Bubbles (right) */}
                {(hud.armor > 0 || hud.isUnderwater) && (
                  <div className="flex justify-between items-center">
                    <div className="flex gap-[1px]">
                      {hud.armor > 0 &&
                        Array.from({ length: 10 }).map((_, i) => {
                          const val = hud.armor - i * 2;
                          return (
                            <ArmorIcon
                              key={i}
                              state={val >= 2 ? 'full' : val === 1 ? 'half' : 'empty'}
                            />
                          );
                        })}
                    </div>
                    <div className="flex gap-[1px] flex-row-reverse">
                      {hud.isUnderwater &&
                        Array.from({ length: 10 }).map((_, i) => (
                          <AirBubbleIcon key={i} filled={hud.air >= (i + 1) * 2} />
                        ))}
                    </div>
                  </div>
                )}

                {/* Hearts (left) & Hunger Drumsticks (right) */}
                <div className="flex justify-between items-center">
                  <div className="flex gap-[1px]">
                    {Array.from({ length: 10 }).map((_, i) => {
                      const val = hud.health - i * 2;
                      return (
                        <HeartIcon
                          key={i}
                          hardcore={hud.gameMode === 'hardcore'}
                          state={val >= 2 ? 'full' : val === 1 ? 'half' : 'empty'}
                        />
                      );
                    })}
                  </div>
                  <div className="flex gap-[1px] flex-row-reverse">
                    {Array.from({ length: 10 }).map((_, i) => {
                      const val = hud.hunger - i * 2;
                      return (
                        <HungerIcon
                          key={i}
                          state={val >= 2 ? 'full' : val === 1 ? 'half' : 'empty'}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Classic 18-Segment Java XP Bar */}
                <div className="relative h-[7px] bg-[#161b12] border border-black shadow-[inset_0_1px_0_#0a0d08]">
                  <div
                    className="h-full bg-[#80ff20] border-b border-[#3a7a0c]"
                    style={{ width: `${Math.round(hud.xpProgress * 100)}%` }}
                  />
                  <div
                    className="absolute inset-0 grid pointer-events-none"
                    style={{ gridTemplateColumns: 'repeat(18, 1fr)' }}
                  >
                    {Array.from({ length: 18 }).map((_, i) => (
                      <div key={i} className="border-r border-black/45 last:border-r-0" />
                    ))}
                  </div>
                  {hud.xpLevel > 0 && (
                    <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 text-xs font-bold text-[#80ff20] mc-outline-shadow tabular-nums">
                      {hud.xpLevel}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* 9-Slot Java Hotbar */}
            <div className="pointer-events-auto flex items-center gap-[2px] mc-hotbar p-[3px]">
              {hud.hotbar.map((stack, i) => (
                <ItemSlot
                  key={i}
                  stack={stack}
                  atlasCanvas={atlasCanvas}
                  selected={hud.selectedHotbar === i}
                  variant="hotbar"
                  size={hotbarSlotSize}
                  onMouseDown={() => onSelectHotbar(i)}
                />
              ))}
            </div>
          </div>

          <button
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenInventory();
            }}
            className="pointer-events-auto mc-button h-[40px] sm:h-[50px] px-2.5 text-[11px] font-bold cursor-pointer mb-[1px]"
            title="Open Inventory (E)"
          >
            Inv
          </button>
        </div>
      </div>
    </div>
  );
};
