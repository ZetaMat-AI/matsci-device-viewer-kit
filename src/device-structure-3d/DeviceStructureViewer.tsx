import { useCallback, useMemo, useState } from 'react';
import { DeviceStructureCanvas } from './DeviceStructureCanvas';
import type { DeviceStructureLayerSpec, DeviceStructureViewerProps } from './types';

function formatOptional(value: string | null) {
  return value ?? '—';
}

function toCssHex(color: number) {
  return `#${color.toString(16).padStart(6, '0')}`;
}

function formatRegionColor(region: NonNullable<DeviceStructureLayerSpec['regions']>[number]) {
  if (region.gradient) {
    return `linear-gradient(90deg, ${toCssHex(region.gradient.fromColor)}, ${toCssHex(region.gradient.toColor)})`;
  }
  return toCssHex(region.displayColor ?? 0x64748b);
}

function formatRegionMeta(region: NonNullable<DeviceStructureLayerSpec['regions']>[number]) {
  const parts = [
    region.kind === 'gradient' ? 'graded region' : '',
    region.placement === 'both_sides' ? 'both sides' : '',
    region.morphology || '',
  ].filter(Boolean);
  return parts.join(' · ');
}

const EMPTY_LAYERS: readonly DeviceStructureLayerSpec[] = [];

