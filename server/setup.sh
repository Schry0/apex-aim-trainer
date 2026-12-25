#!/usr/bin/env bash
# Aimpex 官方服务器：在一台有公网地址的 Linux 服务器（Ubuntu、Debian 最好）上，用管理员权限跑一次，最后给出一个链接，发给朋友就能一起打。
# 做了什么：
#   1. 装一份单独的 Node 到 /opt/aimpex，不动系统里原来的东西
#   2. 从公开网站拿一整套游戏放到 /var/lib/aimpex，以后有新版本自己会换
#   3. 开一个叫 aimpex 的服务：网页、常开的房间、裁判都在里面。它用一个没有登录权限的账号跑，只能写自己的文件夹
#   4. 自动向 Let's Encrypt 申请免费的 https 证书。跑这个脚本就是同意它的使用条款：https://letsencrypt.org/repository/
#   5. 打开系统自带的 BBR：线路丢包的时候，网页和 TCP 不会慢到底。写在 /etc/sysctl.d/60-aimpex.conf
# 云服务商网页上的防火墙要自己放行：TCP 80、TCP 443、UDP 49160-49200
# 再跑一次不会弄丢东西。看状态：sudo aimpex   不要了：sudo aimpex remove
set -euo pipefail
# 整个放在一个函数里，最后一行才开始跑：下载到一半断了，就什么都不做
main() {
FROM=${FROM:-https://schry0.github.io/apex-aim-trainer/}; HOME_=/opt/aimpex; DATA=/var/lib/aimpex; CONF=/etc/aimpex.env; NAME=${NAME:-香港}; HTTP=${HTTP:-80}; HTTPS=${HTTPS:-443}; UDP=${UDP:-49200}; LOW=${LOW:-49160}; NODE_FROM=${NODE_FROM:-https://nodejs.org/dist/latest-v22.x/}
say() { printf '\n\033[1m%s\033[0m\n' "$*"; }; die() { printf '\n\033[31m%s\033[0m\n' "$*" >&2; exit 1; }
[ "$(id -u)" = 0 ] || die '要用管理员权限：在命令前面加上 sudo 再跑一次。'
[ -d /run/systemd/system ] || die '这个系统没有 systemd。换成 Ubuntu 22.04 或者 24.04 再试。'
case "$(uname -m)" in x86_64) ARCH=x64;; aarch64) ARCH=arm64;; *) die '只支持 64 位的 x86 和 ARM 服务器。';; esac

