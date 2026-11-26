import {
  AslConfig,
  CarrierFrom,
  ChannelDriver,
  CtcssFrom,
  DuplexMode,
  NetworkMode,
  TargetArch,
} from '../types/asl';

interface ConfigFormProps {
  config: AslConfig;
  onChange: <K extends keyof AslConfig>(key: K, value: AslConfig[K]) => void;
}

const inputBase =
  'w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 transition-colors';

const labelBase = 'block text-xs font-medium text-slate-700 mb-1.5';

export function ConfigForm({ config, onChange }: ConfigFormProps) {
  const isUsb =
    config.channelDriver === 'simpleusb' || config.channelDriver === 'usbradio';

  return (
    <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
      {/* Section 01 */}
      <section className="p-5 sm:p-6">
        <div className="mb-4">
          <h3 className="font-display text-base font-semibold text-slate-900">
            01. Node & Station Identity
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Assigned from your AllStarLink portal account for IAX2 registration and Morse ID.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label htmlFor="nodeNumber" className={labelBase}>
              Node Number
            </label>
            <input
              id="nodeNumber"
              type="text"
              inputMode="numeric"
              value={config.nodeNumber}
              onChange={(e) => onChange('nodeNumber', e.target.value)}
              className={`${inputBase} font-mono tabular-nums`}
              placeholder="59999"
            />
          </div>

          <div>
            <label htmlFor="callsign" className={labelBase}>
              Amateur Callsign
            </label>
            <input
              id="callsign"
              type="text"
              value={config.callsign}
              onChange={(e) => onChange('callsign', e.target.value.toUpperCase())}
              className={`${inputBase} font-mono uppercase`}
              placeholder="N0CALL"
            />
          </div>

          <div>
            <label htmlFor="nodePassword" className={labelBase}>
              ASL Node Password
            </label>
            <input
              id="nodePassword"
              type="text"
              value={config.nodePassword}
              onChange={(e) => onChange('nodePassword', e.target.value)}
              className={`${inputBase} font-mono`}
              placeholder="Portal node secret"
            />
          </div>

          <div>
            <label htmlFor="frequencyMhz" className={labelBase}>
              RF Frequency (MHz)
            </label>
            <input
              id="frequencyMhz"
              type="text"
              value={config.frequencyMhz}
              onChange={(e) => onChange('frequencyMhz', e.target.value)}
              className={`${inputBase} font-mono tabular-nums`}
              placeholder="446.100"
            />
          </div>

          <div>
            <label htmlFor="plTone" className={labelBase}>
              CTCSS / PL Tone (Hz)
            </label>
            <input
              id="plTone"
              type="text"
              value={config.plTone}
              onChange={(e) => onChange('plTone', e.target.value)}
              className={`${inputBase} font-mono tabular-nums`}
              placeholder="100.0"
            />
          </div>

          <div>
            <label htmlFor="location" className={labelBase}>
              QTH / Location
            </label>
            <input
              id="location"
              type="text"
              value={config.location}
              onChange={(e) => onChange('location', e.target.value)}
              className={inputBase}
              placeholder="Denver, CO"
            />
          </div>
        </div>
      </section>

      {/* Section 02 */}
      <section className="p-5 sm:p-6">
        <div className="mb-4">
          <h3 className="font-display text-base font-semibold text-slate-900">
            02. Radio Channel Driver & Timing
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Select how Asterisk <code className="font-mono">app_rpt</code> interfaces with RF hardware, IP bridges, or headless hubs.
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <span className={labelBase}>Channel Driver</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'simpleusb', label: 'SimpleUSB' },
                  { id: 'usbradio', label: 'USBRadio DSP' },
                  { id: 'dahdi-pseudo', label: 'DAHDI Pseudo' },
                  { id: 'usrp', label: 'USRP (DVSwitch)' },
                ] as { id: ChannelDriver; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChange('channelDriver', item.id)}
                  className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    config.channelDriver === item.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="duplex" className={labelBase}>
                Duplex Mode
              </label>
              <select
                id="duplex"
                value={config.duplex}
                onChange={(e) => onChange('duplex', e.target.value as DuplexMode)}
                className={inputBase}
              >
                <option value="0">0 · Half-duplex (No telemetry)</option>
                <option value="1">1 · Half-duplex (With telemetry)</option>
                <option value="2">2 · Full-duplex repeater</option>
                <option value="3">3 · Full-duplex (No repeat audio)</option>
              </select>
            </div>

            <div>
              <label htmlFor="totSeconds" className={labelBase}>
                Timeout Timer (Seconds)
              </label>
              <input
                id="totSeconds"
                type="number"
                min={30}
                max={1200}
                value={config.totSeconds}
                onChange={(e) =>
                  onChange('totSeconds', Math.max(30, Number(e.target.value) || 180))
                }
                className={`${inputBase} font-mono tabular-nums`}
              />
            </div>

            <div>
              <label htmlFor="hangTimeMs" className={labelBase}>
                Hang Time (ms)
              </label>
              <input
                id="hangTimeMs"
                type="number"
                min={0}
                max={5000}
                step={50}
                value={config.hangTimeMs}
                onChange={(e) =>
                  onChange('hangTimeMs', Math.max(0, Number(e.target.value) || 0))
                }
                className={`${inputBase} font-mono tabular-nums`}
              />
            </div>
          </div>

          {isUsb && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
              <div>
                <label htmlFor="carrierFrom" className={labelBase}>
                  COS / Carrier Detect
                </label>
                <select
                  id="carrierFrom"
                  value={config.carrierFrom}
                  onChange={(e) =>
                    onChange('carrierFrom', e.target.value as CarrierFrom)
                  }
                  className={inputBase}
                >
                  <option value="usbinvert">usbinvert (Active Low · SHARI)</option>
                  <option value="usb">usb (Active High)</option>
                  <option value="dsp">dsp (USBRadio software)</option>
                  <option value="vox">vox (Audio triggered)</option>
                  <option value="no">no (Disabled)</option>
                </select>
              </div>

              <div>
                <label htmlFor="ctcssFrom" className={labelBase}>
                  CTCSS Detect
                </label>
                <select
                  id="ctcssFrom"
                  value={config.ctcssFrom}
                  onChange={(e) =>
                    onChange('ctcssFrom', e.target.value as CtcssFrom)
                  }
                  className={inputBase}
                >
                  <option value="no">no (Carrier squelch)</option>
                  <option value="usbinvert">usbinvert (Active Low)</option>
                  <option value="usb">usb (Active High)</option>
                  <option value="dsp">dsp (Software PL decode)</option>
                </select>
              </div>

              <div className="flex flex-col justify-end gap-2 pb-1">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.rxBoost}
                    onChange={(e) => onChange('rxBoost', e.target.checked)}
                    className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                  <span>RX Boost (+20 dB)</span>
                </label>
                <div className="flex items-center gap-4">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.invertPtt}
                      onChange={(e) => onChange('invertPtt', e.target.checked)}
                      className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                    />
                    <span>Invert PTT</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.deemphasis}
                      onChange={(e) => onChange('deemphasis', e.target.checked)}
                      className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                    />
                    <span>De-emphasis</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {config.channelDriver === 'usrp' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div>
                <label htmlFor="usrpHost" className={labelBase}>
                  USRP Partner Host
                </label>
                <input
                  id="usrpHost"
                  type="text"
                  value={config.usrpHost}
                  onChange={(e) => onChange('usrpHost', e.target.value)}
                  className={`${inputBase} font-mono`}
                  placeholder="127.0.0.1"
                />
              </div>
              <div>
                <label htmlFor="usrpTxPort" className={labelBase}>
                  USRP TX Port (UDP)
                </label>
                <input
                  id="usrpTxPort"
                  type="number"
                  value={config.usrpTxPort}
                  onChange={(e) =>
                    onChange('usrpTxPort', Number(e.target.value) || 34001)
                  }
                  className={`${inputBase} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="usrpRxPort" className={labelBase}>
                  USRP RX Port (UDP)
                </label>
                <input
                  id="usrpRxPort"
                  type="number"
                  value={config.usrpRxPort}
                  onChange={(e) =>
                    onChange('usrpRxPort', Number(e.target.value) || 32001)
                  }
                  className={`${inputBase} font-mono tabular-nums`}
                />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Section 03 */}
      <section className="p-5 sm:p-6">
        <div className="mb-4">
          <h3 className="font-display text-base font-semibold text-slate-900">
            03. Docker Runtime & Host Kernel
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Target CPU architecture, container networking mode, and host kernel DAHDI timing passthrough.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="targetArch" className={labelBase}>
              Target Architecture
            </label>
            <select
              id="targetArch"
              value={config.targetArch}
              onChange={(e) => onChange('targetArch', e.target.value as TargetArch)}
              className={inputBase}
            >
              <option value="linux/amd64">linux/amd64 (x86_64 Server / Mini PC)</option>
              <option value="linux/arm64">linux/arm64 (Raspberry Pi 4/5 / ARM)</option>
              <option value="multi">Multi-arch (Buildx amd64 + arm64)</option>
            </select>
          </div>

          <div>
            <label htmlFor="networkMode" className={labelBase}>
              Docker Network Mode
            </label>
            <select
              id="networkMode"
              value={config.networkMode}
              onChange={(e) =>
                onChange('networkMode', e.target.value as NetworkMode)
              }
              className={inputBase}
            >
              <option value="host">host (Recommended for LAN & USB)</option>
              <option value="bridge">bridge (Explicit UDP/TCP port map)</option>
            </select>
          </div>

          <div>
            <label htmlFor="iaxPort" className={labelBase}>
              IAX2 UDP Port
            </label>
            <input
              id="iaxPort"
              type="number"
              min={1024}
              max={65535}
              value={config.iaxPort}
              onChange={(e) =>
                onChange('iaxPort', Number(e.target.value) || 4569)
              }
              className={`${inputBase} font-mono tabular-nums`}
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-6">
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={config.useHostDahdi}
              onChange={(e) => onChange('useHostDahdi', e.target.checked)}
              className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span>Mount host /dev/dahdi kernel timing module</span>
          </label>

          {isUsb && (
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.usbPrivileged}
                onChange={(e) => onChange('usbPrivileged', e.target.checked)}
                className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>Use privileged mode for USB hotplug re-enumeration</span>
            </label>
          )}
        </div>
      </section>

      {/* Section 04 */}
      <section className="p-5 sm:p-6">
        <div className="mb-4">
          <h3 className="font-display text-base font-semibold text-slate-900">
            04. Apache2 + Allmon3, DVSwitch &amp; EchoLink
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Optional web dashboard (Apache2 reverse proxy), DVSwitch digital bridge, and EchoLink gateway inside the container.
          </p>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={config.enableAllmon3}
                onChange={(e) => onChange('enableAllmon3', e.target.checked)}
                className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>Include Allmon3 Web Dashboard (Apache2 + supervisord)</span>
            </label>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              Port {config.allmon3Port}/tcp
            </span>
          </div>

          {config.enableAllmon3 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="allmon3Port" className={labelBase}>
                  Apache2 / Allmon3 HTTP Port
                </label>
                <input
                  id="allmon3Port"
                  type="number"
                  value={config.allmon3Port}
                  onChange={(e) =>
                    onChange('allmon3Port', Number(e.target.value) || 8080)
                  }
                  className={`${inputBase} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="allmon3User" className={labelBase}>
                  Allmon3 Admin User
                </label>
                <input
                  id="allmon3User"
                  type="text"
                  value={config.allmon3User}
                  onChange={(e) => onChange('allmon3User', e.target.value)}
                  className={`${inputBase} font-mono`}
                />
              </div>
              <div>
                <label htmlFor="amiSecret" className={labelBase}>
                  Asterisk AMI Secret
                </label>
                <input
                  id="amiSecret"
                  type="text"
                  value={config.amiSecret}
                  onChange={(e) => onChange('amiSecret', e.target.value)}
                  className={`${inputBase} font-mono`}
                />
              </div>
            </div>
          )}

          {/* DVSwitch Server */}
          <div className="pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between gap-4 mb-3">
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.enableDvswitch}
                  onChange={(e) => onChange('enableDvswitch', e.target.checked)}
                  className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <span>Install &amp; Configure DVSwitch Server (Analog_Bridge + MMDVM_Bridge)</span>
              </label>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                USRP {config.usrpRxPort}/{config.usrpTxPort}
              </span>
            </div>

            {config.enableDvswitch && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="dvswitchMode" className={labelBase}>
                    Digital Voice Mode
                  </label>
                  <select
                    id="dvswitchMode"
                    value={config.dvswitchMode}
                    onChange={(e) =>
                      onChange('dvswitchMode', e.target.value as AslConfig['dvswitchMode'])
                    }
                    className={inputBase}
                  >
                    <option value="DMR">DMR (BrandMeister / TGIF / FreeDMR)</option>
                    <option value="YSF">YSF (System Fusion)</option>
                    <option value="P25">P25</option>
                    <option value="NXDN">NXDN</option>
                    <option value="DStar">D-Star</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="dvswitchDmrId" className={labelBase}>
                    DMR / CCS7 ID
                  </label>
                  <input
                    id="dvswitchDmrId"
                    type="text"
                    inputMode="numeric"
                    value={config.dvswitchDmrId}
                    onChange={(e) => onChange('dvswitchDmrId', e.target.value)}
                    className={`${inputBase} font-mono tabular-nums`}
                    placeholder="3100001"
                  />
                </div>

                <div>
                  <label htmlFor="dvswitchTalkgroup" className={labelBase}>
                    Default Talkgroup (TG)
                  </label>
                  <input
                    id="dvswitchTalkgroup"
                    type="text"
                    inputMode="numeric"
                    value={config.dvswitchTalkgroup}
                    onChange={(e) => onChange('dvswitchTalkgroup', e.target.value)}
                    className={`${inputBase} font-mono tabular-nums`}
                    placeholder="3100"
                  />
                </div>

                <div>
                  <label htmlFor="dvswitchServerHost" className={labelBase}>
                    DMR Master Host
                  </label>
                  <input
                    id="dvswitchServerHost"
                    type="text"
                    value={config.dvswitchServerHost}
                    onChange={(e) => onChange('dvswitchServerHost', e.target.value)}
                    className={`${inputBase} font-mono`}
                    placeholder="3103.master.brandmeister.network"
                  />
                </div>

                <div>
                  <label htmlFor="dvswitchServerPort" className={labelBase}>
                    Master UDP Port
                  </label>
                  <input
                    id="dvswitchServerPort"
                    type="number"
                    value={config.dvswitchServerPort}
                    onChange={(e) =>
                      onChange('dvswitchServerPort', Number(e.target.value) || 62031)
                    }
                    className={`${inputBase} font-mono tabular-nums`}
                  />
                </div>

                <div>
                  <label htmlFor="dvswitchPassword" className={labelBase}>
                    Hotspot Security Password
                  </label>
                  <input
                    id="dvswitchPassword"
                    type="text"
                    value={config.dvswitchPassword}
                    onChange={(e) => onChange('dvswitchPassword', e.target.value)}
                    className={`${inputBase} font-mono`}
                    placeholder="BrandMeister hotspot password"
                  />
                </div>

                {config.channelDriver !== 'usrp' && (
                  <div>
                    <label htmlFor="dvswitchBridgeNode" className={labelBase}>
                      Private ASL Bridge Node #
                    </label>
                    <input
                      id="dvswitchBridgeNode"
                      type="text"
                      inputMode="numeric"
                      value={config.dvswitchBridgeNode}
                      onChange={(e) => onChange('dvswitchBridgeNode', e.target.value)}
                      className={`${inputBase} font-mono tabular-nums`}
                      placeholder="1999"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between gap-4 mb-3">
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.enableEchoLink}
                  onChange={(e) => onChange('enableEchoLink', e.target.checked)}
                  className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <span>Enable EchoLink Gateway (chan_echolink)</span>
              </label>
              <span className="text-xs font-mono text-slate-500">
                UDP 5198-5199 · TCP 5200
              </span>
            </div>

            {config.enableEchoLink && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label htmlFor="echoLinkCallsign" className={labelBase}>
                    EchoLink Callsign
                  </label>
                  <input
                    id="echoLinkCallsign"
                    type="text"
                    value={config.echoLinkCallsign}
                    onChange={(e) =>
                      onChange('echoLinkCallsign', e.target.value.toUpperCase())
                    }
                    className={`${inputBase} font-mono uppercase`}
                  />
                </div>
                <div>
                  <label htmlFor="echoLinkNode" className={labelBase}>
                    EchoLink Node #
                  </label>
                  <input
                    id="echoLinkNode"
                    type="text"
                    value={config.echoLinkNode}
                    onChange={(e) => onChange('echoLinkNode', e.target.value)}
                    className={`${inputBase} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label htmlFor="echoLinkPassword" className={labelBase}>
                    EchoLink Password
                  </label>
                  <input
                    id="echoLinkPassword"
                    type="text"
                    value={config.echoLinkPassword}
                    onChange={(e) => onChange('echoLinkPassword', e.target.value)}
                    className={`${inputBase} font-mono`}
                  />
                </div>
                <div>
                  <label htmlFor="echoLinkEmail" className={labelBase}>
                    Operator Email
                  </label>
                  <input
                    id="echoLinkEmail"
                    type="email"
                    value={config.echoLinkEmail}
                    onChange={(e) => onChange('echoLinkEmail', e.target.value)}
                    className={inputBase}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