export function DeviceStructureViewer({
  layers: layersProp,
  detailsPanelWidthPx,
  sidebarWidthPx,
  minHeightPx = 480,
  showDetailsPanel = true,
  title = '器件物理结构示意图',
  subtitle = 'DEVICE STRUCTURE SCHEMATIC',
  frustumHalfHeight = 12,
  showLayerLabels = false,
  themeMode = 'light',
  onSceneReady,
  className,
  style,
}: DeviceStructureViewerProps) {
  const layers = useMemo(() => layersProp ?? EMPTY_LAYERS, [layersProp]);
  const hasLayers = layers.length > 0;
  const [expanded, setExpanded] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [resetSignal, setResetSignal] = useState(0);

  const panelWidth = detailsPanelWidthPx ?? sidebarWidthPx ?? 380;

  const onSelectLayerId = useCallback((id: string | null) => {
    setSelectedId(id);
  }, []);

  const selected = useMemo(
    () => (selectedId ? (layers.find((l) => l.id === selectedId) ?? null) : null),
    [layers, selectedId],
  );
  const effectiveSelectedId = selected ? selected.id : null;

  const toggleExplode = useCallback(() => {
    setExpanded((v) => !v);
  }, []);

  const resetView = useCallback(() => {
    setResetSignal((n) => n + 1);
  }, []);

  return (
    <div
      className={['mdvk-viewer-root', className].filter(Boolean).join(' ')}
      style={{ minHeight: minHeightPx, ...style }}
    >
      <div
        className="mdvk-viewer-shell"
        data-has-panel={showDetailsPanel ? 'true' : 'false'}
        data-theme={themeMode}
      >
        {showDetailsPanel ? (
          <aside className="mdvk-details-panel" style={{ width: panelWidth }}>
            <header className="mdvk-header">
              <h1 className="mdvk-title">{title}</h1>
              <p className="mdvk-subtitle">{subtitle}</p>
              <div className="mdvk-actions">
                <button
                  type="button"
                  className={['mdvk-btn', 'mdvk-btn-grow', expanded ? 'mdvk-btn-expanded' : '']
                    .filter(Boolean)
                    .join(' ')}
                  onClick={toggleExplode}
                  disabled={!hasLayers}
                >
                  {expanded ? '还原视图 (Collapse)' : '爆炸视图 (Explode)'}
                </button>
                <button
                  type="button"
                  className="mdvk-btn mdvk-btn-icon"
                  onClick={resetView}
                  title="重置视角"
                  aria-label="重置视角"
                  disabled={!hasLayers}
                >
                  <svg
                    className="mdvk-reset-icon"
                    viewBox="0 0 24 24"
                    width={18}
                    height={18}
                    aria-hidden
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="1 4 1 10 7 10" />
                    <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                  </svg>
                </button>
              </div>
            </header>

            <div className="mdvk-info-area">
              <p className={selected ? 'mdvk-default-msg mdvk-hidden' : 'mdvk-default-msg'}>
                {!hasLayers ? (
                  <>
                    请通过 props <strong>layers</strong>{' '}
                    传入器件垂直堆栈（至少一层，或传入非空数组）。
                  </>
                ) : (
                  <>
                    请点击结构图中的特定材料层
                    <br />
                    以查看其物理参数与功能描述。
                  </>
                )}
              </p>

              <div
                className={
                  selected
                    ? 'mdvk-info-panel mdvk-info-panel-visible'
                    : 'mdvk-info-panel mdvk-hidden'
                }
              >
                {selected ? (
                  <>
                    <div className="mdvk-row-title">
                      <span
                        className="mdvk-swatch"
                        style={{ backgroundColor: toCssHex(selected.displayColor) }}
                      />
                      <h2 className="mdvk-layer-title">{selected.name}</h2>
                    </div>
                    <div className="mdvk-scroll">
                      <h3 className="mdvk-section-label">物性参数 (Parameters)</h3>
                      <table className="mdvk-table">
                        <tbody>
                          <tr>
                            <th>典型材料</th>
                            <td>{selected.physics.typicalMaterial}</td>
                          </tr>
                          <tr>
                            <th>能级/功函数</th>
                            <td>{formatOptional(selected.physics.energyLevelOrWorkfunction)}</td>
                          </tr>
                          <tr>
                            <th>典型厚度</th>
                            <td>{selected.physics.typicalThicknessRange}</td>
                          </tr>
                        </tbody>
                      </table>
                      <h3 className="mdvk-section-label">层级功能 (Functionality)</h3>
                      <div className="mdvk-desc-box">{selected.functionality}</div>
                      {selected.regions && selected.regions.length > 0 ? (
                        <>
                          <h3 className="mdvk-section-label">同层区域 (In-plane regions)</h3>
                          <div className="mdvk-desc-box">
                            {selected.regions.map((region) => (
                              <div
                                key={region.id}
                                style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                              >
                                <span
                                  className="mdvk-swatch"
                                  style={{ background: formatRegionColor(region) }}
                                />
                                <span>
                                  {region.name}
                                  {formatRegionMeta(region) ? ` · ${formatRegionMeta(region)}` : ''}
                                </span>
                              </div>
                            ))}
                          </div>
                        </>
                      ) : null}
                    </div>
                  </>
                ) : null}
              </div>
            </div>

            <footer className="mdvk-footer">
              <div className="mdvk-footer-note">
                DEVICE DATA FROM HOST
                <br />
                ORTHOGRAPHIC PROJECTION
              </div>
            </footer>
          </aside>
        ) : null}

        <div className="mdvk-canvas-region">
          <div className="mdvk-canvas-toolbar">
            {!showDetailsPanel ? (
              <>
                <button
                  type="button"
                  className={['mdvk-btn', expanded ? 'mdvk-btn-expanded' : '']
                    .filter(Boolean)
                    .join(' ')}
                  onClick={toggleExplode}
                  disabled={!hasLayers}
                >
                  {expanded ? '还原视图' : '爆炸视图'}
                </button>
                <button
                  type="button"
                  className="mdvk-btn mdvk-btn-icon"
                  onClick={resetView}
                  title="重置视角"
                  aria-label="重置视角"
                  disabled={!hasLayers}
                >
                  <svg
                    className="mdvk-reset-icon"
                    viewBox="0 0 24 24"
                    width={18}
                    height={18}
                    aria-hidden
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="1 4 1 10 7 10" />
                    <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                  </svg>
                </button>
              </>
            ) : null}
          </div>

          <DeviceStructureCanvas
            layers={layers}
            expanded={expanded}
            selectedLayerId={effectiveSelectedId}
            resetSignal={resetSignal}
            frustumHalfHeight={frustumHalfHeight}
            showLayerLabels={showLayerLabels}
            themeMode={themeMode}
            onSelectLayerId={onSelectLayerId}
            onSceneReady={onSceneReady}
            className="mdvk-viewer-canvas"
          />
        </div>
      </div>
    </div>
  );
}