say '1/5 看看环境…'
# 80 和 443 要空着。被别的程序占了就说是谁，不去动它
if command -v ss > /dev/null; then for p in "$HTTP" "$HTTPS"; do who=$(ss -Hltnp "sport = :$p" 2> /dev/null | sed -n 's/.*users:(("\([^"]*\)".*/\1/p' | head -n1 || true); if [ -n "$who" ] && ! systemctl is-active --quiet aimpex 2> /dev/null; then die "$p 端口已经被 $who 占用了。这台服务器上要是还跑着别的网站，请换一台空的；不要了就先停掉：systemctl disable --now $who"; fi; done; fi
need=(); for c in curl xz tar; do command -v $c > /dev/null || need+=("$c"); done
if [ ${#need[@]} -gt 0 ]; then
  if command -v apt-get > /dev/null; then export DEBIAN_FRONTEND=noninteractive; apt-get update -qq < /dev/null; apt-get install -y -qq curl xz-utils tar ca-certificates < /dev/null > /dev/null; elif command -v dnf > /dev/null; then dnf install -y -q curl xz tar ca-certificates < /dev/null; elif command -v yum > /dev/null; then yum install -y -q curl xz tar ca-certificates < /dev/null; else die "缺这几样，自己装上再跑：${need[*]}"; fi
fi
okip() { [[ ${1:-} =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]]; }
OUT=${IP:-}; for u in https://api.ipify.org https://ipv4.icanhazip.com https://ifconfig.me/ip; do okip "$OUT" && break; OUT=$(curl -4fsS --max-time 8 "$u" 2> /dev/null | tr -d '[:space:]' || true); done
okip "$OUT" || die '查不到这台服务器的公网地址。在命令前面写上它再跑一次，比如：IP=1.2.3.4 bash setup.sh'
echo "公网地址：$OUT"

say '2/5 装 Node…'
mkdir -p "$HOME_"; list=$(curl -fsSL --max-time 30 "${NODE_FROM}SHASUMS256.txt" 2> /dev/null || true); [ -n "$list" ] || { NODE_FROM=https://registry.npmmirror.com/-/binary/node/latest-v22.x/; list=$(curl -fsSL --max-time 30 "${NODE_FROM}SHASUMS256.txt" || true); }; line=$(printf '%s\n' "$list" | grep "linux-$ARCH\.tar\.xz$" || true); [ -n "$line" ] || die '下载不到 Node，看看这台服务器能不能上网。'
sum=${line%% *}; file=${line##* }; ver=${file%.tar.xz}
if [ -x "$HOME_/$ver/bin/node" ]; then echo "已经有了：$ver"; else T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; curl -fL --progress-bar --max-time 600 -o "$T/$file" "$NODE_FROM$file"; echo "$sum  $T/$file" | sha256sum -c - > /dev/null || die 'Node 没下完整，再跑一次。'; tar -xJf "$T/$file" -C "$HOME_"; fi
ln -sfn "$ver" "$HOME_/node"; NODE=$HOME_/node/bin/node; "$NODE" -v

say '3/5 拿游戏文件，自己试跑一遍…'
id aimpex > /dev/null 2>&1 || useradd --system --home-dir "$DATA" --shell /usr/sbin/nologin aimpex; mkdir -p "$DATA/sets" "$DATA/tls"; chown -R aimpex: "$DATA"; chmod 750 "$DATA"
curl -fsSL --max-time 60 -o "$HOME_/fresh.mjs" "${FROM}server/fresh.mjs"; cd "$DATA"; V=$(runuser -u aimpex -- env HOME="$DATA" npm_config_cache="$DATA/.npm" "$NODE" "$HOME_/fresh.mjs" "$FROM" "$DATA" < /dev/null | tail -n1) || die '游戏文件没拿下来，或者试跑没过。隔几分钟再跑一次。'; echo "版本 $V"

say '4/5 开服务…'
umask 022; MORE=$(grep -E '^(PLUGIN|PLUG_REPO)=' "$CONF" 2> /dev/null || true); { echo '# aimpex：由 server/setup.sh 写的。改完运行 systemctl restart aimpex'; echo "IP=$OUT"; echo "NAME=$NAME"; [ -z "${DOMAIN:-}" ] || echo "DOMAIN=$DOMAIN"; echo "HTTP=$HTTP"; echo "HTTPS=$HTTPS"; echo "UDP=$UDP"; echo "UDP_LOW=$LOW"; echo "UPDATE=$FROM"; echo "AIMPEX_DATA=$DATA"; echo "HOME=$DATA"; echo "npm_config_cache=$DATA/.npm"; [ -z "${ACME:-}" ] || echo "ACME=$ACME"; [ -z "${NODE_EXTRA_CA_CERTS:-}" ] || echo "NODE_EXTRA_CA_CERTS=$NODE_EXTRA_CA_CERTS"; [ -z "$MORE" ] || printf '%s\n' "$MORE"; } > "$CONF"
cat > /etc/systemd/system/aimpex.service << U
[Unit]
Description=Aimpex 官方服务器
After=network-online.target
Wants=network-online.target
StartLimitIntervalSec=0

[Service]
User=aimpex
EnvironmentFile=$CONF
WorkingDirectory=$DATA
ExecStart=$NODE $DATA/app/server/main.mjs
Restart=always
RestartSec=2
AmbientCapabilities=CAP_NET_BIND_SERVICE
CapabilityBoundingSet=CAP_NET_BIND_SERVICE
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectControlGroups=yes
RestrictSUIDSGID=yes
ReadWritePaths=$DATA
LimitNOFILE=65536

[Install]
WantedBy=multi-user.target
U
cat > /usr/local/bin/aimpex << 'C'
#!/usr/bin/env bash
# aimpex：看状态、更新、重启、看日志、接上自己的账号系统、卸载
D=/var/lib/aimpex; CONF=/etc/aimpex.env; get() { sed -n "s/.*\"$1\":\"\{0,1\}\([^\",}]*\).*/\1/p" "$D/status.json" 2> /dev/null; }; own() { runuser -u aimpex -- env HOME="$D" AIMPEX_DATA="$D" /opt/aimpex/node/bin/node "$@"; }
[ "$(id -u)" = 0 ] || { echo '前面加上 sudo 再试一次：sudo aimpex'; exit 1; }
case "${1:-}" in
  '') systemctl is-active --quiet aimpex && echo '服务：开着' || echo '服务：没开。看看原因：sudo aimpex log'
      echo "链接：$(get url)"; echo "版本：$(get ver)"; echo "在线：$(get on) 个人"; c=$(get cert); [ "$c" = ok ] && echo "证书：正常，$(date -d "@$(($(get until) / 1000))" '+%-m 月 %-d 日') 到期，会自己换新的" || echo "证书：${c:-还在办}"
      u=$(get udp); [ "${u:-0}" != 0 ] && echo "UDP：$u" || echo 'UDP：没开，只走 TCP'; [ ! -s "$D/lines.txt" ] || { echo; echo '现在在玩的人，线路怎么样：'; sed 's/^/  /' "$D/lines.txt"; }; echo; [ ! -f "$D/plug/cli.mjs" ] || echo '看账号：sudo aimpex accounts'; echo '其他：sudo aimpex update（现在就更新） restart（重启） log（看日志） remove（卸载）' ;;
  update) systemctl kill -s SIGUSR2 --kill-who=main aimpex; echo '正在看有没有新版本。有的话会自己拿下来，等没人玩的时候换上。'; timeout 60 journalctl -u aimpex -n 0 -f -o cat || true ;;
  restart | stop | start) systemctl "$1" aimpex && echo '好了' ;;
  plugin)          # 接上一个私有的 GitHub 仓库，里面是账号系统这类自己的东西。服务器只有这一个仓库的只读钥匙
      R=${2:-}; R=${R#https://github.com/}; R=${R%/}; R=${R%.git}; [[ $R =~ ^[A-Za-z0-9][A-Za-z0-9_.-]*/[A-Za-z0-9_.-]+$ ]] || { echo '后面写上仓库的名字，比如：sudo aimpex plugin 你的名字/aimpex-server'; exit 1; }
      [ -f "$D/app/server/plug.mjs" ] || { echo '这台服务器上的版本太旧。先再跑一次安装那一行，然后再来。'; exit 1; }
      for c in git ssh-keygen; do command -v $c > /dev/null || { echo '装 git…'; if command -v apt-get > /dev/null; then DEBIAN_FRONTEND=noninteractive apt-get update -qq < /dev/null; DEBIAN_FRONTEND=noninteractive apt-get install -y -qq git openssh-client < /dev/null > /dev/null; elif command -v dnf > /dev/null; then dnf install -y -q git openssh-clients < /dev/null; else yum install -y -q git openssh-clients < /dev/null; fi; }; done
      [ -f "$D/plug.key" ] || { ssh-keygen -q -t ed25519 -N '' -C aimpex-server -f "$D/plug.key"; chown aimpex: "$D/plug.key" "$D/plug.key.pub"; }
      n=0; until V=$(own "$D/app/server/plug.mjs" "$R" 2> "$D/plug.err"); do n=$((n + 1)); if [ $n -gt 1 ]; then cat "$D/plug.err"; fi; [ $n -lt 9 ] || exit 1
        [ $n -gt 1 ] || { printf '\n还差一步：让这台服务器读得到你的私有仓库。\n\n1. 复制下面这一整行：\n\n%s\n\n2. 用浏览器打开 https://github.com/%s/settings/keys/new\n3. Title 写 server，Key 里粘贴刚才那一行，“Allow write access”不要勾，点 Add key\n\n' "$(cat "$D/plug.key.pub")" "$R"; }
        read -rp '加好了按回车…' _ < /dev/tty || exit 1; done; rm -f "$D/plug.err"; echo "接上了：$R（$V）"
      grep -vE '^(PLUGIN|PLUG_REPO)=' "$CONF" > "$CONF.new" || true; { echo "PLUGIN=$D/plug/plugin.mjs"; echo "PLUG_REPO=$R"; } >> "$CONF.new"; chmod 644 "$CONF.new"; mv "$CONF.new" "$CONF"; systemctl restart aimpex; sleep 3
      systemctl is-active --quiet aimpex || { echo '服务没有开起来，看看原因：sudo aimpex log'; exit 1; }; echo '以后仓库里有新的，会自己换上。不用它了：sudo aimpex unplug'; if [ -f "$D/plug/cli.mjs" ]; then echo; own "$D/plug/cli.mjs"; fi ;;
  unplug) grep -vE '^(PLUGIN|PLUG_REPO)=' "$CONF" > "$CONF.new" || true; chmod 644 "$CONF.new"; mv "$CONF.new" "$CONF"; systemctl restart aimpex; echo '不用了。现在有链接的人都能进。原来的账号还留着，再接上就能接着用。' ;;
  accounts) [ -f "$D/plug/cli.mjs" ] || { echo '还没有接上账号系统。'; exit 1; }; shift; own "$D/plug/cli.mjs" "$@" ;;
  log) journalctl -u aimpex -n "${2:-60}" --no-pager -o cat ;;
  remove) read -rp '要卸载吗？房间和网页都会停掉，账号也会删掉。输入 yes 继续：' a < /dev/tty; [ "$a" = yes ] || exit 0; systemctl disable --now aimpex || true; if [ -f /etc/sysctl.d/60-aimpex.conf ]; then rm -f /etc/sysctl.d/60-aimpex.conf /etc/modules-load.d/aimpex.conf; sysctl -q -w net.ipv4.tcp_congestion_control=cubic net.core.default_qdisc=fq_codel net.ipv4.tcp_notsent_lowat=4294967295 net.ipv4.tcp_thin_linear_timeouts=0 net.ipv4.tcp_slow_start_after_idle=1 2> /dev/null || true; fi; rm -f /etc/systemd/system/aimpex.service /etc/aimpex.env /usr/local/bin/aimpex; systemctl daemon-reload; rm -rf /opt/aimpex /var/lib/aimpex; userdel aimpex 2> /dev/null || true; echo '卸载好了' ;;
  *) echo '不认识这个。只写 sudo aimpex 看状态。'; exit 1 ;;
