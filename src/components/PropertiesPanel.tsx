import { useEffect, useState, type KeyboardEvent } from 'react';
import { Copy, Eye, EyeOff, Lock, RotateCw, Sparkles, Trash2, Unlock } from 'lucide-react';
import { NumberInput } from './NumberInput';
import { sanitizeSvgId } from '../utils/elements';
import type {
  CanvasConfig,
  FloorElement,
  LayerConfig,
  LayerId,
  Point,
} from '../types/editor';

interface PropertiesPanelProps {
  config: CanvasConfig;
  layers: LayerConfig[];
  selectedElements: FloorElement[];
  hasBackgroundImage: boolean;
  bgOpacity: number;
  bgScale: number;
  bgOffset: Point;
  bgThreshold: number;
  isTracing: boolean;
  includeBgInExport: boolean;
  onChangeBgOpacity: (opacity: number) => void;
  onChangeBgScale: (scale: number) => void;
  onChangeBgOffset: (offset: Point) => void;
  onChangeBgThreshold: (threshold: number) => void;
  onAutoTraceImage: () => void;
  onToggleIncludeBgInExport: () => void;
  onClearBgImage: () => void;
  onUpdateConfig: (patch: Partial<CanvasConfig>) => void;
  onToggleLayerVisible: (id: LayerId) => void;
  onToggleLayerLock: (id: LayerId) => void;
  onUpdateElements: (ids: string[], patch: Partial<FloorElement>) => void;
  onRenameElementId: (oldId: string, newId: string) => void;
  allElementIds: string[];
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
}

const COLOR_SWATCHES = [
  '#0f172a',
  '#94a3b8',
  '#2563eb',
  '#16a34a',
  '#eab308',
  '#db2777',
  '#9a3412',
  '#06b6d4',
  '#bbf7d0',
  '#fde68a',
];

function IdInput({
  value,
  allElementIds,
  onRename,
}: {
  value: string;
  allElementIds: string[];
  onRename: (nextId: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) setDraft(value);
  }, [value, isFocused]);

  const candidate = draft.trim() ? sanitizeSvgId(draft) : '';
  const isDuplicate =
    Boolean(candidate) &&
    candidate !== value &&
    allElementIds.includes(candidate);

  const commit = () => {
    if (!draft.trim()) {
      setDraft(value);
      return;
    }
    const nextId = sanitizeSvgId(draft);
    if (nextId !== value && allElementIds.includes(nextId)) {
      setDraft(value);
      return;
    }
    setDraft(nextId);
    if (nextId !== value) {
      onRename(nextId);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      commit();
      (e.currentTarget as HTMLInputElement).blur();
    } else if (e.key === 'Escape') {
      setDraft(value);
      (e.currentTarget as HTMLInputElement).blur();
    }
  };

  return (
    <div className="space-y-1">
      <input
        type="text"
        value={draft}
        onFocus={() => setIsFocused(true)}
        onBlur={() => {
          setIsFocused(false);
          commit();
        }}
        onKeyDown={handleKeyDown}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="e.g. light-west-1"
        className={`w-full rounded-md border bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 focus:outline-none ${
          isDuplicate
            ? 'border-red-400 focus:border-red-500'
            : 'border-slate-200 focus:border-blue-500'
        }`}
      />
      {isDuplicate && (
        <p className="text-[10px] text-red-600">
          ID &ldquo;{candidate}&rdquo; is already used by another element.
        </p>
      )}
    </div>
  );
}

