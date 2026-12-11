import { useCallback, useEffect, useState } from 'react';
import { FloorCanvas } from './components/FloorCanvas';
import { PropertiesPanel } from './components/PropertiesPanel';
import { ToolPalette } from './components/ToolPalette';
import { TopToolbar } from './components/TopToolbar';
import { SAMPLE_FLOOR_PLAN_ELEMENTS } from './constants/sampleFloorPlan';
import { DEFAULT_CANVAS_CONFIG, DEFAULT_LAYERS } from './constants/tools';
import type {
  CanvasConfig,
  FloorElement,
  LayerConfig,
  LayerId,
  Point,
  ToolType,
} from './types/editor';
import { createId } from './utils/elements';
import { downloadTextFile, generateCleanSvg } from './utils/exportSvg';
import { parseSvgToElements } from './utils/importSvg';
import { traceImageToElements } from './utils/traceImage';

export function App() {
  const [config, setConfig] = useState<CanvasConfig>(DEFAULT_CANVAS_CONFIG);
  const [layers, setLayers] = useState<LayerConfig[]>(DEFAULT_LAYERS);
  const [elements, setElements] = useState<FloorElement[]>([]);
  const [backgroundImageUrl, setBackgroundImageUrl] = useState<string | null>(
    null,
  );
  const [bgOpacity, setBgOpacity] = useState<number>(0.75);
  const [bgScale, setBgScale] = useState<number>(1);
  const [bgOffset, setBgOffset] = useState<Point>({ x: 0, y: 0 });
  const [bgThreshold, setBgThreshold] = useState<number>(165);
  const [isTracing, setIsTracing] = useState<boolean>(false);
  const [includeBgInExport, setIncludeBgInExport] = useState<boolean>(true);
  const [past, setPast] = useState<FloorElement[][]>([]);
  const [future, setFuture] = useState<FloorElement[][]>([]);
  const [clipboard, setClipboard] = useState<FloorElement[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeTool, setActiveTool] = useState<ToolType>('select');
  const [zoom, setZoom] = useState<number>(0.85);
  const [pan, setPan] = useState<Point>({ x: 40, y: 32 });

  const commitElements = useCallback(
    (updater: (prev: FloorElement[]) => FloorElement[]) => {
      setElements((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        setPast((p) => [...p.slice(-49), prev]);
        setFuture([]);
        return next;
      });
    },
    [],
  );

  const commitSnapshot = useCallback((beforeDrag: FloorElement[]) => {
    setElements((current) => {
      if (current === beforeDrag) return current;
      setPast((p) => [...p.slice(-49), beforeDrag]);
      setFuture([]);
      return current;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const previous = p[p.length - 1];
      setFuture((f) => [elements, ...f]);
      setElements(previous);
      setSelectedIds([]);
      return p.slice(0, -1);
    });
  }, [elements]);

  const handleRedo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setPast((p) => [...p, elements]);
      setElements(next);
      setSelectedIds([]);
      return f.slice(1);
    });
  }, [elements]);

  const handleUpdateConfig = (patch: Partial<CanvasConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleToggleLayerVisible = (id: LayerId) => {
    setLayers((prev) =>
      prev.map((layer) =>
        layer.id === id ? { ...layer, visible: !layer.visible } : layer,
      ),
    );
  };

  const handleToggleLayerLock = (id: LayerId) => {
    setLayers((prev) =>
      prev.map((layer) =>
        layer.id === id ? { ...layer, locked: !layer.locked } : layer,
      ),
    );
  };

  const handleAddElement = (element: FloorElement) => {
    commitElements((prev) => [...prev, element]);
    setSelectedIds([element.id]);
  };

  const handleUpdateElements = (
    ids: string[],
    patch: Partial<FloorElement>,
  ) => {
    commitElements((prev) =>
      prev.map((el) =>
        ids.includes(el.id) ? ({ ...el, ...patch } as FloorElement) : el,
      ),
    );
  };

  const handleRenameElementId = (oldId: string, newId: string) => {
    commitElements((prev) =>
      prev.map((el) => (el.id === oldId ? { ...el, id: newId } : el)),
    );
    setSelectedIds((prev) => prev.map((id) => (id === oldId ? newId : id)));
  };

  const handleDuplicateSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const toDup = elements.filter((el) => selectedIds.includes(el.id));
    const clones = toDup.map((el) => ({
      ...el,
      id: createId(),
      x: el.x + 1,
      y: el.y + 1,
    }));
    commitElements((prev) => [...prev, ...clones]);
    setSelectedIds(clones.map((c) => c.id));
  }, [commitElements, elements, selectedIds]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    commitElements((prev) => prev.filter((el) => !selectedIds.includes(el.id)));
    setSelectedIds([]);
  }, [commitElements, selectedIds]);

  const handleLoadSample = () => {
    commitElements(() => SAMPLE_FLOOR_PLAN_ELEMENTS);
    setSelectedIds([]);
    setActiveTool('select');
  };

  const handleSaveJson = () => {
    const payload = JSON.stringify({ config, layers, elements }, null, 2);
    downloadTextFile('floor-plan.json', payload, 'application/json');
  };

  const handleLoadJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        config?: CanvasConfig;
        layers?: LayerConfig[];
        elements?: FloorElement[];
      };
      if (parsed.config) setConfig(parsed.config);
      if (parsed.layers) setLayers(parsed.layers);
      if (Array.isArray(parsed.elements)) {
        commitElements(() => parsed.elements!);
        setSelectedIds([]);
      }
    } catch {
      // Ignore malformed JSON files
    }
  };

  const handleImportEditableSvg = async (file: File) => {
    const text = await file.text();
    const parsed = parseSvgToElements(text, config);
    if (parsed.length > 0) {
      commitElements((prev) => [...prev, ...parsed]);
      setSelectedIds(parsed.map((p) => p.id));
      setActiveTool('select');
    } else {
      // Fallback to background image if SVG contains only embedded raster/complex paths
      const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;
      setBackgroundImageUrl(encoded);
    }
  };

  const handleUploadBgImage = (file: File) => {
    if (
      file.type === 'image/svg+xml' ||
      file.name.toLowerCase().endsWith('.svg')
    ) {
      void handleImportEditableSvg(file);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setBackgroundImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadSvg = () => {
    const svgContent = generateCleanSvg(
      config,
      layers,
      elements,
      includeBgInExport ? backgroundImageUrl : null,
      bgScale,
      bgOffset,
    );
    downloadTextFile('floor-plan.svg', svgContent, 'image/svg+xml');
  };

  const handleAutoTraceImage = async () => {
    if (!backgroundImageUrl || isTracing) return;
    setIsTracing(true);
    try {
      const traced = await traceImageToElements(
        backgroundImageUrl,
        config,
        bgThreshold,
        bgScale,
        bgOffset,
      );
      if (traced.length > 0) {
        // Replace previous auto-traced elements instead of stacking duplicates
        commitElements((prev) => [
          ...prev.filter((el) => !el.id.startsWith('trace-')),
          ...traced,
        ]);
        setIncludeBgInExport(false);
        setActiveTool('select');
      }
    } finally {
      setIsTracing(false);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (
        (mod && e.key.toLowerCase() === 'y') ||
        (mod && e.shiftKey && e.key.toLowerCase() === 'z')
      ) {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'c' && selectedIds.length > 0) {
        e.preventDefault();
        setClipboard(elements.filter((el) => selectedIds.includes(el.id)));
        return;
      }
      if (mod && e.key.toLowerCase() === 'v' && clipboard.length > 0) {
        e.preventDefault();
        const clones = clipboard.map((el) => ({
          ...el,
          id: createId(),
          x: el.x + 1,
          y: el.y + 1,
        }));
        commitElements((prev) => [...prev, ...clones]);
        setSelectedIds(clones.map((c) => c.id));
        return;
      }
      if (mod && e.key.toLowerCase() === 'd' && selectedIds.length > 0) {
        e.preventDefault();
        handleDuplicateSelected();
        return;
      }
      if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        selectedIds.length > 0
      ) {
        e.preventDefault();
        handleDeleteSelected();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    clipboard,
    commitElements,
    elements,
    handleDeleteSelected,
    handleDuplicateSelected,
    handleRedo,
    handleUndo,
    selectedIds,
  ]);

  const selectedElements = elements.filter((el) => selectedIds.includes(el.id));

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-100">
      <TopToolbar
        config={config}
        zoom={zoom}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        hasBackgroundImage={Boolean(backgroundImageUrl)}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onToggleGrid={() => handleUpdateConfig({ showGrid: !config.showGrid })}
        onToggleSnap={() =>
          handleUpdateConfig({ snapToGrid: !config.snapToGrid })
        }
        onZoomIn={() => setZoom((z) => Math.min(4, +(z * 1.15).toFixed(2)))}
        onZoomOut={() => setZoom((z) => Math.max(0.25, +(z / 1.15).toFixed(2)))}
        onZoomReset={() => {
          setZoom(0.85);
          setPan({ x: 40, y: 32 });
        }}
        onLoadSample={handleLoadSample}
        onSaveJson={handleSaveJson}
        onLoadJson={handleLoadJson}
        onImportEditableSvg={handleImportEditableSvg}
        onUploadBgImage={handleUploadBgImage}
        onClearBgImage={() => setBackgroundImageUrl(null)}
        onDownloadSvg={handleDownloadSvg}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <ToolPalette activeTool={activeTool} onSelectTool={setActiveTool} />

        <FloorCanvas
          config={config}
          layers={layers}
          elements={elements}
          selectedIds={selectedIds}
          activeTool={activeTool}
          backgroundImageUrl={backgroundImageUrl}
          bgOpacity={bgOpacity}
          bgScale={bgScale}
          bgOffset={bgOffset}
          zoom={zoom}
          pan={pan}
          onZoomChange={setZoom}
          onPanChange={setPan}
          onAddElement={handleAddElement}
          onPreviewElements={setElements}
          onCommitSnapshot={commitSnapshot}
          onSelectIds={setSelectedIds}
          onSelectTool={setActiveTool}
        />

        <PropertiesPanel
          config={config}
          layers={layers}
          selectedElements={selectedElements}
          hasBackgroundImage={Boolean(backgroundImageUrl)}
          bgOpacity={bgOpacity}
          bgScale={bgScale}
          bgOffset={bgOffset}
          bgThreshold={bgThreshold}
          isTracing={isTracing}
          includeBgInExport={includeBgInExport}
          onChangeBgOpacity={setBgOpacity}
          onChangeBgScale={setBgScale}
          onChangeBgOffset={setBgOffset}
          onChangeBgThreshold={setBgThreshold}
          onAutoTraceImage={handleAutoTraceImage}
          onToggleIncludeBgInExport={() =>
            setIncludeBgInExport((prev) => !prev)
          }
          onClearBgImage={() => setBackgroundImageUrl(null)}
          onUpdateConfig={handleUpdateConfig}
          onToggleLayerVisible={handleToggleLayerVisible}
          onToggleLayerLock={handleToggleLayerLock}
          onUpdateElements={handleUpdateElements}
          onRenameElementId={handleRenameElementId}
          allElementIds={elements.map((e) => e.id)}
          onDuplicateSelected={handleDuplicateSelected}
          onDeleteSelected={handleDeleteSelected}
        />
      </div>
    </div>
  );
}

export default App;
