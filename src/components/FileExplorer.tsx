import { Check, Copy, Download, FileCode2, Terminal } from 'lucide-react';
import { useState } from 'react';
import { GeneratedFile } from '../types/asl';

interface FileExplorerProps {
  files: GeneratedFile[];
  selectedPath: string;
  onSelectPath: (path: string) => void;
  onDownloadBundle: () => void;
}

export function FileExplorer({
  files,
  selectedPath,
  onSelectPath,
  onDownloadBundle,
}: FileExplorerProps) {
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const activeFile =
    files.find((f) => f.path === selectedPath) ?? files[0];

  const handleCopy = async (file: GeneratedFile) => {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopiedPath(file.path);
      setTimeout(() => setCopiedPath(null), 1600);
    } catch {
      // Fallback if clipboard API is unavailable
    }
  };

  const handleDownloadSingle = (file: GeneratedFile) => {
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = file.path.split('/').pop() || 'config.txt';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const lines = activeFile ? activeFile.content.split('\n') : [];

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-900">
            Generated Container Bundle
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {files.length} files ready to build · Preserves executable permissions in ZIP export.
          </p>
        </div>

        <button
          type="button"
          onClick={onDownloadBundle}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Download All ({files.length} Files)</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
        {/* Left File Tree */}
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/60 p-3">
          <div className="text-xs font-medium text-slate-500 px-2 pb-2">
            Repository Tree
          </div>
          <ul className="space-y-1">
            {files.map((file) => {
              const isSelected = activeFile?.path === file.path;
              const Icon = file.executable ? Terminal : FileCode2;
              return (
                <li key={file.path}>
                  <button
                    type="button"
                    onClick={() => onSelectPath(file.path)}
                    className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-blue-50 text-blue-900 font-semibold'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Icon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isSelected ? 'text-blue-700' : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="font-mono truncate">{file.path}</span>
                    </span>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                      {file.executable ? '0755' : `${file.content.length}B`}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Right Code Viewer */}
        {activeFile && (
          <div className="lg:col-span-8 flex flex-col bg-slate-900 text-slate-100 min-w-0">
            <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-950/60">
              <div className="min-w-0">
                <div className="font-mono text-xs font-semibold text-slate-100 truncate">
                  {activeFile.path}
                </div>
                <div className="text-xs text-slate-400 mt-0.5 truncate">
                  {activeFile.description}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownloadSingle(activeFile)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Save File</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(activeFile)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedPath === activeFile.path ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto code-scroll p-4 max-h-[540px]">
              <table className="w-full border-collapse font-mono text-xs leading-relaxed">
                <tbody>
                  {lines.map((line, index) => (
                    <tr key={index} className="hover:bg-slate-800/40">
                      <td className="select-none pr-4 text-right text-slate-500 tabular-nums align-top w-10">
                        {index + 1}
                      </td>
                      <td className="text-slate-100 whitespace-pre">
                        {line.length > 0 ? line : ' '}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