export function PropertiesPanel({
  config,
  layers,
  selectedElements,
  hasBackgroundImage,
  bgOpacity,
  bgScale,
  bgOffset,
  bgThreshold,
  isTracing,
  includeBgInExport,
  onChangeBgOpacity,
  onChangeBgScale,
  onChangeBgOffset,
  onChangeBgThreshold,
  onAutoTraceImage,
  onToggleIncludeBgInExport,
  onClearBgImage,
  onUpdateConfig,
  onToggleLayerVisible,
  onToggleLayerLock,
  onUpdateElements,
  onRenameElementId,
  allElementIds,
  onDuplicateSelected,
  onDeleteSelected,
}: PropertiesPanelProps) {
  const single = selectedElements.length === 1 ? selectedElements[0] : null;
  const multi = selectedElements.length > 1;
  const selectedIds = selectedElements.map((e) => e.id);

  return (
    <aside className="flex w-72 shrink-0 flex-col overflow-y-auto border-l border-slate-200 bg-white p-4">
      {single ? (
        <div className="space-y-4">
          {/* Header & Actions */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold capitalize text-slate-900">
                {single.type.replace('-', ' ')}
              </h2>
              <p className="text-[11px] text-slate-500">Customize properties</p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onDuplicateSelected}
                title="Duplicate (Ctrl+D)"
                className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateElements([single.id], { locked: !single.locked })
                }
                title={single.locked ? 'Unlock' : 'Lock'}
                className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
              >
                {single.locked ? (
                  <Lock className="h-3.5 w-3.5 text-amber-600" />
                ) : (
                  <Unlock className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={onDeleteSelected}
                title="Delete (Del)"
                className="rounded-md border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* SVG Element ID */}
          <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                SVG Element ID
              </h3>
              <span className="text-[10px] text-slate-400">
                For switch / alert color
              </span>
            </div>
            <IdInput
              value={single.id}
              allElementIds={allElementIds}
              onRename={(nextId) => onRenameElementId(single.id, nextId)}
            />
          </section>

          {/* Label / Text Editor */}
          {single.type === 'text' && (
            <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
              <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Text Label
              </h3>
              <input
                type="text"
                value={single.text}
                onChange={(e) =>
                  onUpdateElements([single.id], { text: e.target.value })
                }
                className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[11px] text-slate-600">Font Size</span>
                  <NumberInput
                    min={8}
                    max={72}
                    value={single.fontSize}
                    onChange={(fontSize) =>
                      onUpdateElements([single.id], { fontSize })
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-slate-600">Text Color</span>
                  <input
                    type="color"
                    value={single.color}
                    onChange={(e) =>
                      onUpdateElements([single.id], { color: e.target.value })
                    }
                    className="mt-1 h-7 w-full cursor-pointer rounded border border-slate-200 bg-white p-0.5"
                  />
                </label>
              </div>
            </section>
          )}

          {(single.type === 'rect-room' ||
            single.type === 'hex-room' ||
            single.type === 'custom-shape') && (
            <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
              <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Room / Zone Label
              </h3>
              <input
                type="text"
                placeholder="Enter label (e.g. Office, Conference)"
                value={single.label ?? ''}
                onChange={(e) =>
                  onUpdateElements([single.id], { label: e.target.value })
                }
                className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[11px] text-slate-600">Font Size</span>
                  <NumberInput
                    min={8}
                    max={48}
                    value={single.labelSize ?? 13}
                    onChange={(labelSize) =>
                      onUpdateElements([single.id], { labelSize })
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-slate-600">Label Color</span>
                  <input
                    type="color"
                    value={single.labelColor ?? '#1e293b'}
                    onChange={(e) =>
                      onUpdateElements([single.id], {
                        labelColor: e.target.value,
                      })
                    }
                    className="mt-1 h-7 w-full cursor-pointer rounded border border-slate-200 bg-white p-0.5"
                  />
                </label>
              </div>
            </section>
          )}

          {/* Position, Dimensions & Rotation */}
          <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
            <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Position &amp; Size
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[11px] text-slate-600">X (m)</span>
                <input
                  type="number"
                  step={0.5}
                  value={Number(single.x.toFixed(2))}
                  onChange={(e) =>
                    onUpdateElements([single.id], {
                      x: Number(e.target.value) || 0,
                    })
                  }
                  className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-600">Y (m)</span>
                <input
                  type="number"
                  step={0.5}
                  value={Number(single.y.toFixed(2))}
                  onChange={(e) =>
                    onUpdateElements([single.id], {
                      y: Number(e.target.value) || 0,
                    })
                  }
                  className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs"
                />
              </label>
            </div>

            {single.type === 'rect-room' && (
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[11px] text-slate-600">Width (m)</span>
                  <input
                    type="number"
                    min={0.5}
                    step={0.5}
                    value={Number(single.width.toFixed(2))}
                    onChange={(e) =>
                      onUpdateElements([single.id], {
                        width: Math.max(0.5, Number(e.target.value) || 1),
                      })
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-slate-600">Height (m)</span>
                  <input
                    type="number"
                    min={0.5}
                    step={0.5}
                    value={Number(single.height.toFixed(2))}
                    onChange={(e) =>
                      onUpdateElements([single.id], {
                        height: Math.max(0.5, Number(e.target.value) || 1),
                      })
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs"
                  />
                </label>
              </div>
            )}

            {(single.type === 'hex-room' || single.type === 'point-light') && (
              <label className="block">
                <span className="text-[11px] text-slate-600">Radius (m)</span>
                <input
                  type="number"
                  min={0.15}
                  step={0.1}
                  value={Number(single.radius.toFixed(2))}
                  onChange={(e) =>
                    onUpdateElements([single.id], {
                      radius: Math.max(0.15, Number(e.target.value) || 0.35),
                    })
                  }
                  className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs"
                />
              </label>
            )}

            {single.type === 'linear-light' && (
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[11px] text-slate-600">Length (m)</span>
                  <input
                    type="number"
                    min={0.5}
                    step={0.2}
                    value={Number(single.length.toFixed(2))}
                    onChange={(e) =>
                      onUpdateElements([single.id], {
                        length: Math.max(0.5, Number(e.target.value) || 2),
                      })
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-slate-600">
                    Thickness (m)
                  </span>
                  <input
                    type="number"
                    min={0.2}
                    step={0.05}
                    value={Number(single.thickness.toFixed(2))}
                    onChange={(e) =>
                      onUpdateElements([single.id], {
                        thickness: Math.max(
                          0.2,
                          Number(e.target.value) || 0.55,
                        ),
                      })
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs"
                  />
                </label>
              </div>
            )}

            {single.type === 'door' && (
              <div className="flex items-end gap-2">
                <label className="block flex-1">
                  <span className="text-[11px] text-slate-600">Width (m)</span>
                  <input
                    type="number"
                    min={0.5}
                    step={0.2}
                    value={Number(single.width.toFixed(2))}
                    onChange={(e) =>
                      onUpdateElements([single.id], {
                        width: Math.max(0.5, Number(e.target.value) || 2),
                      })
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs"
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateElements([single.id], { flip: !single.flip })
                  }
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  Flip Swing
                </button>
              </div>
            )}

            {/* Rotation */}
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-600">Rotation (°)</span>
                <span className="text-[11px] font-medium text-slate-700">
                  {Math.round(single.rotation)}°
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1.5">
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={single.rotation}
                  onChange={(e) =>
                    onUpdateElements([single.id], {
                      rotation: Number(e.target.value),
                    })
                  }
                  className="flex-1 accent-blue-600"
                />
                <button
                  type="button"
                  onClick={() =>
                    onUpdateElements([single.id], {
                      rotation: (single.rotation + 45) % 360,
                    })
                  }
                  title="Rotate +45°"
                  className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100"
                >
                  <RotateCw className="h-3 w-3" />
                </button>
              </div>
            </div>
          </section>

          {/* Line & Fill Style */}
          {single.type !== 'text' && (
            <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
              <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Line &amp; Fill Style
              </h3>

              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-600">Line Color</span>
                  <input
                    type="color"
                    value={single.stroke === 'none' ? '#000000' : single.stroke}
                    onChange={(e) =>
                      onUpdateElements([single.id], { stroke: e.target.value })
                    }
                    className="h-6 w-10 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
                  />
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {COLOR_SWATCHES.map((c) => (
                    <button
                      key={`s-${c}`}
                      type="button"
                      onClick={() =>
                        onUpdateElements([single.id], { stroke: c })
                      }
                      style={{ backgroundColor: c }}
                      className={`h-4 w-4 rounded-full border ${
                        single.stroke === c
                          ? 'ring-2 ring-blue-500 ring-offset-1'
                          : 'border-slate-300'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[11px] text-slate-600">Line Width</span>
                  <input
                    type="number"
                    min={0.5}
                    max={12}
                    step={0.5}
                    value={single.strokeWidth}
                    onChange={(e) =>
                      onUpdateElements([single.id], {
                        strokeWidth: Math.max(0.5, Number(e.target.value) || 2),
                      })
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-slate-600">Line Style</span>
                  <select
                    value={single.strokeDasharray ?? ''}
                    onChange={(e) =>
                      onUpdateElements([single.id], {
                        strokeDasharray: e.target.value || undefined,
                      })
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs"
                  >
                    <option value="">Solid</option>
                    <option value="6 4">Dashed</option>
                    <option value="2 3">Dotted</option>
                  </select>
                </label>
              </div>

              {single.type !== 'wall-line' && single.type !== 'door' && (
                <>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-slate-600">
                      Fill Color
                    </span>
                    <input
                      type="color"
                      value={
                        single.fill === 'none' ? '#ffffff' : single.fill
                      }
                      onChange={(e) =>
                        onUpdateElements([single.id], {
                          fill: e.target.value,
                          fillOpacity:
                            single.fillOpacity === 0 ? 0.5 : single.fillOpacity,
                        })
                      }
                      className="h-6 w-10 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-slate-600">
                        Fill Opacity
                      </span>
                      <span className="text-[11px] font-medium text-slate-700">
                        {Math.round(single.fillOpacity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={single.fillOpacity}
                      onChange={(e) =>
                        onUpdateElements([single.id], {
                          fillOpacity: Number(e.target.value),
                        })
                      }
                      className="mt-1 w-full accent-blue-600"
                    />
                  </div>
                </>
              )}
            </section>
          )}

          {/* Layer Assignment */}
          <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <label className="block">
              <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Layer
              </span>
              <select
                value={single.layer}
                onChange={(e) =>
                  onUpdateElements([single.id], {
                    layer: e.target.value as LayerId,
                  })
                }
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
              >
                {layers.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </label>
          </section>
        </div>
      ) : multi ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                {selectedElements.length} Items Selected
              </h2>
              <p className="text-[11px] text-slate-500">Bulk edit style</p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onDuplicateSelected}
                title="Duplicate All (Ctrl+D)"
                className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onDeleteSelected}
                title="Delete All (Del)"
                className="rounded-md border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-3">
            <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Bulk Style
            </h3>
            <div>
              <span className="text-[11px] text-slate-600">Line Color</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {COLOR_SWATCHES.map((c) => (
                  <button
                    key={`ms-${c}`}
                    type="button"
                    onClick={() => onUpdateElements(selectedIds, { stroke: c })}
                    style={{ backgroundColor: c }}
                    className="h-5 w-5 rounded-full border border-slate-300 hover:scale-110 transition"
                  />
                ))}
              </div>
            </div>
            <div>
              <span className="text-[11px] text-slate-600">Fill Color</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {COLOR_SWATCHES.map((c) => (
                  <button
                    key={`mf-${c}`}
                    type="button"
                    onClick={() =>
                      onUpdateElements(selectedIds, { fill: c, fillOpacity: 1 })
                    }
                    style={{ backgroundColor: c }}
                    className="h-5 w-5 rounded-full border border-slate-300 hover:scale-110 transition"
                  />
                ))}
              </div>
            </div>
            <label className="block">
              <span className="text-[11px] text-slate-600">
                Set Rotation (°)
              </span>
              <input
                type="number"
                step={15}
                defaultValue={0}
                onChange={(e) =>
                  onUpdateElements(selectedIds, {
                    rotation: Number(e.target.value) || 0,
                  })
                }
                className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs"
              />
            </label>
          </section>
        </div>
      ) : (
        <>
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Inspector</h2>
            <p className="mt-1 text-xs text-slate-500">
              Select an object on the canvas to edit its label, line, fill, or
              angle.
            </p>
          </div>

          <div className="space-y-5">
            <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <h3 className="mb-3 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Floor &amp; Grid Scale
              </h3>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="text-[11px] font-medium text-slate-600">
                    Width (m)
                  </span>
                  <input
                    type="number"
                    min={5}
                    max={200}
                    value={config.widthMeters}
                    onChange={(e) =>
                      onUpdateConfig({
                        widthMeters: Math.max(5, Number(e.target.value) || 40),
                      })
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="text-[11px] font-medium text-slate-600">
                    Height (m)
                  </span>
                  <input
                    type="number"
                    min={5}
                    max={200}
                    value={config.heightMeters}
                    onChange={(e) =>
                      onUpdateConfig({
                        heightMeters: Math.max(5, Number(e.target.value) || 28),
                      })
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                  />
                </label>
              </div>

              <label className="mt-2.5 block">
                <span className="text-[11px] font-medium text-slate-600">
                  Grid Snap Step
                </span>
                <select
                  value={config.gridStepMeters}
                  onChange={(e) =>
                    onUpdateConfig({ gridStepMeters: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                >
                  <option value={0.25}>0.25 m</option>
                  <option value={0.5}>0.5 m</option>
                  <option value={1}>1 m</option>
                  <option value={2}>2 m</option>
                </select>
              </label>
            </section>

            {hasBackgroundImage && (
              <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    Background Image
                  </h3>
                  <button
                    type="button"
                    onClick={onClearBgImage}
                    className="text-[11px] font-medium text-red-600 hover:underline"
                  >
                    Remove
                  </button>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-slate-600">Opacity</span>
                    <span className="text-[11px] font-medium text-slate-700">
                      {Math.round(bgOpacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={bgOpacity}
                    onChange={(e) => onChangeBgOpacity(Number(e.target.value))}
                    className="mt-1 w-full accent-blue-600"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-slate-600">Scale</span>
                    <span className="text-[11px] font-medium text-slate-700">
                      {Math.round(bgScale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.25}
                    max={2}
                    step={0.05}
                    value={bgScale}
                    onChange={(e) => onChangeBgScale(Number(e.target.value))}
                    className="mt-1 w-full accent-blue-600"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[11px] text-slate-600">Offset X (m)</span>
                    <NumberInput
                      step={0.5}
                      value={bgOffset.x}
                      onChange={(x) => onChangeBgOffset({ ...bgOffset, x })}
                      className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-slate-600">Offset Y (m)</span>
                    <NumberInput
                      step={0.5}
                      value={bgOffset.y}
                      onChange={(y) => onChangeBgOffset({ ...bgOffset, y })}
                      className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs"
                    />
                  </label>
                </div>
                <div className="border-t border-slate-200 pt-2.5 space-y-2">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-slate-600">Trace Sensitivity</span>
                      <span className="text-[11px] font-medium text-slate-700">
                        {bgThreshold}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={60}
                      max={230}
                      step={5}
                      value={bgThreshold}
                      onChange={(e) => onChangeBgThreshold(Number(e.target.value))}
                      className="mt-1 w-full accent-blue-600"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={isTracing}
                    onClick={onAutoTraceImage}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white shadow-2xs transition hover:bg-blue-700 disabled:opacity-60"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {isTracing ? 'Tracing...' : 'Auto-Trace to Editable SVG'}
                  </button>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={includeBgInExport}
                    onChange={onToggleIncludeBgInExport}
                    className="rounded border-slate-300 accent-blue-600"
                  />
                  Include in SVG Export
                </label>
              </section>
            )}

            <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <h3 className="mb-2.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Layers
              </h3>
              <div className="space-y-1.5">
                {layers.map((layer) => (
                  <div
                    key={layer.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                  >
                    <span className="text-xs font-medium text-slate-700">
                      {layer.name}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onToggleLayerVisible(layer.id)}
                        title={layer.visible ? 'Hide layer' : 'Show layer'}
                        className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                      >
                        {layer.visible ? (
                          <Eye className="h-3.5 w-3.5" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5 text-slate-300" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleLayerLock(layer.id)}
                        title={layer.locked ? 'Unlock layer' : 'Lock layer'}
                        className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                      >
                        {layer.locked ? (
                          <Lock className="h-3.5 w-3.5 text-amber-600" />
                        ) : (
                          <Unlock className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </aside>
  );
}
