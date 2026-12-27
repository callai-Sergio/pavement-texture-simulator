#!/bin/bash
# build_apk.sh – Monta o APK de um app sem Gradle: a página (build/…/index.html) vai nos assets de um app WebView.
# Cada app tem identificador, nome, versão e ícone próprios (android/apps/<app>/) e se instala ao lado dos outros.
#
#   ANDROID_HOME=<SDK com build-tools;35.0.0 e platforms;android-34> \
#   ANDROID_KEYSTORE=<keystore .jks, FORA do repositório> ANDROID_KEYSTORE_PASS_FILE=<arquivo com a senha> \
#   android/build_apk.sh [completo|pendulo|agua] [build/texturelab-<app>.apk]
#
# A chave de assinatura é privada: quem a perder não consegue mais atualizar o app instalado.
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
APP="${1:-completo}"
OPCOES=()
if [ "$APP" = completo ]; then
  PAGINA="$RAIZ/build/index.html"; NOME=simulador
else
  PAGINA="$RAIZ/build/$APP/index.html"; NOME="$APP"; PROPRIO="$RAIZ/android/apps/$APP"
  [ -f "$PROPRIO/app.conf" ] || { echo "App desconhecido: $APP (completo, pendulo ou agua)" >&2; exit 1; }
  . "$PROPRIO/app.conf"                                      # ID, CODIGO e VERSAO
  OPCOES=(--rename-manifest-package "$ID" --replace-version --version-code "$CODIGO" --version-name "$VERSAO")
fi
SAIDA="${2:-$RAIZ/build/texturelab-$NOME.apk}"
: "${ANDROID_HOME:?defina ANDROID_HOME}" "${ANDROID_KEYSTORE:?defina ANDROID_KEYSTORE}" "${ANDROID_KEYSTORE_PASS_FILE:?defina ANDROID_KEYSTORE_PASS_FILE}"
case "$(realpath "$ANDROID_KEYSTORE")" in "$RAIZ"/*) echo "A chave de assinatura não pode ficar dentro do repositório." >&2; exit 1;; esac
BT="$ANDROID_HOME/build-tools/35.0.0"; JAR="$ANDROID_HOME/platforms/android-34/android.jar"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
mkdir -p "$T/assets" "$T/gen" "$T/classes" "$T/dex"
cp "$PAGINA" "$T/assets/index.html"

"$BT/aapt2" compile --dir "$RAIZ/android/res" -o "$T/res.zip"
if [ "$APP" != completo ]; then                              # ícone e nome do app por cima dos comuns
  "$BT/aapt2" compile --dir "$PROPRIO/res" -o "$T/proprio.zip"; OPCOES+=(-R "$T/proprio.zip")
fi
"$BT/aapt2" link "${OPCOES[@]}" -I "$JAR" --manifest "$RAIZ/android/AndroidManifest.xml" -A "$T/assets" --java "$T/gen" -o "$T/base.apk" "$T/res.zip"
javac -Xlint:-options -source 11 -target 11 -classpath "$JAR" -d "$T/classes" \
  $(find "$RAIZ/android/src" "$T/gen" -name '*.java')
"$BT/d8" --release --min-api 24 --lib "$JAR" --output "$T/dex" $(find "$T/classes" -name '*.class')
(cd "$T/dex" && zip -q "$T/base.apk" classes.dex)
"$BT/zipalign" -f 4 "$T/base.apk" "$T/alinhado.apk"
mkdir -p "$(dirname "$SAIDA")"
"$BT/apksigner" sign --ks "$ANDROID_KEYSTORE" --ks-pass "file:$ANDROID_KEYSTORE_PASS_FILE" --out "$SAIDA" "$T/alinhado.apk"
rm -f "$SAIDA.idsig"
"$BT/apksigner" verify --min-sdk-version 24 "$SAIDA"
"$BT/aapt2" dump badging "$SAIDA" | grep -E "^package|^sdkVersion|^targetSdkVersion|^application-label:"
ls -la "$SAIDA"
