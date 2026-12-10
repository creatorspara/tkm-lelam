'use client';

import * as React from 'react';
import {
  Download,
  Share2,
  RotateCcw,
  Upload,
  FlipHorizontal2,
  ImagePlus,
  Layers,
  Sparkles,
  Check,
  X,
  Wand2,
  Maximize2,
} from 'lucide-react';
import { PLAYER_CARD_THEMES, type PlayerCardThemeId } from '@/brand/tokens';
import {
  CARD_BACKGROUND_PRESETS,
  CARD_FONT_OPTIONS,
  CARD_POSITIONS,
  THEME_DEFAULT_BACKGROUND,
  type CardBackgroundPresetId,
  type CardFontStyleId,
} from '@/lib/cards/card-presets';
import {
  PlayerCard,
  type PlayerCardData,
  type PlayerCardStudioCustomization,
} from '@/components/cards/PlayerCard';
import {
  downloadPlayerCardPng,
  renderPlayerCardToPngBlob,
} from '@/lib/cards/canvas-card-exporter';
import { compressImageFileInBrowser } from '@/lib/utils/client-image-compress';
import { removeImageBackgroundInBrowser } from '@/lib/utils/client-bg-remove';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

type DragLayer = 'primary' | 'secondary' | 'rating' | 'name';

const DEFAULT_CUSTOMIZATION: Required<
  Omit<PlayerCardStudioCustomization, 'customBackgroundUrl'>
> & { customBackgroundUrl: string | null } = {
  backgroundPreset: 'epic_stadium',
  customBackgroundUrl: null,
  showFrame: true,
  fontStyle: 'stencil',
  nameColor: '#FFFFFF',
  nameSizePct: 330,
  ratingSizePct: 125,
  positionSizePct: 100,
  imageScale: 1,
  imageX: 0,
  imageY: 0,
  imageFlipX: false,
  imageFit: 'cover',
  secondImageScale: 0.9,
  secondImageX: -24,
  secondImageY: 8,
  secondImageFlipX: false,
  ratingX: 0,
  ratingY: 0,
  nameX: 0,
  nameY: 0,
  minimalShowcase: false,
};

const DEFAULT_PLAYER: PlayerCardData = {
  id: 'studio-preview',
  fullName: 'RONALDO',
  department: 'MECH',
  academicYear: 'S7 B.Tech',
  jerseyNumber: 7,
  position: 'CF',
  basePrice: 5000,
  ovr: 85,
  stars: 5,
  tournamentName: 'TKM TOURNAMENT',
  photoUrl: null,
  secondPhotoUrl: null,
  stats: { pac: 88, sho: 89, dri: 86, phy: 81 },
};

