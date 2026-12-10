import { useRef, type ChangeEvent } from 'react';
import {
  Download,
  FileCode2,
  FolderOpen,
  Grid3X3,
  ImagePlus,
  LayoutTemplate,
  Magnet,
  Maximize2,
  Redo2,
  Save,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { CanvasConfig } from '../types/editor';

interface TopToolbarProps {
  config: CanvasConfig;
  zoom: number;
  canUndo: boolean;
  canRedo: boolean;
  hasBackgroundImage: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onToggleGrid: () => void;
  onToggleSnap: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  onLoadSample: () => void;
  onSaveJson: () => void;
  onLoadJson: (file: File) => void;
  onImportEditableSvg: (file: File) => void;
  onUploadBgImage: (file: File) => void;
  onClearBgImage: () => void;
  onDownloadSvg: () => void;
}

export function TopToolbar({
  config,
  zoom,
  canUndo,
  canRedo,
  hasBackgroundImage,
  onUndo,
  onRedo,
  onToggleGrid,
  onToggleSnap,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  onLoadSample,
  onSaveJson,
  onLoadJson,
  onImportEditableSvg,
  onUploadBgImage,
  onClearBgImage,
  onDownloadSvg,
}: TopToolbarProps) {
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const svgInputRef = useRef<HTMLInputElement>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);

  const handleJsonChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onLoadJson(file);
    e.target.value = '';
  };

  const handleSvgChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onImportEditableSvg(file);
    e.target.value = '';
  };

  const handleImgChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onUploadBgImage(file);
    e.target.value = '';
  };

  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4">
      <div className="flex items-center gap-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600 text-xs font-bold text-white shadow-xs">
            S
          </div>
          <div>
            <h1 className="text-sm font-semibold leading-none text-slate-900">
              SVG Pro
            </h1>
            <p className="text-[11px] text-slate-500">
              Floor Plan &amp; Lighting Editor
            </p>
          </div>
        </div>

        <div className="mx-1 h-5 w-px bg-slate-200" />

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo (Ctrl+Z)"
            className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:bg-transparent"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo (Ctrl+Y)"
            className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:bg-transparent"
          >
            <Redo2 className="h-4 w-4" />
          </button>
        </div>

        <div className="mx-1 h-5 w-px bg-slate-200" />

        <button
          type="button"
          onClick={onLoadSample}
          title="Load sample octagonal office floor plan"
          className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <LayoutTemplate className="h-3.5 w-3.5 text-blue-600" />
          Sample Plan
        </button>

        <input
          ref={svgInputRef}
          type="file"
          accept=".svg,image/svg+xml"
          onChange={handleSvgChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => svgInputRef.current?.click()}
          title="Import .svg file as editable shapes, lines & text"
          className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <FileCode2 className="h-3.5 w-3.5 text-slate-500" />
          Import SVG
        </button>

        <input
          ref={imgInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          onChange={handleImgChange}
          className="hidden"
        />
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => imgInputRef.current?.click()}
            title="Upload PNG/JPG floor plan image to trace or annotate"
            className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ImagePlus className="h-3.5 w-3.5 text-slate-500" />
            Upload Image
          </button>
          {hasBackgroundImage && (
            <button
              type="button"
              onClick={onClearBgImage}
              title="Remove background image"
              className="rounded-md border border-slate-200 p-1 text-slate-500 hover:bg-red-50 hover:text-red-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleGrid}
          className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
            config.showGrid
              ? 'border-blue-200 bg-blue-50 text-blue-700'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
          title="Toggle grid visibility"
        >
          <Grid3X3 className="h-3.5 w-3.5" />
          Grid
        </button>

        <button
          type="button"
          onClick={onToggleSnap}
          className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
            config.snapToGrid
              ? 'border-blue-200 bg-blue-50 text-blue-700'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
          title="Snap objects to grid"
        >
          <Magnet className="h-3.5 w-3.5" />
          Snap ({config.gridStepMeters}m)
        </button>

        <div className="mx-1 h-5 w-px bg-slate-200" />

        <div className="flex items-center rounded-md border border-slate-200 bg-slate-50 p-0.5">
          <button
            type="button"
            onClick={onZoomOut}
            className="rounded p-1 text-slate-600 hover:bg-white hover:shadow-2xs"
            title="Zoom out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-12 text-center text-xs font-medium text-slate-700">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={onZoomIn}
            className="rounded p-1 text-slate-600 hover:bg-white hover:shadow-2xs"
            title="Zoom in"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onZoomReset}
            className="rounded p-1 text-slate-600 hover:bg-white hover:shadow-2xs"
            title="Reset zoom & center"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mx-1 h-5 w-px bg-slate-200" />

        <input
          ref={jsonInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleJsonChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={onSaveJson}
          title="Save project JSON"
          className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
        >
          <Save className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => jsonInputRef.current?.click()}
          title="Open project JSON"
          className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
        >
          <FolderOpen className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onDownloadSvg}
          title="Download clean SVG file"
          className="flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white shadow-2xs transition hover:bg-blue-700"
        >
          <Download className="h-3.5 w-3.5" />
          Download SVG
        </button>
      </div>
    </header>
  );
}
