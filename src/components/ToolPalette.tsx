import type { DragEvent } from 'react';
import {
  DoorOpen,
  Hexagon,
  LayoutGrid,
  Lightbulb,
  Minus,
  MousePointer2,
  Pentagon,
  Sparkles,
  Type,
} from 'lucide-react';
import { TOOL_ITEMS, type ToolItem } from '../constants/tools';
import type { ToolType } from '../types/editor';

interface ToolPaletteProps {
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
}

function ToolIcon({ tool }: { tool: ToolType }) {
  switch (tool) {
    case 'select':
      return <MousePointer2 className="h-4 w-4" />;
    case 'rect-room':
      return <LayoutGrid className="h-4 w-4" />;
    case 'hex-room':
      return <Hexagon className="h-4 w-4" />;
    case 'custom-shape':
      return <Sparkles className="h-4 w-4" />;
    case 'floor-outline':
      return <Pentagon className="h-4 w-4" />;
    case 'wall-line':
      return <Minus className="h-4 w-4" />;
    case 'point-light':
      return <Lightbulb className="h-4 w-4" />;
    case 'linear-light':
      return (
        <span className="inline-block h-2 w-5 rounded-full border-2 border-current" />
      );
    case 'door':
      return <DoorOpen className="h-4 w-4" />;
    case 'text':
      return <Type className="h-4 w-4" />;
  }
}

const CATEGORIES: Array<{ id: ToolItem['category']; label: string }> = [
  { id: 'draw', label: 'DRAW' },
  { id: 'lighting', label: 'LIGHTING' },
  { id: 'other', label: 'OTHER' },
];

export function ToolPalette({ activeTool, onSelectTool }: ToolPaletteProps) {
  const handleDragStart = (e: DragEvent<HTMLButtonElement>, item: ToolItem) => {
    if (!item.draggable) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData('application/svg-pro-tool', item.id);
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <aside className="flex w-64 shrink-0 flex-col overflow-y-auto border-r border-slate-200 bg-white p-4">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-slate-900">
          Add to the floor
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Pick an item, then click or drag onto the grid.
        </p>
      </div>

      <div className="space-y-5">
        {CATEGORIES.map((category) => {
          const items = TOOL_ITEMS.filter((t) => t.category === category.id);
          return (
            <section key={category.id}>
              <h3 className="mb-2 text-[11px] font-semibold tracking-wider text-slate-500">
                {category.label}
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {items.map((item) => {
                  const isActive = activeTool === item.id;
                  const isLighting = item.category === 'lighting';
                  return (
                    <button
                      key={item.id}
                      type="button"
                      draggable={item.draggable}
                      onDragStart={(e) => handleDragStart(e, item)}
                      onClick={() => onSelectTool(item.id)}
                      title={item.hint}
                      className={`group flex flex-col items-center justify-center gap-2 rounded-xl border px-2 py-3 text-center transition ${
                        isActive
                          ? 'border-blue-500 bg-blue-50/70 text-blue-700 shadow-xs ring-1 ring-blue-500/20'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                          isActive
                            ? isLighting
                              ? 'bg-amber-100 text-blue-700'
                              : 'bg-blue-100 text-blue-700'
                            : isLighting
                              ? 'bg-amber-50 text-slate-700 group-hover:bg-amber-100'
                              : 'bg-slate-100 text-slate-700 group-hover:bg-slate-200/70'
                        }`}
                      >
                        <ToolIcon tool={item.id} />
                      </span>
                      <span className="text-xs font-medium leading-tight">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </aside>
  );
}

