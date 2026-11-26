import { AslConfig } from '../types/asl';

interface TopologyDiagramProps {
  config: AslConfig;
}

export function TopologyDiagram({ config }: TopologyDiagramProps) {
  const isUsb =
    config.channelDriver === 'simpleusb' || config.channelDriver === 'usbradio';

  const driverLabel =
    config.channelDriver === 'simpleusb'
      ? 'chan_simpleusb (USB GPIO/ALSA)'
      : config.channelDriver === 'usbradio'
      ? 'chan_usbradio (DSP Squelch)'
      : config.channelDriver === 'usrp'
      ? `chan_usrp (${config.usrpHost}:${config.usrpTxPort})`
      : 'dahdi/pseudo (Headless Hub)';

  const timingLabel = config.useHostDahdi
    ? '/dev/dahdi/ctl (Host Kernel)'
    : 'res_timing_timerfd (Userspace)';

  const supervisorServices = [
    'asterisk',
    ...(config.enableAllmon3 ? ['allmon3', 'apache2'] : []),
    ...(config.enableDvswitch ? ['analog_bridge', 'mmdvm_bridge'] : []),
  ].join(' · ');

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Container &amp; Kernel Architecture
        </h2>
        <span className="text-xs text-slate-500 font-mono tabular-nums">
          Node {config.nodeNumber || '59999'} · {config.networkMode} network · {config.targetArch}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        {/* Column 1: Host Linux Kernel */}
        <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/70 flex flex-col justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 mb-1">
              01. Linux Docker Host
            </div>
            <div className="font-display text-sm font-semibold text-slate-900 mb-3">
              Kernel &amp; Persistent Volumes
            </div>
            <ul className="space-y-2 text-xs text-slate-700 font-mono">
              <li className="flex items-center justify-between gap-2 py-1 border-b border-slate-200/80">
                <span>Timing</span>
                <span className="text-slate-900 truncate">{timingLabel}</span>
              </li>
              <li className="flex items-center justify-between gap-2 py-1 border-b border-slate-200/80">
                <span>USB / ALSA</span>
                <span className="text-slate-900">
                  {isUsb ? '/dev/bus/usb + /dev/snd' : 'Not mounted'}
                </span>
              </li>
              <li className="flex items-center justify-between gap-2 py-1">
                <span>Config Data</span>
                <span className="text-slate-900 truncate">
                  ./data/{config.enableDvswitch ? 'asterisk + dvswitch' : 'asterisk'}
                </span>
              </li>
            </ul>
          </div>
          <p className="mt-3 text-xs text-slate-500 leading-relaxed">
            Containers share the host kernel; DAHDI and udev rules live here.
          </p>
        </div>

        {/* Column 2: Docker Container */}
        <div className="border border-blue-200 rounded-lg p-4 bg-blue-50/35 flex flex-col justify-between">
          <div>
            <div className="text-xs font-medium text-blue-800 mb-1">
              02. ASL3 Container (debian:bookworm)
            </div>
            <div className="font-display text-sm font-semibold text-slate-900 mb-3">
              asl3-node-{config.nodeNumber || '59999'}
            </div>
            <ul className="space-y-2 text-xs text-slate-700 font-mono">
              <li className="flex items-center justify-between gap-2 py-1 border-b border-blue-200/60">
                <span>Channel</span>
                <span className="text-slate-900 truncate">{driverLabel}</span>
              </li>
              <li className="flex items-center justify-between gap-2 py-1 border-b border-blue-200/60">
                <span>Apache2 UI</span>
                <span className="text-slate-900">
                  {config.enableAllmon3
                    ? `:${config.allmon3Port}/allmon3/`
                    : 'Disabled'}
                </span>
              </li>
              <li className="flex items-center justify-between gap-2 py-1">
                <span>DVSwitch</span>
                <span className="text-slate-900">
                  {config.enableDvswitch
                    ? `${config.dvswitchMode} (TG ${config.dvswitchTalkgroup})`
                    : 'Disabled'}
                </span>
              </li>
            </ul>
          </div>
          <p className="mt-3 text-xs text-slate-600 leading-relaxed">
            Runs <span className="font-mono text-slate-800">{supervisorServices}</span> with{' '}
            <code className="font-mono text-slate-800">SYS_NICE</code> priority.
          </p>
        </div>

        {/* Column 3: Network Endpoints */}
        <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/70 flex flex-col justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 mb-1">
              03. External Endpoints
            </div>
            <div className="font-display text-sm font-semibold text-slate-900 mb-3">
              AllStarLink &amp; Digital Masters
            </div>
            <ul className="space-y-2 text-xs text-slate-700 font-mono tabular-nums">
              <li className="flex items-center justify-between gap-2 py-1 border-b border-slate-200/80">
                <span>IAX2 Trunk</span>
                <span className="text-slate-900">UDP {config.iaxPort}</span>
              </li>
              <li className="flex items-center justify-between gap-2 py-1 border-b border-slate-200/80">
                <span>Web Access</span>
                <span className="text-slate-900">
                  {config.enableAllmon3 ? `HTTP ${config.allmon3Port}/tcp` : 'Disabled'}
                </span>
              </li>
              <li className="flex items-center justify-between gap-2 py-1">
                <span>Digital Link</span>
                <span className="text-slate-900 truncate">
                  {config.enableDvswitch
                    ? `${config.dvswitchServerHost}:${config.dvswitchServerPort}`
                    : config.channelDriver === 'usrp'
                    ? `USRP ${config.usrpRxPort}/${config.usrpTxPort}`
                    : 'Disabled'}
                </span>
              </li>
            </ul>
          </div>
          <p className="mt-3 text-xs text-slate-500 leading-relaxed">
            Registers outbound to <code className="font-mono">register.allstarlink.org</code>.
          </p>
        </div>
      </div>
    </div>
  );
}