esac
C
chmod 755 /usr/local/bin/aimpex
if command -v ufw > /dev/null && ufw status 2> /dev/null | grep -q '^Status: active'; then ufw allow "$HTTP/tcp" > /dev/null; ufw allow "$HTTPS/tcp" > /dev/null; ufw allow "$LOW:$UDP/udp" > /dev/null; fi
if command -v firewall-cmd > /dev/null && firewall-cmd --state > /dev/null 2>&1; then firewall-cmd -q --permanent --add-port="$HTTP/tcp" --add-port="$HTTPS/tcp" --add-port="$LOW-$UDP/udp"; firewall-cmd -q --reload; fi
modprobe tcp_bbr 2> /dev/null || true
if sysctl -n net.ipv4.tcp_available_congestion_control 2> /dev/null | grep -qw bbr; then
  mkdir -p /etc/modules-load.d /etc/sysctl.d; echo tcp_bbr > /etc/modules-load.d/aimpex.conf
  cat > /etc/sysctl.d/60-aimpex.conf << 'N'
# aimpex：香港到大陆这样的线路常丢包，系统原来的算法一丢包就慢到底，BBR 不会。后三行让 TCP 里排队的东西少一点、丢了补得快一点
net.core.default_qdisc = fq
net.ipv4.tcp_congestion_control = bbr
net.ipv4.tcp_notsent_lowat = 16384
net.ipv4.tcp_thin_linear_timeouts = 1
net.ipv4.tcp_slow_start_after_idle = 0
N
  sysctl -q -p /etc/sysctl.d/60-aimpex.conf 2> /dev/null || true; echo "丢包时的速度算法：$(sysctl -n net.ipv4.tcp_congestion_control 2> /dev/null || true)"
