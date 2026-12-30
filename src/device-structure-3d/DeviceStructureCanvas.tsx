import { useMemo, useRef } from 'react';
import type { DeviceStructureCanvasProps, DeviceStructureLayerSpec } from './types';
import { useDeviceStructureScene } from './useDeviceStructureScene';

const EMPTY_LAYERS: readonly DeviceStructureLayerSpec[] = [];

export function DeviceStructureCanvas({
  layers: layersProp,
  frustumHalfHeight = 12,
  showLayerLabels = false,
  expanded = false,
  selectedLayerId = null,
  resetSignal = 0,
  onSelectLayerId,
  onHoverLayerId,
  onHoverTarget,
  themeMode = 'light',
  onSceneReady,
  className,
  style,
}: DeviceStructureCanvasProps) {
  const layers = useMemo(() => layersProp ?? EMPTY_LAYERS, [layersProp]);
  const canvasRef = useRef<HTMLDivElement | null>(null);

  useDeviceStructureScene(canvasRef, {
    layers,
    expanded,
    selectedLayerId,
    resetSignal,
    frustumHalfHeight,
    showLayerLabels,
    themeMode,
    onSelectLayerId,
    onHoverLayerId,
    onHoverTarget,
    onSceneReady,
  });

  return (
    <div
      className={['mdvk-canvas-root', className].filter(Boolean).join(' ')}
      style={style}
      data-theme={themeMode}
    >
      <div ref={canvasRef} className="mdvk-canvas-viewport" aria-hidden />

      {layers.length === 0 ? (
        <div className="mdvk-empty-state">
          请通过 props <strong>layers</strong> 传入器件垂直堆栈。
        </div>
      ) : null}
    </div>
  );
}
