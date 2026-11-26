import { Download, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ConfigForm } from './components/ConfigForm';
import { FileExplorer } from './components/FileExplorer';
import { Header } from './components/Header';
import { HostSetupGuide } from './components/HostSetupGuide';
import { PreflightPanel } from './components/PreflightPanel';
import { TopologyDiagram } from './components/TopologyDiagram';
import { BASE_CONFIG, PROFILE_PRESETS } from './data/presets';
import {
  generateBundleFiles,
  generateValidationChecks,
} from './generators/aslDockerGenerator';
import { AslConfig, DeploymentProfileId } from './types/asl';
import { downloadBundleZip } from './utils/bundleZip';

export default function App() {
  const [config, setConfig] = useState<AslConfig>(BASE_CONFIG);
  const [selectedPath, setSelectedPath] = useState<string>('Dockerfile');
  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const files = useMemo(() => generateBundleFiles(config), [config]);
  const checks = useMemo(() => generateValidationChecks(config), [config]);

  const activeFilePath = useMemo(() => {
    if (files.some((f) => f.path === selectedPath)) {
      return selectedPath;
    }
    return files[0]?.path ?? 'Dockerfile';
  }, [files, selectedPath]);

  const handleFieldChange = <K extends keyof AslConfig>(
    key: K,
    value: AslConfig[K]
  ) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const handleSelectProfile = (profileId: DeploymentProfileId) => {
    const preset = PROFILE_PRESETS.find((p) => p.id === profileId);
    if (!preset) return;
    setConfig((prev) => ({
      ...prev,
      ...preset.defaults,
      profileId,
    }));
  };

  const handleReset = () => {
    setConfig(BASE_CONFIG);
    setSelectedPath('Dockerfile');
  };

  const handleDownload = async () => {
    setIsDownloading(true);
    setDownloadError(null);
    try {
      await downloadBundleZip(files, config.nodeNumber);
    } catch {
      setDownloadError('Could not package ZIP archive in this browser.');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div id="top" className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Header onDownload={handleDownload} isDownloading={isDownloading} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
        {/* Hero / Answer Summary */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-slate-200">
          <div className="max-w-3xl">
            <div className="text-xs font-medium text-slate-500 mb-2">
              Debian 12 Bookworm · Official ASL3 Packages · Linux amd64 &amp; arm64
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance">
              Run AllStarLink 3 inside a reproducible Docker container
            </h1>
            <p className="mt-3 text-base text-slate-600 leading-relaxed">
              Standard ASL3 installs rely on systemd and DKMS kernel builds that fail inside Docker.
              This workbench generates a complete, container-native <code className="font-mono text-sm text-slate-800">Dockerfile</code>,{' '}
              <code className="font-mono text-sm text-slate-800">docker-compose.yml</code>, Asterisk{' '}
              <code className="font-mono text-sm text-slate-800">app_rpt</code> configs, and host DAHDI/USB setup scripts tailored to your node.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Reset Defaults</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={isDownloading}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{isDownloading ? 'Generating ZIP...' : 'Download Docker ZIP'}</span>
            </button>
          </div>
        </section>

        {downloadError && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 text-red-800 text-sm px-4 py-3 rounded-lg"
          >
            {downloadError}
          </div>
        )}

        {/* Profile Selector */}
        <section id="profiles" className="scroll-mt-20 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Select a Deployment Profile
            </h2>
            <span className="text-xs text-slate-500">
              Presets update channel drivers, USB mounts, and Compose networking automatically.
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {PROFILE_PRESETS.map((preset) => {
              const isSelected = config.profileId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectProfile(preset.id)}
                  className={`text-left p-4 rounded-xl border transition-colors flex flex-col justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isSelected
                      ? 'bg-blue-50/50 border-blue-600'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="font-display text-sm font-semibold text-slate-900">
                        {preset.name}
                      </span>
                      {isSelected && (
                        <span className="text-xs font-medium text-blue-700 shrink-0">
                          Selected
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {preset.summary}
                    </p>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-slate-200/80 text-[11px] font-medium text-slate-500">
                    {preset.hardwareNote}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Live Architecture Diagram */}
        <TopologyDiagram config={config} />

        {/* Configurator + Pre-flight Validation */}
        <section
          id="configurator"
          className="scroll-mt-20 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          <div className="lg:col-span-8">
            <ConfigForm config={config} onChange={handleFieldChange} />
          </div>
          <div className="lg:col-span-4 lg:sticky lg:top-22">
            <PreflightPanel
              checks={checks}
              config={config}
              fileCount={files.length}
            />
          </div>
        </section>

        {/* Generated Files Explorer */}
        <section id="files" className="scroll-mt-20">
          <FileExplorer
            files={files}
            selectedPath={activeFilePath}
            onSelectPath={setSelectedPath}
            onDownloadBundle={handleDownload}
          />
        </section>

        {/* Host Setup & Verification Guide */}
        <section id="host-setup" className="scroll-mt-20">
          <HostSetupGuide config={config} />
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>
            AllStarLink Docker Workbench · Generates ASL3 configurations locally in your browser.
          </span>
          <span>
            Supports Asterisk app_rpt · chan_simpleusb · chan_usbradio · chan_usrp · Allmon3
          </span>
        </div>
      </footer>
    </div>
  );
}
