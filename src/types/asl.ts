export type DeploymentProfileId =
  | 'usb-simplex'
  | 'cloud-hub'
  | 'dvswitch-bridge'
  | 'repeater-controller';

export type ChannelDriver =
  | 'simpleusb'
  | 'usbradio'
  | 'dahdi-pseudo'
  | 'usrp';

export type DuplexMode = '0' | '1' | '2' | '3';

export type NetworkMode = 'host' | 'bridge';

export type TargetArch = 'linux/amd64' | 'linux/arm64' | 'multi';

export type CarrierFrom = 'usbinvert' | 'usb' | 'dsp' | 'vox' | 'no';

export type CtcssFrom = 'no' | 'usbinvert' | 'usb' | 'dsp';

export type DvswitchMode = 'DMR' | 'YSF' | 'P25' | 'NXDN' | 'DStar';

export interface AslConfig {
  profileId: DeploymentProfileId;
  nodeNumber: string;
  callsign: string;
  nodePassword: string;
  location: string;
  frequencyMhz: string;
  plTone: string;
  targetArch: TargetArch;
  networkMode: NetworkMode;
  iaxPort: number;
  channelDriver: ChannelDriver;
  duplex: DuplexMode;
  carrierFrom: CarrierFrom;
  ctcssFrom: CtcssFrom;
  invertPtt: boolean;
  rxBoost: boolean;
  deemphasis: boolean;
  useHostDahdi: boolean;
  usbPrivileged: boolean;
  enableAllmon3: boolean;
  allmon3Port: number;
  allmon3User: string;
  allmon3Password: string;
  amiSecret: string;
  enableEchoLink: boolean;
  echoLinkCallsign: string;
  echoLinkPassword: string;
  echoLinkNode: string;
  echoLinkEmail: string;
  enableDvswitch: boolean;
  dvswitchBridgeNode: string;
  dvswitchMode: DvswitchMode;
  dvswitchDmrId: string;
  dvswitchTalkgroup: string;
  dvswitchServerHost: string;
  dvswitchServerPort: number;
  dvswitchPassword: string;
  usrpHost: string;
  usrpTxPort: number;
  usrpRxPort: number;
  totSeconds: number;
  hangTimeMs: number;
  timezone: string;
}

export interface ProfilePreset {
  id: DeploymentProfileId;
  name: string;
  summary: string;
  hardwareNote: string;
  defaults: Partial<AslConfig>;
}

export interface GeneratedFile {
  path: string;
  language: 'dockerfile' | 'yaml' | 'bash' | 'ini' | 'markdown';
  executable?: boolean;
  description: string;
  content: string;
}

export type CheckSeverity = 'ok' | 'warn' | 'action';

export interface ValidationCheck {
  id: string;
  severity: CheckSeverity;
  title: string;
  detail: string;
}