export function CardCreatorStudio() {
  const [theme, setTheme] = React.useState<PlayerCardThemeId>('tournament_edition');
  const [player, setPlayer] = React.useState<PlayerCardData>(DEFAULT_PLAYER);
  const [customization, setCustomization] = React.useState(DEFAULT_CUSTOMIZATION);
  const [bgModalOpen, setBgModalOpen] = React.useState(false);
  const [showSecondImageControls, setShowSecondImageControls] = React.useState(false);
  const [removingBg, setRemovingBg] = React.useState(false);
  const [rawPrimaryFile, setRawPrimaryFile] = React.useState<File | null>(null);
  const [autoCutoutOnUpload, setAutoCutoutOnUpload] = React.useState(true);
  const [exporting, setExporting] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const primaryInputRef = React.useRef<HTMLInputElement | null>(null);
  const secondaryInputRef = React.useRef<HTMLInputElement | null>(null);
  const customBgInputRef = React.useRef<HTMLInputElement | null>(null);

  const dragRef = React.useRef<{
    layer: DragLayer;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  function handlePointerDownLayer(
    layer: DragLayer,
    e: React.PointerEvent<HTMLElement>
  ) {
    e.preventDefault();
    const origX =
      layer === 'primary'
        ? customization.imageX
        : layer === 'secondary'
          ? customization.secondImageX
          : layer === 'rating'
            ? customization.ratingX
            : customization.nameX;
    const origY =
      layer === 'primary'
        ? customization.imageY
        : layer === 'secondary'
          ? customization.secondImageY
          : layer === 'rating'
            ? customization.ratingY
            : customization.nameY;

    dragRef.current = {
      layer,
      startX: e.clientX,
      startY: e.clientY,
      origX,
      origY,
    };
  }

  React.useEffect(() => {
    function onPointerMove(e: PointerEvent) {
      const current = dragRef.current;
      if (!current) return;
      const dx = Math.round(e.clientX - current.startX);
      const dy = Math.round(e.clientY - current.startY);
      setCustomization((prev) => {
        if (current.layer === 'primary') {
          return { ...prev, imageX: current.origX + dx, imageY: current.origY + dy };
        }
        if (current.layer === 'secondary') {
          return {
            ...prev,
            secondImageX: current.origX + dx,
            secondImageY: current.origY + dy,
          };
        }
        if (current.layer === 'rating') {
          return {
            ...prev,
            ratingX: current.origX + dx,
            ratingY: current.origY + dy,
          };
        }
        return { ...prev, nameX: current.origX + dx, nameY: current.origY + dy };
      });
    }
    function onPointerUp() {
      dragRef.current = null;
    }

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  function fileToDataUrl(file: File): Promise<string | null> {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () =>
        resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }

  async function runPrimaryBgRemoval(sourceFile: File) {
    setRemovingBg(true);
    setStatusMessage('Removing background with AI...');
    try {
      const cutout = await removeImageBackgroundInBrowser(sourceFile, {
        maxDimension: 1200,
        quality: 0.9,
      });
      const cutoutUrl = await fileToDataUrl(cutout);
      if (cutoutUrl) {
        setPlayer((p) => ({ ...p, photoUrl: cutoutUrl }));
        setCustomization((c) => ({ ...c, imageFit: 'contain' }));
        setStatusMessage('AI cutout applied (transparent WebP).');
      }
    } catch {
      setStatusMessage('AI background removal unavailable — kept original photo.');
    } finally {
      setRemovingBg(false);
    }
  }

  async function handleImagePick(
    file: File | undefined,
    target: 'primary' | 'secondary' | 'background'
  ) {
    if (!file) return;
    const webp = await compressImageFileInBrowser(file, {
      maxDimension: 1200,
      quality: 0.88,
    });
    const dataUrl = await fileToDataUrl(webp);
    if (!dataUrl) return;
    if (target === 'primary') {
      setRawPrimaryFile(webp);
      setPlayer((p) => ({ ...p, photoUrl: dataUrl }));
      setCustomization((c) => ({
        ...c,
        imageFit: autoCutoutOnUpload ? 'contain' : 'cover',
        imageX: 0,
        imageY: 0,
        imageScale: 1,
      }));
      if (autoCutoutOnUpload) {
        await runPrimaryBgRemoval(webp);
      }
    } else if (target === 'secondary') {
      setPlayer((p) => ({ ...p, secondPhotoUrl: dataUrl }));
    } else {
      setCustomization((c) => ({ ...c, customBackgroundUrl: dataUrl }));
    }
  }

  async function handleDownload() {
    setExporting(true);
    setStatusMessage(null);
    try {
      await downloadPlayerCardPng({ player, theme, customization });
      setStatusMessage('Downloaded 768 × 1086 PNG card.');
    } catch {
      setStatusMessage('Could not export card PNG on this device.');
    } finally {
      setExporting(false);
    }
  }

  async function handleShare() {
    setExporting(true);
    setStatusMessage(null);
    try {
      const blob = await renderPlayerCardToPngBlob({ player, theme, customization });
      const file = new File(
        [blob],
        `${player.fullName.trim().replace(/\s+/g, '_') || 'player'}_tkm_lelam.png`,
        { type: 'image/png' }
      );
      if (
        typeof navigator !== 'undefined' &&
        navigator.share &&
        navigator.canShare?.({ files: [file] })
      ) {
        await navigator.share({
          title: `${player.fullName} — TKM LELAM Card`,
          text: 'TKM LELAM · REGISTER. BID. BUILD YOUR XI.',
          files: [file],
        });
        setStatusMessage('Card shared.');
      } else {
        await downloadPlayerCardPng({ player, theme, customization });
        setStatusMessage('Browser share unavailable — downloaded PNG instead.');
      }
    } catch {
      setStatusMessage('Share cancelled.');
    } finally {
      setExporting(false);
    }
  }

  function handleReset() {
    setPlayer(DEFAULT_PLAYER);
    setCustomization({
      ...DEFAULT_CUSTOMIZATION,
      backgroundPreset: THEME_DEFAULT_BACKGROUND[theme],
    });
    setShowSecondImageControls(false);
    setStatusMessage('Studio reset to default values.');
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6C4DFF]/35 bg-[#6C4DFF]/10 px-3 py-1 text-[11px] font-semibold tracking-wider text-[#D1C4FF] uppercase">
          <Sparkles className="h-3.5 w-3.5" /> TKM LELAM Card Studio
        </span>
        <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[#F5F5F7] sm:text-3xl">
          Interactive Player Card Creator
        </h1>
        <p className="mx-auto mt-1.5 max-w-2xl text-xs text-[#9292A3] sm:text-sm">
          Drag the player photo, overall rating, or nameplate directly inside the card, customize fonts, backgrounds, and frame tiers, and export a print-ready 768×1086 PNG.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* LEFT COLUMN: Sticky Card Preview Canvas */}
        <div className="lg:sticky lg:top-20 lg:col-span-5">
          <div className="flex flex-col items-center rounded-2xl border border-[#292936] bg-[#12121A]/85 p-5 shadow-xl">
            <PlayerCard
              player={player}
              theme={theme}
              size="studio"
              interactive={false}
              customization={customization}
              dragHandlers={{ onPointerDownLayer: handlePointerDownLayer }}
            />

            <p className="mt-3 text-center text-[11px] text-[#9292A3]">
              Tip: Drag photo, OVR badge, or player name directly on the card to adjust alignment.
            </p>

            {/* Quick Theme Switcher */}
            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {(Object.keys(PLAYER_CARD_THEMES) as PlayerCardThemeId[]).map((tid) => (
                <button
                  key={tid}
                  type="button"
                  onClick={() => {
                    setTheme(tid);
                    setCustomization((c) => ({
                      ...c,
                      backgroundPreset: THEME_DEFAULT_BACKGROUND[tid],
                      customBackgroundUrl: null,
                    }));
                  }}
                  className={cn(
                    'rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition cursor-pointer',
                    theme === tid
                      ? 'border-[#6C4DFF] bg-[#6C4DFF]/20 text-[#D1C4FF]'
                      : 'border-[#292936] bg-[#0A0A0F] text-[#9292A3] hover:text-[#F5F5F7]'
                  )}
                >
                  {PLAYER_CARD_THEMES[tid].label}
                </button>
              ))}
            </div>

            {statusMessage && (
              <p className="mt-3 text-xs font-medium text-[#27C98A]">
                {statusMessage}
              </p>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Reverse-Engineered Control Panel */}
        <div className="space-y-5 rounded-2xl border border-[#292936] bg-[#12121A] p-5 sm:p-6 lg:col-span-7">
          {/* 1. Primary & Secondary Player Images */}
          <div className="space-y-3 border-b border-[#292936] pb-5">
            <h2 className="text-sm font-semibold text-[#F5F5F7]">1. Player Image</h2>
            <div className="flex flex-wrap gap-2.5">
              <input
                ref={primaryInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImagePick(e.target.files?.[0], 'primary')}
              />
              <Button
                type="button"
                variant="primary"
                size="sm"
                leftIcon={<Upload className="h-3.5 w-3.5" />}
                onClick={() => primaryInputRef.current?.click()}
              >
                Upload Image
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<Layers className="h-3.5 w-3.5" />}
                onClick={() => setShowSecondImageControls((v) => !v)}
              >
                {showSecondImageControls ? 'Hide 2nd Player Layer' : 'Add 2nd Player Layer'}
              </Button>

              {rawPrimaryFile && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  isLoading={removingBg}
                  leftIcon={<Wand2 className="h-3.5 w-3.5 text-[#A78BFA]" />}
                  onClick={() => runPrimaryBgRemoval(rawPrimaryFile)}
                >
                  Auto Remove BG (AI)
                </Button>
              )}

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#292936] bg-[#0A0A0F] px-2.5 py-1 text-[11px] font-medium text-[#D1C4FF]">
                <input
                  type="checkbox"
                  checked={autoCutoutOnUpload}
                  onChange={(e) => setAutoCutoutOnUpload(e.target.checked)}
                  className="accent-[#6C4DFF]"
                />
                Auto Remove BG on Upload
              </label>
            </div>

            {player.photoUrl && (
              <div className="space-y-3 pt-2 rounded-xl border border-[#292936] bg-[#0A0A0F]/60 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#D1C4FF]">
                    Square Framing & Scale
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setCustomization((c) => ({
                          ...c,
                          imageFit: 'cover',
                          imageX: 0,
                          imageY: 0,
                          imageScale: 1,
                        }))
                      }
                      className={cn(
                        'inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold cursor-pointer',
                        customization.imageFit === 'cover'
                          ? 'border-[#6C4DFF] bg-[#6C4DFF]/20 text-[#D1C4FF]'
                          : 'border-[#292936] bg-[#12121A] text-[#9292A3]'
                      )}
                    >
                      <Maximize2 className="h-3 w-3" />
                      Fill Square
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCustomization((c) => ({
                          ...c,
                          imageFit: 'contain',
                          imageX: 0,
                          imageY: 0,
                          imageScale: 1,
                        }))
                      }
                      className={cn(
                        'rounded-md border px-2.5 py-1 text-[11px] font-semibold cursor-pointer',
                        customization.imageFit === 'contain'
                          ? 'border-[#6C4DFF] bg-[#6C4DFF]/20 text-[#D1C4FF]'
                          : 'border-[#292936] bg-[#12121A] text-[#9292A3]'
                      )}
                    >
                      Fit Cutout
                    </button>
                    {rawPrimaryFile && (
                      <button
                        type="button"
                        onClick={async () => {
                          const origUrl = await fileToDataUrl(rawPrimaryFile);
                          if (origUrl) {
                            setPlayer((p) => ({ ...p, photoUrl: origUrl }));
                            setCustomization((c) => ({ ...c, imageFit: 'cover' }));
                          }
                        }}
                        className="rounded-md border border-[#292936] bg-[#12121A] px-2.5 py-1 text-[11px] text-[#9292A3] hover:text-[#F5F5F7] cursor-pointer"
                      >
                        Use Original
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-xs text-[#9292A3]">
                    <span className="flex justify-between">
                      <span>Scale / Zoom</span>
                      <span className="tabular-nums text-[#F5F5F7]">
                        {Math.round(customization.imageScale * 100)}%
                      </span>
                    </span>
                    <input
                      type="range"
                      min={50}
                      max={260}
                      value={Math.round(customization.imageScale * 100)}
                      onChange={(e) =>
                        setCustomization((c) => ({
                          ...c,
                          imageScale: Number(e.target.value) / 100,
                        }))
                      }
                      className="w-full accent-[#6C4DFF]"
                    />
                  </label>

                  <label className="space-y-1 text-xs text-[#9292A3]">
                    <span className="flex justify-between">
                      <span>Vertical Offset (Y)</span>
                      <span className="tabular-nums text-[#F5F5F7]">
                        {customization.imageY}px
                      </span>
                    </span>
                    <input
                      type="range"
                      min={-90}
                      max={90}
                      value={customization.imageY}
                      onChange={(e) =>
                        setCustomization((c) => ({
                          ...c,
                          imageY: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[#6C4DFF]"
                    />
                  </label>

                  <label className="space-y-1 text-xs text-[#9292A3]">
                    <span className="flex justify-between">
                      <span>Horizontal Offset (X)</span>
                      <span className="tabular-nums text-[#F5F5F7]">
                        {customization.imageX}px
                      </span>
                    </span>
                    <input
                      type="range"
                      min={-90}
                      max={90}
                      value={customization.imageX}
                      onChange={(e) =>
                        setCustomization((c) => ({
                          ...c,
                          imageX: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[#6C4DFF]"
                    />
                  </label>

                  <div className="flex items-end">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      leftIcon={<FlipHorizontal2 className="h-3.5 w-3.5" />}
                      onClick={() =>
                        setCustomization((c) => ({ ...c, imageFlipX: !c.imageFlipX }))
                      }
                    >
                      {customization.imageFlipX ? 'Flipped Horizontal' : 'Flip Horizontally'}
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {showSecondImageControls && (
              <div className="mt-3 rounded-xl border border-[#292936] bg-[#0A0A0F] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#D1C4FF]">
                    Second Player Background Portrait
                  </span>
                  <div className="flex gap-2">
                    <input
                      ref={secondaryInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImagePick(e.target.files?.[0], 'secondary')}
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => secondaryInputRef.current?.click()}
                    >
                      Upload 2nd Image
                    </Button>
                    {player.secondPhotoUrl && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setPlayer((p) => ({ ...p, secondPhotoUrl: null }))
                        }
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                </div>
                {player.secondPhotoUrl && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="space-y-1 text-xs text-[#9292A3]">
                      <span className="flex justify-between">
                        <span>2nd Image Size</span>
                        <span className="tabular-nums text-[#F5F5F7]">
                          {Math.round(customization.secondImageScale * 100)}%
                        </span>
                      </span>
                      <input
                        type="range"
                        min={50}
                        max={260}
                        value={Math.round(customization.secondImageScale * 100)}
                        onChange={(e) =>
                          setCustomization((c) => ({
                            ...c,
                            secondImageScale: Number(e.target.value) / 100,
                          }))
                        }
                        className="w-full accent-[#6C4DFF]"
                      />
                    </label>
                    <div className="flex items-end">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        leftIcon={<FlipHorizontal2 className="h-3.5 w-3.5" />}
                        onClick={() =>
                          setCustomization((c) => ({
                            ...c,
                            secondImageFlipX: !c.secondImageFlipX,
                          }))
                        }
                      >
                        Flip 2nd Image
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2. Player Name & Typography */}
          <div className="space-y-3 border-b border-[#292936] pb-5">
            <h2 className="text-sm font-semibold text-[#F5F5F7]">2. Player Name & Font</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs text-[#9292A3]">
                <span>Player Name</span>
                <input
                  type="text"
                  maxLength={22}
                  value={player.fullName}
                  onChange={(e) =>
                    setPlayer((p) => ({ ...p, fullName: e.target.value || 'PLAYER NAME' }))
                  }
                  className="w-full rounded-lg border border-[#292936] bg-[#0A0A0F] px-3 py-2 text-sm font-semibold text-[#F5F5F7] focus:border-[#6C4DFF] focus:outline-none"
                />
              </label>

              <label className="block space-y-1 text-xs text-[#9292A3]">
                <span>Font Style</span>
                <select
                  value={customization.fontStyle}
                  onChange={(e) =>
                    setCustomization((c) => ({
                      ...c,
                      fontStyle: e.target.value as CardFontStyleId,
                    }))
                  }
                  className="w-full rounded-lg border border-[#292936] bg-[#0A0A0F] px-3 py-2 text-sm text-[#F5F5F7] focus:border-[#6C4DFF] focus:outline-none"
                >
                  {CARD_FONT_OPTIONS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs text-[#9292A3]">
                <span className="flex justify-between">
                  <span>Name Size</span>
                  <span className="tabular-nums text-[#F5F5F7]">
                    {customization.nameSizePct}%
                  </span>
                </span>
                <input
                  type="range"
                  min={180}
                  max={680}
                  value={customization.nameSizePct}
                  onChange={(e) =>
                    setCustomization((c) => ({
                      ...c,
                      nameSizePct: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-[#6C4DFF]"
                />
              </label>

              <label className="flex items-center justify-between rounded-lg border border-[#292936] bg-[#0A0A0F] px-3 py-2 text-xs text-[#9292A3]">
                <span>Name Color</span>
                <input
                  type="color"
                  value={customization.nameColor}
                  onChange={(e) =>
                    setCustomization((c) => ({ ...c, nameColor: e.target.value }))
                  }
                  className="h-7 w-11 cursor-pointer rounded border-0 bg-transparent"
                />
              </label>
            </div>
          </div>

          {/* 3. Overall Rating, Position & Stars */}
          <div className="space-y-3 border-b border-[#292936] pb-5">
            <h2 className="text-sm font-semibold text-[#F5F5F7]">
              3. Overall Rating, Position & Stars
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <label className="block space-y-1 text-xs text-[#9292A3]">
                <span>Overall Rating</span>
                <input
                  type="number"
                  min={1}
                  max={999}
                  value={player.ovr ?? 85}
                  onChange={(e) =>
                    setPlayer((p) => ({ ...p, ovr: Number(e.target.value) || 85 }))
                  }
                  className="w-full rounded-lg border border-[#292936] bg-[#0A0A0F] px-3 py-2 text-sm font-bold tabular-nums text-[#F5F5F7] focus:border-[#6C4DFF] focus:outline-none"
                />
              </label>

              <label className="block space-y-1 text-xs text-[#9292A3]">
                <span>Position</span>
                <select
                  value={player.position}
                  onChange={(e) =>
                    setPlayer((p) => ({ ...p, position: e.target.value }))
                  }
                  className="w-full rounded-lg border border-[#292936] bg-[#0A0A0F] px-3 py-2 text-sm font-semibold text-[#F5F5F7] focus:border-[#6C4DFF] focus:outline-none"
                >
                  {CARD_POSITIONS.map((pos) => (
                    <option key={pos} value={pos}>
                      {pos}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1 text-xs text-[#9292A3]">
                <span>Star Tier (1–5)</span>
                <select
                  value={player.stars ?? 5}
                  onChange={(e) =>
                    setPlayer((p) => ({ ...p, stars: Number(e.target.value) }))
                  }
                  className="w-full rounded-lg border border-[#292936] bg-[#0A0A0F] px-3 py-2 text-sm text-[#F2B84B] focus:border-[#6C4DFF] focus:outline-none"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {'★'.repeat(n)} ({n} Star{n > 1 ? 's' : ''})
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs text-[#9292A3]">
                <span className="flex justify-between">
                  <span>Rating Size</span>
                  <span className="tabular-nums text-[#F5F5F7]">
                    {customization.ratingSizePct}%
                  </span>
                </span>
                <input
                  type="range"
                  min={70}
                  max={210}
                  value={customization.ratingSizePct}
                  onChange={(e) =>
                    setCustomization((c) => ({
                      ...c,
                      ratingSizePct: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-[#6C4DFF]"
                />
              </label>

              <label className="space-y-1 text-xs text-[#9292A3]">
                <span className="flex justify-between">
                  <span>Position Size</span>
                  <span className="tabular-nums text-[#F5F5F7]">
                    {customization.positionSizePct}%
                  </span>
                </span>
                <input
                  type="range"
                  min={60}
                  max={170}
                  value={customization.positionSizePct}
                  onChange={(e) =>
                    setCustomization((c) => ({
                      ...c,
                      positionSizePct: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-[#6C4DFF]"
                />
              </label>
            </div>
          </div>

          {/* 4. Background & Frame Controls */}
          <div className="space-y-3 border-b border-[#292936] pb-5">
            <h2 className="text-sm font-semibold text-[#F5F5F7]">
              4. Background & Card Frame
            </h2>
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<ImagePlus className="h-3.5 w-3.5" />}
                onClick={() => setBgModalOpen(true)}
              >
                Select Background
              </Button>

              <input
                ref={customBgInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImagePick(e.target.files?.[0], 'background')}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                leftIcon={<Upload className="h-3.5 w-3.5" />}
                onClick={() => customBgInputRef.current?.click()}
              >
                Upload Custom BG
              </Button>

              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#292936] bg-[#0A0A0F] px-3 py-1.5 text-xs font-medium text-[#F5F5F7]">
                <input
                  type="checkbox"
                  checked={customization.showFrame}
                  onChange={(e) =>
                    setCustomization((c) => ({ ...c, showFrame: e.target.checked }))
                  }
                  className="accent-[#6C4DFF]"
                />
                Show Frame
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#292936] bg-[#0A0A0F] px-3 py-1.5 text-xs font-medium text-[#F5F5F7]">
                <input
                  type="checkbox"
                  checked={!customization.minimalShowcase}
                  onChange={(e) =>
                    setCustomization((c) => ({
                      ...c,
                      minimalShowcase: !e.target.checked,
                    }))
                  }
                  className="accent-[#6C4DFF]"
                />
                Show TKM Stats & Price
              </label>
            </div>
          </div>

          {/* 5. Optional TKM Auction Details */}
          {!customization.minimalShowcase && (
            <div className="space-y-3 border-b border-[#292936] pb-5">
              <h2 className="text-sm font-semibold text-[#F5F5F7]">
                5. TKM LELAM Auction Strip
              </h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <label className="block space-y-1 text-xs text-[#9292A3]">
                  <span>Department</span>
                  <input
                    type="text"
                    maxLength={10}
                    value={player.department}
                    onChange={(e) =>
                      setPlayer((p) => ({ ...p, department: e.target.value.toUpperCase() }))
                    }
                    className="w-full rounded-lg border border-[#292936] bg-[#0A0A0F] px-2.5 py-1.5 text-xs text-[#F5F5F7]"
                  />
                </label>
                <label className="block space-y-1 text-xs text-[#9292A3]">
                  <span>Jersey #</span>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={player.jerseyNumber}
                    onChange={(e) =>
                      setPlayer((p) => ({
                        ...p,
                        jerseyNumber: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full rounded-lg border border-[#292936] bg-[#0A0A0F] px-2.5 py-1.5 text-xs tabular-nums text-[#F5F5F7]"
                  />
                </label>
                <label className="block space-y-1 text-xs text-[#9292A3]">
                  <span>Base Price (₹)</span>
                  <input
                    type="number"
                    step={500}
                    min={0}
                    value={player.basePrice}
                    onChange={(e) =>
                      setPlayer((p) => ({ ...p, basePrice: Number(e.target.value) || 0 }))
                    }
                    className="w-full rounded-lg border border-[#292936] bg-[#0A0A0F] px-2.5 py-1.5 text-xs tabular-nums text-[#F5F5F7]"
                  />
                </label>
                <label className="block space-y-1 text-xs text-[#9292A3]">
                  <span>Tournament</span>
                  <input
                    type="text"
                    maxLength={24}
                    value={player.tournamentName ?? ''}
                    onChange={(e) =>
                      setPlayer((p) => ({ ...p, tournamentName: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#292936] bg-[#0A0A0F] px-2.5 py-1.5 text-xs text-[#F5F5F7]"
                  />
                </label>
              </div>
              <div className="grid grid-cols-4 gap-2 pt-1">
                {(['pac', 'sho', 'dri', 'phy'] as const).map((statKey) => (
                  <label key={statKey} className="block space-y-1 text-[11px] text-[#9292A3]">
                    <span className="uppercase">{statKey}</span>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={player.stats?.[statKey] ?? 80}
                      onChange={(e) =>
                        setPlayer((p) => ({
                          ...p,
                          stats: {
                            ...(p.stats ?? {}),
                            [statKey]: Number(e.target.value) || 80,
                          },
                        }))
                      }
                      className="w-full rounded-lg border border-[#292936] bg-[#0A0A0F] px-2 py-1 text-xs font-bold tabular-nums text-[#F5F5F7]"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* 6. Export / Share / Reset Actions */}
          <div className="flex flex-wrap gap-3 pt-1">
            <Button
              type="button"
              variant="success"
              isLoading={exporting}
              leftIcon={<Download className="h-4 w-4" />}
              onClick={handleDownload}
            >
              Download Card (PNG)
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={exporting}
              leftIcon={<Share2 className="h-4 w-4" />}
              onClick={handleShare}
            >
              Share Card
            </Button>
            <Button
              type="button"
              variant="danger"
              leftIcon={<RotateCcw className="h-4 w-4" />}
              onClick={handleReset}
            >
              Reset
            </Button>
          </div>
        </div>
      </div>

      {/* Background Picker Modal */}
      {bgModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Select Card Background"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-2xl rounded-2xl border border-[#292936] bg-[#12121A] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#292936] pb-3">
              <div>
                <h3 className="text-base font-bold text-[#F5F5F7]">
                  Select Card Background Preset
                </h3>
                <p className="text-xs text-[#9292A3]">
                  Inspired by stadium, halftone, floodlight, and matchday card backdrops.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBgModalOpen(false)}
                className="rounded-lg p-1.5 text-[#9292A3] hover:bg-[#191923] hover:text-[#F5F5F7] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {(Object.keys(CARD_BACKGROUND_PRESETS) as CardBackgroundPresetId[]).map(
                (presetId) => {
                  const p = CARD_BACKGROUND_PRESETS[presetId];
                  const active =
                    !customization.customBackgroundUrl &&
                    customization.backgroundPreset === presetId;
                  return (
                    <button
                      key={presetId}
                      type="button"
                      onClick={() => {
                        setCustomization((c) => ({
                          ...c,
                          backgroundPreset: presetId,
                          customBackgroundUrl: null,
                        }));
                        setBgModalOpen(false);
                      }}
                      className={cn(
                        'group relative flex flex-col overflow-hidden rounded-xl border text-left transition cursor-pointer',
                        active
                          ? 'border-[#6C4DFF] ring-2 ring-[#6C4DFF]/40'
                          : 'border-[#292936] hover:border-[#A78BFA]/60'
                      )}
                    >
                      <div
                        className="h-24 w-full"
                        style={{
                          backgroundColor: '#0A0A0F',
                          backgroundImage: p.baseGradient,
                        }}
                      />
                      <div className="bg-[#0A0A0F] px-3 py-2">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-xs font-bold text-[#F5F5F7]">
                            {p.label}
                          </span>
                          {active && <Check className="h-3.5 w-3.5 text-[#27C98A]" />}
                        </div>
                        <span className="text-[10px] tracking-wider text-[#9292A3]">
                          {p.seriesTag}
                        </span>
                      </div>
                    </button>
                  );
                }
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
