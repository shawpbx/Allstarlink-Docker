import { AlertCircle, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { AslConfig, ValidationCheck } from '../types/asl';

interface PreflightPanelProps {
  checks: ValidationCheck[];
  config: AslConfig;
  fileCount: number;
}

export function PreflightPanel({ checks, config, fileCount }: PreflightPanelProps) {
  const isUsb =
    config.channelDriver === 'simpleusb' || config.channelDriver === 'usbradio';

  const exposedPorts = [
    `${config.iaxPort}/udp (IAX2)`,
    ...(config.enableAllmon3 ? [`${config.allmon3Port}/tcp (Apache2 + Allmon3)`] : []),
    ...(config.enableEchoLink ? ['5198-5199/udp, 5200/tcp (EchoLink)'] : []),
    ...(config.channelDriver === 'usrp' && !config.enableDvswitch
      ? [`${config.usrpRxPort}/udp, ${config.usrpTxPort}/udp (USRP)`]
      : []),
  ];

  return (
    <aside className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
      <div>
        <h3 className="font-display text-base font-semibold text-slate-900">
          Pre-Flight Verification
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Live validation across {fileCount} generated files.
        </p>
      </div>

      <ul className="space-y-3">
        {checks.map((check) => {
          const Icon =
            check.severity === 'ok'
              ? CheckCircle2
              : check.severity === 'warn'
              ? AlertTriangle
              : AlertCircle;

          const badgeText =
            check.severity === 'ok'
              ? 'Ready'
              : check.severity === 'warn'
              ? 'Notice'
              : 'Action needed';

          const colorClass =
            check.severity === 'ok'
              ? 'text-emerald-700'
              : check.severity === 'warn'
              ? 'text-amber-700'
              : 'text-red-700';

          return (
            <li
              key={check.id}
              className="pb-3 border-b border-slate-100 last:border-b-0 last:pb-0"
            >
              <div className="flex items-start gap-2.5">
                <Icon
                  className={`w-4 h-4 mt-0.5 shrink-0 ${colorClass}`}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className={`text-xs font-semibold ${colorClass}`}>
                      {badgeText}
                    </span>
                    <span className="text-xs font-semibold text-slate-900">
                      {check.title}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {check.detail}
                  </p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="pt-4 border-t border-slate-200 space-y-3 text-xs">
        <div>
          <div className="font-medium text-slate-700 mb-1">Exposed Ports</div>
          <div className="font-mono text-slate-600 space-y-0.5 tabular-nums">
            {exposedPorts.map((p) => (
              <div key={p}>{p}</div>
            ))}
          </div>
        </div>

        <div>
          <div className="font-medium text-slate-700 mb-1">Kernel & Devices</div>
          <div className="font-mono text-slate-600 space-y-0.5">
            <div>{config.useHostDahdi ? '/dev/dahdi (Mounted)' : 'timerfd (No DAHDI)'}</div>
            <div>{isUsb ? '/dev/bus/usb + /dev/snd' : 'No USB audio device'}</div>
          </div>
        </div>

        <div>
          <div className="font-medium text-slate-700 mb-1">Persistent Volumes</div>
          <div className="font-mono text-slate-600 space-y-0.5">
            <div>./data/asterisk → /etc/asterisk</div>
            {config.enableAllmon3 && <div>./data/allmon3 → /etc/allmon3</div>}
            {config.enableDvswitch && (
              <div>./data/dvswitch → /opt/dvswitch-config</div>
            )}
            <div>./logs → /var/log/asterisk</div>
          </div>
        </div>
      </div>
    </aside>
  );
}
