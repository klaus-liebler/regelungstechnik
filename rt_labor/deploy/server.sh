#!/usr/bin/env bash
# Serverteil von deploy.ps1.  Aufruf: sudo bash server.sh pruefen | einspielen | zurueck
# Ändert nur /var/www/rtlab und /etc/nginx/liebler.d/rtlab.conf. Schlägt etwas fehl, kommt der vorige Stand zurück.
set -euo pipefail

HOST=liebler.iui.hs-osnabrueck.de
WEB=/var/www/rtlab
SITE=/etc/nginx/sites-available/liebler.conf
CONF=/etc/nginx/liebler.d/rtlab.conf
HIER="$(cd "$(dirname "$0")" && pwd)"

ok()     { printf '✓ %s\n' "$*"; }
fehler() { printf '✗ %s\n' "$*" >&2; exit 1; }

pruefen() {
    [[ $EUID -eq 0 ]] || fehler "Bitte mit sudo starten."
    systemctl is-active --quiet nginx || fehler "nginx läuft nicht."
    grep -qE '^\s*include /etc/nginx/liebler\.d/\*\.conf;' "$SITE" || fehler "$SITE bindet liebler.d nicht ein (nginx-Grundgerüst fehlt)."
    nginx -t 2>/dev/null || fehler "Die nginx-Konfiguration ist schon vor dem Ausrollen fehlerhaft: sudo nginx -t"
    local fremd
    fremd=$(grep -lE '^\s*location\s[^{]*/rtlab\b' "$SITE" /etc/nginx/liebler.d/*.conf | grep -vxF "$CONF" || true)
    [[ -z "$fremd" ]] || fehler "/rtlab ist schon vergeben in: $fremd"
    [[ ! -e /var/www/html/rtlab ]] || fehler "/var/www/html/rtlab existiert und würde verdeckt."
    ok "Server bereit: nginx läuft, Konfiguration gültig, /rtlab frei oder schon unseres"
}

# Liefert nginx genau die eingespielte Datei aus?
ausgeliefert() {
    local soll ist
    soll=$(sha256sum < "$WEB/index.html")
    for _ in {1..10}; do
        ist=$(curl -fsS --max-time 5 --resolve "$HOST:443:127.0.0.1" "https://$HOST/rtlab/" 2>/dev/null | sha256sum) || true
        [[ "$ist" == "$soll" ]] && return 0
        sleep 1
    done
    return 1
}

tauschen() { # vorige und aktuelle Version wechseln
    mv "$WEB" "$WEB.tausch"
    mv "$WEB.vorher" "$WEB"
    mv "$WEB.tausch" "$WEB.vorher"
}

einspielen() {
    pruefen >/dev/null
    [[ -s "$HIER/index.html" && -s "$HIER/rtlab.conf" ]] || fehler "index.html oder rtlab.conf fehlt neben diesem Skript."
    local alt; alt=$(mktemp)
    local hatte_conf=0 hatte_web=0
    [[ -f "$CONF" ]] && { cp "$CONF" "$alt"; hatte_conf=1; }

    rm -rf "$WEB.neu"
    install -D -m 0644 "$HIER/index.html" "$WEB.neu/index.html"
    chmod 0755 "$WEB.neu"
    if [[ -d "$WEB" ]]; then hatte_web=1; rm -rf "$WEB.vorher"; mv "$WEB" "$WEB.vorher"; fi
    mv "$WEB.neu" "$WEB"
    install -m 0644 "$HIER/rtlab.conf" "$CONF"

    if nginx -t 2>/dev/null && systemctl reload nginx && ausgeliefert; then
        rm -f "$alt"
        ok "nginx neu geladen, neue Version wird ausgeliefert"
        return
    fi
    nginx -t || true
    if (( hatte_conf )); then install -m 0644 "$alt" "$CONF"; else rm -f "$CONF"; fi
    if (( hatte_web )); then tauschen; else rm -rf "$WEB"; fi
    rm -f "$alt"
    nginx -t 2>/dev/null && systemctl reload nginx
    fehler "Ausrollen fehlgeschlagen, voriger Stand wiederhergestellt."
}

zurueck() {
    pruefen >/dev/null
    [[ -d "$WEB" && -d "$WEB.vorher" ]] || fehler "Keine vorige Version vorhanden."
    tauschen
    ausgeliefert || fehler "Die vorige Version wird nicht ausgeliefert."
    ok "vorige Version ist wieder da (erneut aufrufen wechselt zurück)"
}

case "${1:-}" in
    pruefen|einspielen|zurueck) "$1" ;;
    *) fehler "Aufruf: sudo bash server.sh pruefen | einspielen | zurueck" ;;
esac
