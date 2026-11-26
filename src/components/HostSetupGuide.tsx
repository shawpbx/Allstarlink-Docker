import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { AslConfig } from '../types/asl';

interface HostSetupGuideProps {
  config: AslConfig;
}

interface CommandStep {
  id: string;
  step: string;
  title: string;
  explanation: string;
  codeLabel: string;
  command: string;
}

type DeployMethod = 'cli' | 'dockhand';

export function HostSetupGuide({ config }: HostSetupGuideProps) {
  const [deployMethod, setDeployMethod] = useState<DeployMethod>('cli');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const node = config.nodeNumber.trim() || '59999';
  const user = config.allmon3User.trim() || 'admin';
  const needsHostPrep =
    config.useHostDahdi ||
    config.channelDriver === 'simpleusb' ||
    config.channelDriver === 'usbradio';

  const cliSteps: CommandStep[] = [
    {
      id: 'cli-extract',
      step: '01',
      title: 'Clean install folder & extract the bundle',
      explanation:
        'Unzip the archive into a fresh directory on your Linux Docker host (x86_64 server, Mini PC, or Raspberry Pi 4/5).',
      codeLabel: 'bash',
      command: `unzip allstarlink-docker-${node}.zip\ncd allstarlink-docker-${node}\nchmod +x entrypoint.sh scripts/host-dahdi-setup.sh`,
    },
    ...(needsHostPrep
      ? [
          {
            id: 'cli-host-dahdi',
            step: '02',
            title: 'Install host DAHDI timing & CM108 USB udev rules',
            explanation:
              'Docker containers share the host Linux kernel, so DAHDI timing modules and USB HID permissions must be loaded once on the host.',
            codeLabel: 'bash',
            command: `sudo bash scripts/host-dahdi-setup.sh`,
          },
        ]
      : []),
    {
      id: 'cli-compose-up',
      step: needsHostPrep ? '03' : '02',
      title: 'Build & start ASL3, Apache2 + Allmon3, and optional DVSwitch',
      explanation:
        'Builds Debian 12 with official ASL3 packages, Apache2 serving Allmon3 on port ' +
        config.allmon3Port +
        (config.enableDvswitch ? ', and DVSwitch Server.' : '.'),
      codeLabel: 'bash',
      command: `docker compose up -d --build\ndocker compose logs -f`,
    },
    {
      id: 'cli-verify',
      step: needsHostPrep ? '04' : '03',
      title: 'Set Allmon3 login & verify services',
      explanation:
        `Open http://<host-ip>:${config.allmon3Port}/allmon3/ after creating your Allmon3 user. Check Asterisk IAX2 registration${
          config.enableDvswitch ? ' and DVSwitch bridge status' : ''
        }:`,
      codeLabel: 'bash',
      command: `docker exec -it asl3-node-${node} asterisk -rx "iax2 show registry"${
        config.enableAllmon3
          ? `\ndocker exec -it asl3-node-${node} allmon3-passwd ${user}`
          : ''
      }${
        config.enableDvswitch
          ? `\ndocker exec -it asl3-node-${node} /opt/MMDVM_Bridge/dvswitch.sh show`
          : ''
      }${
        config.channelDriver === 'simpleusb'
          ? `\ndocker exec -it asl3-node-${node} simpleusb-tune-menu`
          : ''
      }`,
    },
  ];

  const dockhandSteps: CommandStep[] = [
    {
      id: 'dh-mount-fix',
      step: '01',
      title: 'Give Dockhand visibility to /opt/stacks (or use Pre-build in Step 03)',
      explanation:
        'Dockhand stores stacks in /app/data/stacks by default and cannot see host folders unless you set STACKS_DIR and bind-mount the exact same path inside the Dockhand container itself.',
      codeLabel: 'Dockhand compose snippet',
      command: `services:\n  dockhand:\n    image: fnsys/dockhand:latest\n    environment:\n      - STACKS_DIR=/opt/stacks\n    volumes:\n      - /var/run/docker.sock:/var/run/docker.sock\n      - dockhand_data:/app/data\n      - /opt/stacks:/opt/stacks   # Host & container paths must match`,
    },
    {
      id: 'dh-place-files',
      step: '02',
      title: 'Extract bundle into /opt/stacks & run host prep',
      explanation:
        'Unzip the bundle into /opt/stacks so Dockhand sees docker-compose.yml, Dockerfile, and config/. Run host-dahdi-setup.sh once on the host.',
      codeLabel: 'bash (on Docker host)',
      command: `sudo mkdir -p /opt/stacks\nsudo unzip allstarlink-docker-${node}.zip -d /opt/stacks/\ncd /opt/stacks/allstarlink-docker-${node}\nchmod +x entrypoint.sh scripts/host-dahdi-setup.sh${
        needsHostPrep ? `\nsudo bash scripts/host-dahdi-setup.sh` : ''
      }`,
    },
    {
      id: 'dh-paste-alt',
      step: '03',
      title: 'Option B: Don’t touch Dockhand — pre-build once & paste YAML',
      explanation:
        'If you prefer not to restart Dockhand with STACKS_DIR, build the image once in any folder and paste a Compose YAML using image: asl3-local:latest into Dockhand’s editor.',
      codeLabel: 'bash + Dockhand Paste YAML',
      command: `docker build -t asl3-local:latest /path/to/allstarlink-docker-${node}\n\n# In Dockhand -> Stacks -> Add Stack, replace "build: ..." with:\n#   image: asl3-local:latest\n# And use absolute host paths in volumes:\n#   - /path/to/allstarlink-docker-${node}/data/asterisk:/etc/asterisk`,
    },
    {
      id: 'dh-exec',
      step: '04',
      title: 'Run commands inside the container (not on the host)',
      explanation:
        `Asterisk and Allmon3 live inside the container. Open Containers → asl3-node-${node} → Terminal in Dockhand (or prefix with docker exec from host SSH), then open http://<host-ip>:${config.allmon3Port}/allmon3/:`,
      codeLabel: 'Host SSH (or omit docker exec inside Dockhand Terminal)',
      command: `docker exec -it asl3-node-${node} asterisk -rx "iax2 show registry"${
        config.enableAllmon3
          ? `\ndocker exec -it asl3-node-${node} allmon3-passwd ${user}`
          : ''
      }${
        config.enableDvswitch
          ? `\ndocker exec -it asl3-node-${node} /opt/MMDVM_Bridge/dvswitch.sh show`
          : ''
      }${
        config.channelDriver === 'simpleusb'
          ? `\ndocker exec -it asl3-node-${node} simpleusb-tune-menu`
          : ''
      }`,
    },
  ];

  const steps = deployMethod === 'cli' ? cliSteps : dockhandSteps;

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore if clipboard blocked
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h3 className="font-display text-lg font-semibold text-slate-900">
            Host Preparation &amp; Deployment
          </h3>
          <p className="text-sm text-slate-600 mt-1">
            Clean Docker install with Apache2 + Allmon3 on port{' '}
            <span className="font-mono text-slate-800 tabular-nums">{config.allmon3Port}</span>
            {config.enableDvswitch ? ' and DVSwitch Server' : ''}. Switch tabs for Dockhand instructions.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start shrink-0">
          <button
            type="button"
            onClick={() => setDeployMethod('cli')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              deployMethod === 'cli'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Clean Docker CLI
          </button>
          <button
            type="button"
            onClick={() => setDeployMethod('dockhand')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              deployMethod === 'dockhand'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Dockhand UI
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {steps.map((item) => (
          <div
            key={item.id}
            className="border border-slate-200 rounded-lg p-4 flex flex-col justify-between bg-slate-50/50"
          >
            <div>
              <div className="text-xs font-mono font-medium text-blue-700 mb-1 tabular-nums">
                Step {item.step}
              </div>
              <h4 className="font-display text-sm font-semibold text-slate-900">
                {item.title}
              </h4>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                {item.explanation}
              </p>
            </div>

            <div className="mt-4 bg-slate-900 rounded-lg overflow-hidden">
              <div className="px-3 py-1.5 bg-slate-950/70 border-b border-slate-800 flex items-center justify-between">
                <span className="font-mono text-[11px] text-slate-400">
                  {item.codeLabel}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(item.id, item.command)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  {copiedId === item.id ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-3 font-mono text-xs text-slate-100 overflow-x-auto leading-relaxed">
                {item.command}
              </pre>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
