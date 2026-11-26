import { AslConfig, GeneratedFile, ValidationCheck } from '../types/asl';

function sanitizeToken(val: string, fallback: string): string {
  const cleaned = val.replace(/[\r\n"'`$\\]/g, '').trim();
  return cleaned || fallback;
}

function getRxChannelLine(cfg: AslConfig): string {
  switch (cfg.channelDriver) {
    case 'simpleusb':
      return 'rxchannel = SimpleUSB/usb';
    case 'usbradio':
      return 'rxchannel = Radio/usb';
    case 'usrp': {
      const host = sanitizeToken(cfg.usrpHost, '127.0.0.1');
      return `rxchannel = USRP/${host}:${cfg.usrpTxPort}:${cfg.usrpRxPort}`;
    }
    case 'dahdi-pseudo':
    default:
      return 'rxchannel = dahdi/pseudo';
  }
}

export function generateValidationChecks(cfg: AslConfig): ValidationCheck[] {
  const checks: ValidationCheck[] = [];
  const node = sanitizeToken(cfg.nodeNumber, '59999');
  const callsign = sanitizeToken(cfg.callsign, 'N0CALL').toUpperCase();

  if (!/^\d{4,7}$/.test(node)) {
    checks.push({
      id: 'node-format',
      severity: 'warn',
      title: 'Node number format',
      detail: 'AllStarLink node numbers are typically 4 to 7 digits assigned from allstarlink.org.',
    });
  } else {
    checks.push({
      id: 'node-format',
      severity: 'ok',
      title: `Node ${node} syntax valid`,
      detail: `Configured for ${callsign} using IAX2 UDP/${cfg.iaxPort} registration.`,
    });
  }

  if (cfg.nodePassword.includes('YOUR_ASL') || cfg.nodePassword.trim().length < 4) {
    checks.push({
      id: 'node-secret',
      severity: 'action',
      title: 'Replace placeholder node password',
      detail: 'Update config/asterisk/iax.conf or the Node Password field with your AllStarLink portal secret before starting.',
    });
  }

  if (cfg.channelDriver === 'dahdi-pseudo' && !cfg.useHostDahdi) {
    checks.push({
      id: 'dahdi-required',
      severity: 'action',
      title: 'Host DAHDI required for dahdi/pseudo',
      detail: 'The dahdi/pseudo channel driver requires /dev/dahdi passed from the Docker host. Enable Host DAHDI or switch to USRP.',
    });
  } else if (cfg.useHostDahdi) {
    checks.push({
      id: 'dahdi-host',
      severity: 'ok',
      title: 'Host DAHDI kernel module enabled',
      detail: 'Includes scripts/host-dahdi-setup.sh to load dahdi + dahdi_dummy on the Linux host and mount /dev/dahdi into Docker.',
    });
  } else {
    checks.push({
      id: 'timerfd-only',
      severity: 'ok',
      title: 'Pure userspace timing (res_timing_timerfd)',
      detail: 'Configured without host DAHDI kernel modules; uses timerfd timing for Asterisk 20 / ASL3.',
    });
  }

  const isUsbDriver = cfg.channelDriver === 'simpleusb' || cfg.channelDriver === 'usbradio';
  if (isUsbDriver && cfg.networkMode === 'bridge') {
    checks.push({
      id: 'usb-bridge',
      severity: 'warn',
      title: 'Bridge mode with USB radio',
      detail: 'Bridge networking works with port forwarding, though host networking is simpler for local LAN IAX2 & USB setups.',
    });
  }

  if (cfg.networkMode === 'bridge') {
    checks.push({
      id: 'nat-forward',
      severity: 'ok',
      title: 'Explicit UDP port mapping active',
      detail: `Forward UDP ${cfg.iaxPort} on your router/firewall to the Docker host for inbound AllStarLink node connections.`,
    });
  }

  if (cfg.enableAllmon3 && (cfg.allmon3Password.includes('ChangeMe') || cfg.amiSecret.includes('change_me'))) {
    checks.push({
      id: 'allmon-creds',
      severity: 'warn',
      title: 'Default Allmon3 / AMI credentials',
      detail: 'Change the Allmon3 login password and AMI secret before exposing port ' + cfg.allmon3Port + ' beyond localhost.',
    });
  }

  return checks;
}

export function generateBundleFiles(cfg: AslConfig): GeneratedFile[] {
  const node = sanitizeToken(cfg.nodeNumber, '59999');
  const callsign = sanitizeToken(cfg.callsign, 'N0CALL').toUpperCase();
  const nodePassword = sanitizeToken(cfg.nodePassword, 'YOUR_ASL_NODE_PASSWORD');
  const location = sanitizeToken(cfg.location, 'Denver, CO');
  const freq = sanitizeToken(cfg.frequencyMhz, '446.100');
  const pl = sanitizeToken(cfg.plTone, '100.0');
  const amiSecret = sanitizeToken(cfg.amiSecret, 'asl3_ami_secret');
  const allmonUser = sanitizeToken(cfg.allmon3User, 'admin');
  const allmonPass = sanitizeToken(cfg.allmon3Password, 'ChangeMeAllmon3!');
  const tz = sanitizeToken(cfg.timezone, 'UTC');
  const isUsb = cfg.channelDriver === 'simpleusb' || cfg.channelDriver === 'usbradio';

  const files: GeneratedFile[] = [];

  // 1. Dockerfile
  const extraAptPackages = [
    'asl3-asterisk',
    'asl3-menu',
    ...(cfg.enableAllmon3 ? ['allmon3', 'apache2', 'supervisor'] : []),
  ].join(' \\\n    ');

  const apacheSetupBlock = cfg.enableAllmon3
    ? `
# 4. Configure Apache2 reverse proxy for Allmon3 on port ${cfg.allmon3Port}
RUN a2enmod proxy_http proxy_wstunnel rewrite \\
    && a2enconf allmon3 \\
    && sed -i "s/Listen 80/Listen ${cfg.allmon3Port}/g" /etc/apache2/ports.conf \\
    && sed -i "s/<VirtualHost \\*:80>/<VirtualHost *:${cfg.allmon3Port}>/g" /etc/apache2/sites-available/000-default.conf \\
    && sed -i "s|</VirtualHost>|    RedirectMatch ^/\\$ /allmon3/\\n</VirtualHost>|" /etc/apache2/sites-available/000-default.conf \\
    && mkdir -p /var/run/apache2 /var/log/apache2
`
    : '';

  const dockerfile = `# AllStarLink 3 (ASL3) Container Image
# Base: Debian 12 (Bookworm) with official repo.allstarlink.org packages
FROM debian:bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive \\
    TZ=${tz} \\
    ASL_NODE=${node} \\
    ASL_CALLSIGN=${callsign}

# 1. Install base tooling, audio utilities, and USB/HID runtime libraries
RUN apt-get update && apt-get install -y --no-install-recommends \\
    ca-certificates \\
    curl \\
    gnupg \\
    lsb-release \\
    sudo \\
    tzdata \\
    usbutils \\
    alsa-utils \\
    sox \\
    libusb-1.0-0 \\
    procps \\
    sqlite3 \\
    && ln -snf /usr/share/zoneinfo/$TZ /etc/localtime && echo $TZ > /etc/timezone \\
    && rm -rf /var/lib/apt/lists/*

# 2. Register the official AllStarLink 3 APT repository
RUN curl -fsSL https://repo.allstarlink.org/public/asl-apt-repos.deb12_all.deb -o /tmp/asl-apt-repos.deb \\
    && dpkg -i /tmp/asl-apt-repos.deb \\
    && rm -f /tmp/asl-apt-repos.deb

# 3. Prevent Debian post-install scripts from calling systemd inside Docker build
RUN printf '#!/bin/sh\\nexit 101\\n' > /usr/sbin/policy-rc.d \\
    && chmod +x /usr/sbin/policy-rc.d \\
    && apt-get update \\
    && apt-get install -y --no-install-recommends \\
    ${extraAptPackages} \\
    && rm -f /usr/sbin/policy-rc.d \\
    && rm -rf /var/lib/apt/lists/*
${apacheSetupBlock}
# 5. Preserve package defaults, then overlay custom ASL3 configs so mounted volumes auto-seed cleanly
RUN mkdir -p /opt/asl-defaults/asterisk /opt/asl-defaults/allmon3 /var/run/asterisk /var/log/asterisk \\
    && cp -a /etc/asterisk/. /opt/asl-defaults/asterisk/ \\
    && ([ -d /etc/allmon3 ] && cp -a /etc/allmon3/. /opt/asl-defaults/allmon3/ || true)
COPY config/asterisk/ /opt/asl-defaults/asterisk/
${cfg.enableAllmon3 ? 'COPY config/allmon3/ /opt/asl-defaults/allmon3/\nCOPY supervisord.conf /etc/supervisor/conf.d/asl3.conf\n' : ''}
COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

EXPOSE ${cfg.iaxPort}/udp${cfg.enableAllmon3 ? ` ${cfg.allmon3Port}/tcp` : ''}${cfg.enableEchoLink ? ' 5198/udp 5199/udp 5200/tcp' : ''}${cfg.channelDriver === 'usrp' ? ` ${cfg.usrpRxPort}/udp ${cfg.usrpTxPort}/udp` : ''}

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \\
    CMD asterisk -rx "core show uptime" >/dev/null 2>&1 || exit 1

ENTRYPOINT ["/entrypoint.sh"]
`;

  files.push({
    path: 'Dockerfile',
    language: 'dockerfile',
    description: 'Debian 12 image installing official ASL3 packages without systemd build failures.',
    content: dockerfile,
  });

  // 2. docker-compose.yml
  const platformLine =
    cfg.targetArch === 'multi'
      ? '    # Build with: docker buildx build --platform linux/amd64,linux/arm64 .'
      : `    platform: ${cfg.targetArch}`;

  const networkSection =
    cfg.networkMode === 'host'
      ? `    network_mode: host`
      : `    ports:
      - "${cfg.iaxPort}:${cfg.iaxPort}/udp"${
          cfg.enableAllmon3 ? `\n      - "${cfg.allmon3Port}:${cfg.allmon3Port}/tcp"` : ''
        }${
          cfg.enableEchoLink
            ? `\n      - "5198:5198/udp"\n      - "5199:5199/udp"\n      - "5200:5200/tcp"`
            : ''
        }${
          cfg.channelDriver === 'usrp'
            ? `\n      - "${cfg.usrpRxPort}:${cfg.usrpRxPort}/udp"\n      - "${cfg.usrpTxPort}:${cfg.usrpTxPort}/udp"`
            : ''
        }`;

  const deviceLines: string[] = [];
  if (isUsb) {
    deviceLines.push('      - "/dev/bus/usb:/dev/bus/usb"');
    deviceLines.push('      - "/dev/snd:/dev/snd"');
  }
  if (cfg.useHostDahdi) {
    deviceLines.push('      - "/dev/dahdi:/dev/dahdi"');
  }

  const devicesBlock =
    deviceLines.length > 0
      ? `    devices:\n${deviceLines.join('\n')}`
      : '    # No hardware devices required for this profile';

  const usbCgroupBlock =
    isUsb && !cfg.usbPrivileged
      ? `    device_cgroup_rules:
      - "c 189:* rmw"   # USB bus devices (CM108/CM119)
      - "c 116:* rmw"   # ALSA sound devices
      - "c 242:* rmw"   # HIDRAW GPIO PTT/COS (if kernel assigns major 242)
    group_add:
      - audio
      - plugdev`
      : isUsb && cfg.usbPrivileged
      ? `    privileged: true   # Allows dynamic USB / hidraw re-enumeration`
      : '';

  const compose = `services:
  allstarlink:
    build:
      context: .
      dockerfile: Dockerfile
${platformLine}
    container_name: asl3-node-${node}
    restart: unless-stopped
${networkSection}
    environment:
      - TZ=${tz}
      - ASL_NODE=${node}
      - ASL_CALLSIGN=${callsign}
      - FORCE_OVERWRITE_CONFIG=false
    cap_add:
      - SYS_NICE
      - NET_ADMIN
    ulimits:
      rtprio: 99
      memlock: -1
${devicesBlock}
${usbCgroupBlock ? usbCgroupBlock + '\n' : ''}    volumes:
      - ./data/asterisk:/etc/asterisk${
        cfg.enableAllmon3 ? `\n      - ./data/allmon3:/etc/allmon3` : ''
      }
      - ./data/custom-sounds:/var/lib/asterisk/sounds/custom
      - ./logs:/var/log/asterisk
`;

  files.push({
    path: 'docker-compose.yml',
    language: 'yaml',
    description: 'Compose definition with real-time audio ulimits, persistent volumes, and device/port rules.',
    content: compose,
  });

  // 3. entrypoint.sh
  const entrypoint = `#!/usr/bin/env bash
set -euo pipefail

echo "[ASL3-Docker] Booting AllStarLink 3 Node ${node} (${callsign})"

mkdir -p /etc/asterisk /var/lib/asterisk/sounds/custom /var/log/asterisk /var/run/asterisk /var/spool/asterisk

# Seed Asterisk configuration on first run (or when FORCE_OVERWRITE_CONFIG=true)
if [ "\${FORCE_OVERWRITE_CONFIG:-false}" = "true" ] || [ ! -f /etc/asterisk/rpt.conf ]; then
  echo "[ASL3-Docker] Seeding /etc/asterisk from /opt/asl-defaults/asterisk..."
  cp -a /opt/asl-defaults/asterisk/. /etc/asterisk/
fi
${
  cfg.enableAllmon3
    ? `
mkdir -p /etc/allmon3
if [ "\${FORCE_OVERWRITE_CONFIG:-false}" = "true" ] || [ ! -f /etc/allmon3/allmon3.ini ]; then
  echo "[ASL3-Docker] Seeding /etc/allmon3 from /opt/asl-defaults/allmon3..."
  cp -a /opt/asl-defaults/allmon3/. /etc/allmon3/
fi
if [ -f /etc/allmon3/users.htpasswd ] && command -v allmon3-passwd >/dev/null 2>&1; then
  true
fi
`
    : ''
}
# Hardware & timing diagnostics
if [ -e /dev/dahdi/ctl ]; then
  echo "[ASL3-Docker] Detected host /dev/dahdi/ctl timing interface."
else
  echo "[ASL3-Docker] /dev/dahdi/ctl not present; using Asterisk userspace timerfd."
fi

if [ -d /dev/snd ]; then
  echo "[ASL3-Docker] ALSA audio devices visible under /dev/snd."
fi

chown -R asterisk:asterisk /etc/asterisk /var/lib/asterisk /var/log/asterisk /var/run/asterisk /var/spool/asterisk || true
${
  cfg.enableAllmon3
    ? `chown -R allmon3:allmon3 /etc/allmon3 2>/dev/null || chown -R asterisk:asterisk /etc/allmon3 || true

echo "[ASL3-Docker] Starting supervisord (Asterisk + Allmon3 on port ${cfg.allmon3Port})..."
exec /usr/bin/supervisord -n -c /etc/supervisor/conf.d/asl3.conf
`
    : `echo "[ASL3-Docker] Starting Asterisk in foreground..."
exec /usr/sbin/asterisk -f -U asterisk -G asterisk -vvvg
`
}`;

  files.push({
    path: 'entrypoint.sh',
    language: 'bash',
    executable: true,
    description: 'Seeds persistent config volumes, sets asterisk permissions, and starts Asterisk/Allmon3.',
    content: entrypoint,
  });

  // 4. supervisord.conf (if Allmon3 enabled)
  if (cfg.enableAllmon3) {
    const supervisord = `[supervisord]
nodaemon=true
user=root
logfile=/dev/null
logfile_maxbytes=0
pidfile=/var/run/supervisord.pid

[program:asterisk]
command=/usr/sbin/asterisk -f -U asterisk -G asterisk -vvvg
autostart=true
autorestart=true
priority=10
stdout_logfile=/dev/stdout
stdout_logfile_maxbytes=0
stderr_logfile=/dev/stderr
stderr_logfile_maxbytes=0

[program:allmon3]
command=/usr/bin/allmon3
autostart=true
autorestart=true
priority=20
startsecs=3
stdout_logfile=/dev/stdout
stdout_logfile_maxbytes=0
stderr_logfile=/dev/stderr
stderr_logfile_maxbytes=0

[program:apache2]
command=/usr/sbin/apachectl -D FOREGROUND
autostart=true
autorestart=true
priority=30
startsecs=2
stdout_logfile=/dev/stdout
stdout_logfile_maxbytes=0
stderr_logfile=/dev/stderr
stderr_logfile_maxbytes=0
`;
    files.push({
      path: 'supervisord.conf',
      language: 'ini',
      description: 'Supervises Asterisk, Allmon3 WebSocket backend, and Apache2 HTTP proxy inside Docker.',
      content: supervisord,
    });
  }

  // 5. config/asterisk/rpt.conf
  const rptConf = `; AllStarLink 3 app_rpt configuration
; Generated for Node ${node} (${callsign})

[${node}](node-main)
${getRxChannelLine(cfg)}
duplex = ${cfg.duplex}
hangtime = ${cfg.hangTimeMs}
althangtime = ${Math.max(cfg.hangTimeMs, 100)}
totime = ${cfg.totSeconds * 1000}
idrecording = |i${callsign}
idtalkover = |i${callsign}
idtime = 540000
politeid = 30000

; Node telemetry & status reporting
statpost_program = /usr/bin/wget,-q,--timeout=15,--tries=1,--output-document=/dev/null
statpost_url = http://stats.allstarlink.org/uhandler.php

[node-main](!)
accountcode = RADIO
context = radio
callerid = "${callsign}" <000000${node}>
erxgain = -3
etxgain = 3
eannmode = 1
controlstates = controlstates
scheduler = schedule
functions = functions
phone_functions = functions
link_functions = functions
telemetry = telemetry
morse = morse
wait_times = wait-times
startup_macro = *81

[functions]
1 = ilink,1       ; Disconnect specified link
2 = ilink,2       ; Connect specified link (monitor only)
3 = ilink,3       ; Connect specified link (transceive)
4 = ilink,4       ; Enter command mode on specified link
5 = macro,1       ; Execute macro
6 = ilink,6       ; Disconnect all links
70 = ilink,5      ; System status
71 = ilink,11     ; Disconnect permanently connected link
72 = ilink,12     ; Monitor permanently connected link
73 = ilink,13     ; Transceive permanently connected link
80 = status,11    ; Force ID (local only)
81 = status,12    ; Give Time of Day (local only)
99 = cop,6        ; PTT (phone mode only)

[macro]
1 = *32000#

[telemetry]
ct1 = |t(350,0,100,2048)(500,0,100,2048)(660,0,100,2048)
ct2 = |t(660,880,150,2048)
ct3 = |t(440,0,150,4096)
ct4 = |t(550,0,150,2048)
ct5 = |t(660,0,150,2048)
ct6 = |t(880,0,150,2048)
ct7 = |t(660,440,150,2048)
ct8 = |t(700,1100,150,2048)
remotetx = |t(1633,0,50,3000)(0,0,80,0)(1209,0,50,3000)
remotemon = |t(1209,0,50,2048)
cmdmode = |t(900,903,200,2048)
functcomplete = |t(1000,0,100,2048)(0,0,100,0)(1000,0,100,2048)
patchup = rpt/callproceeding
patchdn = rpt/callterminated

[morse]
speed = 20
frequency = 800
amplitude = 4096
idfrequency = 750
idamplitude = 1024

[wait-times]
telemwait = 2000
idwait = 500
unkeywait = ${cfg.duplex === '0' || cfg.duplex === '1' ? '200' : '1000'}
calltermwait = 2000

[controlstates]
0 = rptena,lnkena,apena,totena,ufena,noice

[schedule]

[nodes]
${node} = radio@127.0.0.1:${cfg.iaxPort}/${node},NONE

; Metadata for ASL node list (${location} · ${freq} MHz · PL ${pl})
`;

  files.push({
    path: 'config/asterisk/rpt.conf',
    language: 'ini',
    description: `Main app_rpt configuration for node ${node} (${callsign}) using ${cfg.channelDriver}.`,
    content: rptConf,
  });

  // 6. config/asterisk/iax.conf
  const iaxConf = `; Inter-Asterisk eXchange (IAX2) configuration for AllStarLink 3
[general]
bindport = ${cfg.iaxPort}
bindaddr = 0.0.0.0
disallow = all
allow = ulaw
allow = adpcm
allow = g726aal2
allow = gsm
jitterbuffer = yes
forcejitterbuffer = yes
dropcount = 2
maxjitterbuffer = 4000
maxjitterinterps = 10
resyncthreshold = 1000
maxexcessbuffer = 80
minexcessbuffer = 10
jittershrinkrate = 1
tos = 0x1E
autokill = yes
delayreject = yes
srvlookup = yes

; Register with AllStarLink portal
register => ${node}:${nodePassword}@register.allstarlink.org

[radio-proxy]
type = user
deny = 0.0.0.0/0.0.0.0
permit = 127.0.0.1/255.255.255.0
context = radio-secure-proxy
disallow = all
allow = ulaw
transfer = no

[allstar-sys]
type = user
context = allstar-sys
auth = rsa
inkeys = allstar
disallow = all
allow = ulaw

[allstar-public]
type = user
context = allstar-public
auth = md5
secret = allstar
disallow = all
allow = ulaw
allow = gsm

[radio]
type = user
disallow = all
allow = ulaw
allow = adpcm
allow = g726aal2
allow = gsm
codecpriority = host
context = radio-secure
transfer = no
`;

  files.push({
    path: 'config/asterisk/iax.conf',
    language: 'ini',
    description: `IAX2 registration and codec settings bound to UDP port ${cfg.iaxPort}.`,
    content: iaxConf,
  });

  // 7. config/asterisk/extensions.conf
  const extensionsConf = `; Asterisk dialplan for AllStarLink 3 Node ${node}
[general]
static = yes
writeprotect = no

[globals]
HOMENPA = 999
NODE = ${node}

[radio-secure]
exten => ${node},1,Rpt(${node})

[radio-secure-proxy]
exten => ${node},1,Rpt(${node}|X)

[allstar-sys]
exten => _1.,1,Rpt(\${EXTEN:1}|Rrpt/node:NODE:rpt/in-call:digits/0:PARKED|120)
exten => _1.,n,Hangup

exten => _2.,1,Ringing
exten => _2.,n,Wait(3)
exten => _2.,n,Answer
exten => _2.,n,Playback(rpt/node)
exten => _2.,n,Saydigits(\${EXTEN:1})
exten => _2.,n,Rpt(\${EXTEN:1}|P|\${CALLERID(name)})
exten => _2.,n,Hangup

[allstar-public]
exten => s,1,Ringing
exten => s,n,Set(RESP=\${CURL(https://register.allstarlink.org/cgi-bin/authwebphone.pl?CALLSIGN=\${CALLERID(name)})})
exten => s,n,GotoIf($["\${RESP:0:1}" = "?"]?hangit)
exten => s,n,Answer
exten => s,n,Wait(3)
exten => s,n,Playback(rpt/node)
exten => s,n,Saydigits(\${RESP:1})
exten => s,n,Rpt(\${RESP:1}|P|\${CALLERID(name)})
exten => s,n(hangit),Hangup
${
  cfg.enableEchoLink
    ? `
[radio-echolink]
exten => ${node},1,Rpt(${node})
`
    : ''
}`;

  files.push({
    path: 'config/asterisk/extensions.conf',
    language: 'ini',
    description: 'Dialplan routing incoming AllStarLink IAX2 connections to app_rpt.',
    content: extensionsConf,
  });

  // 8. Channel driver config (simpleusb.conf or usbradio.conf)
  if (cfg.channelDriver === 'simpleusb') {
    const simpleUsbConf = `; SimpleUSB channel driver configuration (CM108 / CM119 / SHARI / RIM)
[general]

[usb]
eeprom = 0
hdwtype = 0               ; 0 = CM108/CM119 URI, 1 = Doug Hall / custom
rxboost = ${cfg.rxBoost ? '1' : '0'}
carrierfrom = ${cfg.carrierFrom}
ctcssfrom = ${cfg.ctcssFrom}
txmixa = composite
txmixb = no
invertptt = ${cfg.invertPtt ? '1' : '0'}
duplex = ${cfg.duplex === '2' || cfg.duplex === '3' ? '1' : '0'}
plfilter = yes
deemphasis = ${cfg.deemphasis ? '1' : '0'}
preemphasis = 0
rxondelay = 0
rxaudiodelay = 0
`;
    files.push({
      path: 'config/asterisk/simpleusb.conf',
      language: 'ini',
      description: 'USB radio hardware GPIO COS/PTT and audio mixer settings for chan_simpleusb.',
      content: simpleUsbConf,
    });
  } else if (cfg.channelDriver === 'usbradio') {
    const usbRadioConf = `; USBRadio DSP channel driver configuration
[general]

[usb]
hdwtype = 0
rxboost = ${cfg.rxBoost ? '1' : '0'}
txboost = 0
rxctcssrelax = 1
txctcssdefault = ${pl}
rxctcssfreqs = ${pl}
txctcssfreqs = ${pl}
carrierfrom = ${cfg.carrierFrom}
ctcssfrom = ${cfg.ctcssFrom}
rxdemod = flat
txprelim = yes
txlimonly = no
txtoctype = notone
txmixa = composite
txmixb = no
invertptt = ${cfg.invertPtt ? '1' : '0'}
duplex = ${cfg.duplex === '2' || cfg.duplex === '3' ? '1' : '0'}
rxondelay = 0
txoffdelay = 0
deemphasis = ${cfg.deemphasis ? '1' : '0'}
`;
    files.push({
      path: 'config/asterisk/usbradio.conf',
      language: 'ini',
      description: 'Software DSP squelch and CTCSS settings for chan_usbradio.',
      content: usbRadioConf,
    });
  }

  // 9. config/asterisk/modules.conf
  const driverModule =
    cfg.channelDriver === 'simpleusb'
      ? 'load => chan_simpleusb.so'
      : cfg.channelDriver === 'usbradio'
      ? 'load => chan_usbradio.so'
      : cfg.channelDriver === 'usrp'
      ? 'load => chan_usrp.so'
      : '; Headless node: dahdi/pseudo provided by chan_dahdi.so';

  const modulesConf = `; Asterisk module loading configuration for ASL3 Docker
[modules]
autoload = yes

; Explicit core AllStarLink modules
load => app_rpt.so
load => chan_iax2.so
${driverModule}
${cfg.enableEchoLink ? 'load => chan_echolink.so\n' : 'noload => chan_echolink.so\n'}
; Timing source: timerfd operates cleanly inside containers
load => res_timing_timerfd.so
${cfg.useHostDahdi ? 'load => res_timing_dahdi.so\nload => chan_dahdi.so' : 'noload => res_timing_dahdi.so'}

; Disable unused PBX hardware modules inside Docker
noload => chan_alsa.so
noload => chan_oss.so
noload => chan_sip.so
noload => pbx_dundi.so
`;

  files.push({
    path: 'config/asterisk/modules.conf',
    language: 'ini',
    description: 'Loads app_rpt, chosen radio channel driver, and container-safe timing modules.',
    content: modulesConf,
  });

  // 10. config/asterisk/manager.conf
  const managerConf = `; Asterisk Manager Interface (AMI) for Allmon3
[general]
enabled = ${cfg.enableAllmon3 ? 'yes' : 'no'}
port = 5038
bindaddr = 127.0.0.1

[admin]
secret = ${amiSecret}
read = all,system,call,log,verbose,command,agent,user,config
write = all,system,call,log,verbose,command,agent,user,config
`;

  files.push({
    path: 'config/asterisk/manager.conf',
    language: 'ini',
    description: 'AMI socket credentials allowing Allmon3 to monitor and control the node.',
    content: managerConf,
  });

  // 11. Conditional echolink.conf
  if (cfg.enableEchoLink) {
    const echoCall = sanitizeToken(cfg.echoLinkCallsign, `${callsign}-L`).toUpperCase();
    const echoPass = sanitizeToken(cfg.echoLinkPassword, 'YOUR_ECHOLINK_PASSWORD');
    const echoNode = sanitizeToken(cfg.echoLinkNode, '123456');
    const echoEmail = sanitizeToken(cfg.echoLinkEmail, 'operator@example.com');

    const echolinkConf = `; EchoLink channel configuration (chan_echolink)
[el0]
confmode = no
call = ${echoCall}
pwd = ${echoPass}
name = ${callsign} ASL3 Docker
qth = ${location}
email = ${echoEmail}
maxstns = 20
rtcptimeout = 10
node = ${echoNode}
recfile = /tmp/recorded.gsm
astnode = ${node}
context = radio-echolink
server1 = server1.echolink.org
server2 = server2.echolink.org
server3 = server3.echolink.org
freq = ${freq}
tone = ${pl}
power = 1
height = 1
gain = 0
dir = 0
`;
    files.push({
      path: 'config/asterisk/echolink.conf',
      language: 'ini',
      description: 'EchoLink gateway stanza linking EchoLink UDP 5198-5199 to your ASL3 node.',
      content: echolinkConf,
    });
  }

  // 12. Conditional Allmon3 configuration
  if (cfg.enableAllmon3) {
    const allmonIni = `; Allmon3 Node Dashboard Configuration
[${node}]
host = 127.0.0.1
port = 5038
user = admin
pass = ${amiSecret}
`;
    files.push({
      path: 'config/allmon3/allmon3.ini',
      language: 'ini',
      description: `Allmon3 AMI node profile for ${node} (default login: ${allmonUser}).`,
      content: allmonIni,
    });
  }

  // 13. scripts/host-dahdi-setup.sh
  const hostSetupScript = `#!/usr/bin/env bash
set -euo pipefail

# Host preparation script for AllStarLink 3 in Docker
# Run this ONCE on the Linux Docker host (Debian 12, Ubuntu 22.04/24.04, or Raspberry Pi OS)
# Why: Docker containers share the host Linux kernel, so DAHDI timing and USB udev permissions
# must be registered on the host OS.

if [ "\$(id -u)" -ne 0 ]; then
  echo "Please run as root: sudo bash scripts/host-dahdi-setup.sh"
  exit 1
fi

echo "==> Installing kernel headers & DAHDI..."
apt-get update
if grep -qi "bookworm" /etc/os-release; then
  curl -fsSL https://repo.allstarlink.org/public/asl-apt-repos.deb12_all.deb -o /tmp/asl-apt-repos.deb
  dpkg -i /tmp/asl-apt-repos.deb
  rm -f /tmp/asl-apt-repos.deb
  apt-get update
  apt-get install -y asl3-dahdi linux-headers-\$(uname -r) || apt-get install -y dahdi-dkms linux-headers-\$(uname -r)
else
  apt-get install -y dahdi-dkms dahdi-linux linux-headers-\$(uname -r)
fi

echo "==> Loading dahdi and dahdi_dummy kernel modules..."
modprobe dahdi
modprobe dahdi_dummy || true

cat <<'EOF' > /etc/modules-load.d/allstarlink-dahdi.conf
dahdi
dahdi_dummy
EOF

echo "==> Configuring udev rules for /dev/dahdi and CM108/CM119 USB radio interfaces..."
cat <<'EOF' > /etc/udev/rules.d/99-allstarlink-docker.rules
KERNEL=="dahdi/*", MODE="0666"
SUBSYSTEM=="usb", ATTR{idVendor}=="0d8c", MODE="0666", GROUP="plugdev"
SUBSYSTEM=="hidraw", ATTRS{idVendor}=="0d8c", MODE="0666", GROUP="plugdev"
EOF

udevadm control --reload-rules
udevadm trigger

echo "==> Done! Verify /dev/dahdi/ctl exists:"
ls -la /dev/dahdi/ctl || true
`;

  files.push({
    path: 'scripts/host-dahdi-setup.sh',
    language: 'bash',
    executable: true,
    description: 'Linux host script to load dahdi kernel modules and CM108 USB permissions.',
    content: hostSetupScript,
  });

  // 14. README.md
  const readme = `# AllStarLink 3 (ASL3) Docker Node — ${node} (${callsign})

This bundle runs **AllStarLink 3 (Asterisk + app_rpt)** inside a Debian 12 Docker container using the official \`repo.allstarlink.org\` packages.

## Profile Summary

- **Node**: \`${node}\` (${callsign})
- **Channel Driver**: \`${cfg.channelDriver}\` (\`duplex = ${cfg.duplex}\`)
- **Network Mode**: \`${cfg.networkMode}\` (IAX2 UDP \`${cfg.iaxPort}\`)
- **Allmon3 Dashboard**: ${cfg.enableAllmon3 ? `Enabled on port \`${cfg.allmon3Port}\`` : 'Disabled'}
- **Host DAHDI Timing**: ${cfg.useHostDahdi ? 'Enabled (`/dev/dahdi`)' : 'Disabled (`res_timing_timerfd`)'}

## Quick Start

1. **Extract & inspect secrets**
   Update \`YOUR_ASL_NODE_PASSWORD\` in \`config/asterisk/iax.conf\` if you have not already set it.

2. **Prepare the Linux Docker Host** ${cfg.useHostDahdi || isUsb ? '(Required for DAHDI / USB audio)' : '(Optional)'}
   \`\`\`bash
   chmod +x entrypoint.sh scripts/host-dahdi-setup.sh
   sudo bash scripts/host-dahdi-setup.sh
   \`\`\`

3. **Build and Start the Container**
   \`\`\`bash
   docker compose up -d --build
   \`\`\`

4. **Verify Node Registration & Audio**
   \`\`\`bash
   docker exec -it asl3-node-${node} asterisk -rvvv
   \`\`\`
   Inside the Asterisk CLI:
   \`\`\`
   iax2 show registry
   rpt showvars ${node}
   ${cfg.channelDriver === 'simpleusb' ? 'susb tune' : ''}
   \`\`\`

${
  cfg.enableAllmon3
    ? `5. **Open Allmon3 Dashboard**
   Browse to \`http://<your-docker-host-ip>:${cfg.allmon3Port}\` and create your login user inside the container:
   \`\`\`bash
   docker exec -it asl3-node-${node} allmon3-passwd ${allmonUser}
   \`\`\`
`
    : ''
}
## Important Docker Notes

- **Kernel Modules**: Containers share the host kernel, so \`dahdi\` must be loaded on the host (handled by \`scripts/host-dahdi-setup.sh\`).
- **Config Persistence**: On first boot, \`entrypoint.sh\` copies \`config/asterisk/*\` into \`./data/asterisk\`. Subsequent edits inside \`./data/asterisk\` persist across container rebuilds.
- **Port Forwarding**: If using \`bridge\` mode behind NAT, forward UDP \`${cfg.iaxPort}\` to your Docker host so other AllStarLink nodes can initiate connections to you.

## Deploying with Dockhand

Dockhand stores its stacks inside \`/app/data/stacks/<environment>/<stack>\` by default, so it **cannot** see \`/opt/stacks\` unless you explicitly add \`STACKS_DIR=/opt/stacks\` and bind-mount \`/opt/stacks:/opt/stacks\` on the Dockhand container itself.

Choose one of these three approaches:

1. **Mount \`/opt/stacks\` in Dockhand (Recommended for local builds)**
   - In your Dockhand \`docker-compose.yml\`, add:
     \`\`\`yaml
     environment:
       - STACKS_DIR=/opt/stacks
     volumes:
       - /opt/stacks:/opt/stacks
     \`\`\`
   - Recreate Dockhand, extract this ZIP to \`/opt/stacks/allstarlink-docker-${node}\`, open **Stacks** in Dockhand, turn **Build images on deploy (\`--build\`)** **On**, and deploy.
2. **Pre-build once on host & paste YAML into Dockhand (Zero changes to Dockhand)**
   - Extract this ZIP anywhere on your host (e.g. \`~/allstarlink-docker-${node}\`) and run:
     \`\`\`bash
     docker build -t asl3-local:latest .
     \`\`\`
   - In Dockhand **Stacks -> Add Stack**, paste \`docker-compose.yml\`, replace \`build: ...\` with \`image: asl3-local:latest\`, and use absolute host paths for \`volumes:\`.
3. **Git-Backed Stack**
   - Push this folder to a private GitHub or Gitea repository, add it via **Stacks -> Add Stack -> Git**, and enable **Build images on deploy**.

### Opening Allmon3

Allmon3 runs as a backend daemon (\`allmon3\`) proxied by **Apache2** on port \`${cfg.allmon3Port}\`. Browse to:
\`http://<your-docker-host-ip>:${cfg.allmon3Port}/allmon3/\`
`;

  files.push({
    path: 'README.md',
    language: 'markdown',
    description: 'Step-by-step build, Dockhand stack setup, and Asterisk CLI verification guide.',
    content: readme,
  });

  return files;
}
