#!/usr/bin/env bash
# Aimpex 的中转服务器。在一台有公网地址的 Linux 服务器上用管理员权限跑一次，最后给出一段“中转码”，填进游戏里就能用。
# 做了什么：装开源的 coturn，只开一个随机密码的账号，只转 UDP，不许访问服务器自己的内网。再跑一次会换新密码，旧的中转码就不能用了。
# 不要了：systemctl disable --now coturn
set -euo pipefail
PORT=${PORT:-3478}; LOW=${LOW:-49160}; HIGH=${HIGH:-49200}; CONF=${CONF:-}; NAME=aimpex
say() { printf '\n\033[1m%s\033[0m\n' "$*"; }; die() { printf '\n\033[31m%s\033[0m\n' "$*" >&2; exit 1; }
[ "$(id -u)" = 0 ] || die '要用管理员权限：在命令前面加上 sudo 再跑一次。'

say '1/3 安装 coturn…'
if command -v turnserver > /dev/null; then echo '已经装过了。'
elif command -v apt-get > /dev/null; then export DEBIAN_FRONTEND=noninteractive; apt-get update -qq; apt-get install -y -qq coturn curl > /dev/null
elif command -v dnf > /dev/null; then dnf install -y -q epel-release || true; dnf install -y -q coturn curl
elif command -v yum > /dev/null; then yum install -y -q epel-release || true; yum install -y -q coturn curl
else die '这个系统没有 apt、dnf、yum。换成 Ubuntu 或者 Debian 再试。'; fi
command -v turnserver > /dev/null || die 'coturn 没装上。看看上面的提示，或者换成 Ubuntu 再试。'

# 配置放哪：红帽那一类系统在 /etc/coturn 里面，别的直接在 /etc 下
[ -n "$CONF" ] || { CONF=/etc/turnserver.conf; if [ -f /etc/coturn/turnserver.conf ]; then CONF=/etc/coturn/turnserver.conf; fi; }

say '2/3 写配置…'
okip() { [[ ${1:-} =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]]; }
OUT=${IP:-}; for u in https://api.ipify.org https://ipv4.icanhazip.com https://ifconfig.me/ip; do okip "$OUT" && break; OUT=$(curl -4fsS --max-time 8 "$u" 2> /dev/null | tr -d '[:space:]' || true); done
okip "$OUT" || die '查不到这台服务器的公网地址。在命令前面写上它再跑一次，比如：IP=1.2.3.4 bash setup.sh'
IN=$(ip -4 route get 1.1.1.1 2> /dev/null | sed -n 's/.* src \([0-9.]*\).*/\1/p' | head -n1 || true); okip "$IN" || IN=$OUT
PASS=$(head -c 512 /dev/urandom | LC_ALL=C tr -dc 'a-zA-Z0-9' | head -c 24); [ ${#PASS} = 24 ] || die '随机密码没生成出来，再跑一次。'
if [ -f "$CONF" ] && ! grep -q '^# aimpex' "$CONF"; then cp "$CONF" "$CONF.bak.$(date +%s)"; fi
umask 077
{
  echo '# aimpex：由 relay/setup.sh 写的，再跑一次会重写'
  echo "listening-port=$PORT"; echo "min-port=$LOW"; echo "max-port=$HIGH"
  if [ "$IN" = "$OUT" ]; then echo "external-ip=$OUT"; else echo "external-ip=$OUT/$IN"; fi
  echo fingerprint; echo lt-cred-mech; echo "realm=$NAME"; echo "user=$NAME:$PASS"
  echo no-tls; echo no-dtls; echo no-cli; echo no-multicast-peers; echo no-tcp-relay; echo 'user-quota=24'; echo 'total-quota=40'; echo 'stale-nonce=600'; echo 'simple-log'; echo 'log-file=stdout'
  for r in 0.0.0.0-0.255.255.255 10.0.0.0-10.255.255.255 100.64.0.0-100.127.255.255 127.0.0.0-127.255.255.255 169.254.0.0-169.254.255.255 172.16.0.0-172.31.255.255 192.0.0.0-192.0.0.255 192.168.0.0-192.168.255.255 198.18.0.0-198.19.255.255 240.0.0.0-255.255.255.255; do echo "denied-peer-ip=$r"; done
} > "$CONF"
for u in turnserver coturn; do if id "$u" > /dev/null 2>&1; then chown "$u" "$CONF"; fi; done
[ -f /etc/default/coturn ] && sed -i 's/^#\?TURNSERVER_ENABLED=.*/TURNSERVER_ENABLED=1/' /etc/default/coturn
# 服务器自己的防火墙开着的话，顺手放行。云服务商网页上的那一层要自己去开
if command -v ufw > /dev/null && ufw status 2> /dev/null | grep -q '^Status: active'; then ufw allow "$PORT/udp" > /dev/null; ufw allow "$LOW:$HIGH/udp" > /dev/null; fi
if command -v firewall-cmd > /dev/null && firewall-cmd --state > /dev/null 2>&1; then firewall-cmd -q --permanent --add-port="$PORT/udp" --add-port="$LOW-$HIGH/udp"; firewall-cmd -q --reload; fi

say '3/3 启动…'
if [ -d /run/systemd/system ]; then systemctl enable coturn > /dev/null 2>&1 || true; systemctl restart coturn; sleep 1; systemctl is-active --quiet coturn || die '没启动起来。运行 journalctl -u coturn -n 30 看看原因。'
else pkill -x turnserver 2> /dev/null || true; sleep 1; turnserver -c "$CONF" -o > /dev/null 2>&1; sleep 1; pgrep -x turnserver > /dev/null || die '没启动起来。'; fi

CODE=AX$(printf '["%s",%s,"%s","%s"]' "$OUT" "$PORT" "$NAME" "$PASS" | base64 | tr -d '\n=' | tr '+/' '-_')
say '好了。把下面这一整段复制到游戏里：对战 → 中转线路'
printf '\n%s\n\n' "$CODE"
echo "试一下连不上的话，去云服务商的网页上，在这台服务器的防火墙（安全组）里放行 UDP $PORT 和 UDP $LOW-$HIGH。"
echo '这段中转码里有密码，只给一起玩的人。'