fi
rm -f "$DATA/status.json"; systemctl daemon-reload; systemctl enable aimpex > /dev/null 2>&1 || true; systemctl restart aimpex

say '5/5 办 https 证书，一般要半分钟…'
S=$DATA/status.json; get() { sed -n "s/.*\"$1\":\"\{0,1\}\([^\",}]*\).*/\1/p" "$S" 2> /dev/null || true; }; C=
for _ in $(seq 1 "${WAIT:-45}"); do sleep 2; C=$(get cert); [ "$C" = ok ] && break; [ -n "$C" ] && break; systemctl is-active --quiet aimpex || true; done
URL=$(get url); if [ "$C" != ok ]; then printf '\n\033[33m%s\033[0m\n' "${C:-证书还没办下来。}"; echo '放行以后不用再跑这个脚本，它几分钟里会自己再试。看进展：sudo aimpex'; exit 0; fi
say '好了！把这个链接发给朋友，打开就能一起打：'; printf '\n  %s\n\n' "$URL"
curl -fsS -o /dev/null --max-time 8 "$URL" 2> /dev/null || echo '注意：从这台服务器自己连这个链接没连上。你在电脑上也打不开的话，多半是云服务商网页上的防火墙没放行 TCP 443。'
echo "防火墙里 UDP $LOW-$UDP 也放行的话，对战更不容易卡。房间里名字后面老是写着“官方服务器（TCP）”，多半就是它没放行。"; echo '以后看状态：sudo aimpex'
}
main "$@"
