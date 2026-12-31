import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Monitor, RotateCcw, Save, Volume2, VolumeX } from 'lucide-react';
import {
  BaseStructureKind,
  ConsumableItem,
  GameWorldState,
  SkillKey,
  StatKey,
} from './types/game';
import { generateWorld } from './engine/worldGen';
import {
  applyLevelUp,
  buildStructure,
  clearSavedGame,
  craftRecipe,
  loadGameFromStorage,
  movePlayer,
  performAttack,
  performInteract,
  performStealth,
  performSurvey,
  performWait,
  saveGameToStorage,
  toggleVersatileGrip,
  transferLockerItem,
  turnPlayer,
  useInventoryItem,
} from './engine/gameLogic';
import { sound } from './engine/sound';
import { TitleScreen } from './components/TitleScreen';
import { SurvivorPanel } from './components/SurvivorPanel';
import { ViewportCanvas } from './components/ViewportCanvas';
import { ActionConsole } from './components/ActionConsole';
import { Automap } from './components/Automap';
import { DiceTray } from './components/DiceTray';
import { FieldLog } from './components/FieldLog';
import { ActiveModal, GameModals } from './components/Modals';

export default function App() {
  const [world, setWorld] = useState<GameWorldState | null>(null);
  const [hasSavedRun, setHasSavedRun] = useState<boolean>(() => Boolean(loadGameFromStorage()));
  const [modal, setModal] = useState<ActiveModal>(null);
  const [activeLockerId, setActiveLockerId] = useState<string | null>(null);
  const [attackPulse, setAttackPulse] = useState(0);
  const [muted, setMuted] = useState(false);
  const [vhsOverlay, setVhsOverlay] = useState(true);
  const [saveNotice, setSaveNotice] = useState(false);

  // Auto-save whenever playing state updates
  useEffect(() => {
    if (world && world.screen === 'PLAYING') {
      saveGameToStorage(world);
      setHasSavedRun(true);
    } else if (world && (world.screen === 'VICTORY' || world.screen === 'GAME_OVER')) {
      clearSavedGame();
      setHasSavedRun(false);
    }
  }, [world]);

  const handleStartNew = useCallback((archetypeId: string, customName: string) => {
    const fresh = generateWorld(archetypeId, customName);
    setWorld(fresh);
    setModal(null);
    setActiveLockerId(null);
  }, []);

  const handleContinue = useCallback(() => {
    const saved = loadGameFromStorage();
    if (saved) {
      setWorld(saved);
      setModal(null);
    }
  }, []);

  const handleMove = useCallback((dir: 'forward' | 'backward' | 'left' | 'right') => {
    setWorld((prev) => {
      if (!prev || prev.screen !== 'PLAYING') return prev;
      return movePlayer(prev, dir).world;
    });
  }, []);

  const handleTurn = useCallback((delta: -1 | 1) => {
    setWorld((prev) => {
      if (!prev || prev.screen !== 'PLAYING') return prev;
      return turnPlayer(prev, delta);
    });
  }, []);

  const handleAttack = useCallback(() => {
    setWorld((prev) => {
      if (!prev || prev.screen !== 'PLAYING') return prev;
      const res = performAttack(prev);
      if (res.attacked) {
        setAttackPulse((n) => n + 1);
      }
      return res.world;
    });
  }, []);

  const handleInteract = useCallback(() => {
    setWorld((prev) => {
      if (!prev || prev.screen !== 'PLAYING') return prev;
      const res = performInteract(prev);
      if (res.openModal === 'craft') {
        setModal('craft');
      } else if (res.openModal === 'locker' && res.activeLockerId) {
        setActiveLockerId(res.activeLockerId);
        setModal('locker');
      }
      return res.world;
    });
  }, []);

  const handleStealth = useCallback(() => {
    setWorld((prev) => (prev ? performStealth(prev) : prev));
  }, []);

  const handleSurvey = useCallback(() => {
    setWorld((prev) => (prev ? performSurvey(prev) : prev));
  }, []);

  const handleWait = useCallback(() => {
    setWorld((prev) => (prev ? performWait(prev) : prev));
  }, []);

  const handleUseItem = useCallback((itemId: string) => {
    setWorld((prev) => (prev ? useInventoryItem(prev, itemId) : prev));
  }, []);

  const handleCraft = useCallback((recipeId: string) => {
    setWorld((prev) => (prev ? craftRecipe(prev, recipeId) : prev));
  }, []);

  const handleBuild = useCallback((kind: BaseStructureKind) => {
    setWorld((prev) => (prev ? buildStructure(prev, kind) : prev));
  }, []);

  const handleTransferLocker = useCallback(
    (lockerId: string, itemId: string, dir: 'to_locker' | 'to_player') => {
      setWorld((prev) =>
        prev ? transferLockerItem(prev, lockerId, itemId, dir) : prev
      );
    },
    []
  );

  const handleLevelUp = useCallback(
    (choice: { type: 'stat'; stat: StatKey } | { type: 'skill'; skill: SkillKey }) => {
      setWorld((prev) => (prev ? applyLevelUp(prev, choice).world : prev));
    },
    []
  );

  const handleToggleVersatile = useCallback(() => {
    setWorld((prev) => (prev ? toggleVersatileGrip(prev) : prev));
  }, []);

  const handleManualSave = useCallback(() => {
    if (!world) return;
    saveGameToStorage(world);
    setHasSavedRun(true);
    setSaveNotice(true);
    setTimeout(() => setSaveNotice(false), 1400);
  }, [world]);

  const handleToggleMute = useCallback(() => {
    setMuted((m) => {
      sound.muted = !m;
      return !m;
    });
  }, []);

  // Keyboard shortcuts for crisp classic 90s dungeon crawler controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!world || world.screen !== 'PLAYING') return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if (e.key === 'Escape') {
        if (modal) {
          e.preventDefault();
          setModal(null);
        }
        return;
      }

      if (modal) return;

      const key = e.key.toLowerCase();
      if (key === 'w' || e.key === 'ArrowUp') {
        e.preventDefault();
        handleMove('forward');
      } else if (key === 's' || e.key === 'ArrowDown') {
        e.preventDefault();
        handleMove('backward');
      } else if (key === 'a') {
        e.preventDefault();
        handleMove('left');
      } else if (key === 'd') {
        e.preventDefault();
        handleMove('right');
      } else if (key === 'q' || e.key === 'ArrowLeft') {
        e.preventDefault();
        handleTurn(-1);
      } else if (key === 'e' || e.key === 'ArrowRight') {
        e.preventDefault();
        handleTurn(1);
      } else if (e.key === ' ') {
        e.preventDefault();
        handleAttack();
      } else if (key === 'f' || e.key === 'Enter') {
        e.preventDefault();
        handleInteract();
      } else if (key === 'c') {
        e.preventDefault();
        handleStealth();
      } else if (key === 'm') {
        e.preventDefault();
        handleSurvey();
      } else if (key === '.') {
        e.preventDefault();
        handleWait();
      } else if (key === 'i') {
        e.preventDefault();
        setModal('inventory');
      } else if (key === 'k') {
        e.preventDefault();
        setModal('craft');
      } else if (key === 'b') {
        e.preventDefault();
        setModal('build');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    world,
    modal,
    handleMove,
    handleTurn,
    handleAttack,
    handleInteract,
    handleStealth,
    handleSurvey,
    handleWait,
  ]);

  if (!world) {
    return (
      <TitleScreen
        hasSavedRun={hasSavedRun}
        onStartNew={handleStartNew}
        onContinue={handleContinue}
      />
    );
  }

  // Quick-access consumable belt (up to 5 rations/water/bandages)
  const quickConsumables = world.player.inventory
    .filter((i): i is ConsumableItem => i.category === 'consumable')
    .slice(0, 5);

  return (
    <div className="min-h-screen bg-[#121519] text-[#E6E2D6] flex flex-col">
      {/* Clean 3-Zone Top Console Bar */}
      <header className="bg-[#181d24] border-b border-[#303945] px-4 py-2.5 flex items-center justify-between gap-8">
        <span className="font-display text-xl font-bold tracking-wider text-[#F4F0E6] whitespace-nowrap shrink-0">
          THRESHOLD 90
        </span>

        <nav className="flex items-center gap-5 text-xs font-medium text-[#A5B0BC] overflow-x-auto">
          <button
            type="button"
            onClick={() => setModal('rules')}
            className="inline-flex items-center gap-1.5 hover:text-[#F4F0E6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Rules
          </button>
          <button
            type="button"
            onClick={() => setVhsOverlay((v) => !v)}
            className="inline-flex items-center gap-1.5 hover:text-[#F4F0E6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Monitor className="w-3.5 h-3.5" />
            {vhsOverlay ? 'Scanlines On' : 'Scanlines Off'}
          </button>
          <button
            type="button"
            onClick={handleToggleMute}
            className="inline-flex items-center gap-1.5 hover:text-[#F4F0E6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            {muted ? 'Muted' : 'Audio On'}
          </button>
          <button
            type="button"
            onClick={handleManualSave}
            className="inline-flex items-center gap-1.5 hover:text-[#F4F0E6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            {saveNotice ? 'Saved' : 'Save'}
          </button>
        </nav>

        <button
          type="button"
          onClick={() => {
            setWorld(null);
            setModal(null);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#232b36] hover:bg-[#2e3846] border border-[#3e4b5c] text-[#E6E2D6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Title Menu
        </button>
      </header>

      {/* Main 3-Column 90s CRPG Console Workspace */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-[276px_minmax(0,1fr)_292px] gap-3.5 items-start">
        {/* LEFT COLUMN: Survivor Dossier */}
        <SurvivorPanel
          world={world}
          onOpenLevelUp={() => setModal('levelup')}
          onToggleVersatile={handleToggleVersatile}
          onOpenInventory={() => setModal('inventory')}
        />

        {/* CENTER COLUMN: 1st-Person Pixel Viewport + Movement/Action Console + Quick Belt */}
        <section className="flex flex-col gap-3 min-w-0">
          <ViewportCanvas
            world={world}
            attackPulse={attackPulse}
            vhsOverlay={vhsOverlay}
            onQuickInteract={handleInteract}
            onQuickAttack={handleAttack}
          />

          <ActionConsole
            world={world}
            onMove={handleMove}
            onTurn={handleTurn}
            onAttack={handleAttack}
            onInteract={handleInteract}
            onStealth={handleStealth}
            onSurvey={handleSurvey}
            onWait={handleWait}
            onOpenModal={(m) => setModal(m)}
          />

          {/* Quick Provisions Belt (Eat/Drink/Heal with 1 click) */}
          <div className="bg-[#191e25] border border-[#303945] px-3 py-2 flex items-center justify-between gap-3 flex-wrap">
            <span className="font-display text-xs font-semibold tracking-wider text-[#9BA5B1] shrink-0">
              QUICK RATIONS
            </span>
            {quickConsumables.length === 0 ? (
              <span className="text-xs text-[#6f7b8a]">
                No food, water, or bandages in pack — scavenge Apartments or Bathhouse springs.
              </span>
            ) : (
              <div className="flex items-center gap-1.5 flex-wrap">
                {quickConsumables.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleUseItem(item.id)}
                    className="px-2.5 py-1 bg-[#222933] hover:bg-[#2c3542] border border-[#394556] text-xs text-[#E6E2D6] transition-colors cursor-pointer whitespace-nowrap"
                    title={item.description}
                  >
                    {item.name}
                    {item.quantity > 1 && (
                      <span className="font-mono-num text-[#D99B26] ml-1">
                        x{item.quantity}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* RIGHT COLUMN: Automap + Visual 2d6 Dice Tray + Field Log */}
        <section className="flex flex-col gap-3 min-w-0">
          <Automap world={world} />
          <DiceTray roll={world.lastRoll} />
          <FieldLog logs={world.logs} />
        </section>
      </main>

      {/* Modals: Pack, Crafting, Base Building, Locker Stash, Level Up, Pure D6 Manual, End Screen */}
      <GameModals
        world={world}
        modal={modal}
        activeLockerId={activeLockerId}
        onClose={() => setModal(null)}
        onUseItem={handleUseItem}
        onCraft={handleCraft}
        onBuild={handleBuild}
        onTransferLocker={handleTransferLocker}
        onLevelUp={handleLevelUp}
        onRestart={() => {
          clearSavedGame();
          setHasSavedRun(false);
          setWorld(null);
          setModal(null);
        }}
      />
    </div>
  );
}
