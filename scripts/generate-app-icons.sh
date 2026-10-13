#!/usr/bin/env bash
# Generates the app icon set and splash images from the logo. Needs ffmpeg; no other tools.
#   bash scripts/generate-app-icons.sh            write the assets into assets/images/
#   bash scripts/generate-app-icons.sh --preview  also write preview sheets to $PREVIEW_DIR
#
# Source: assets/images/logo-source.png, the website's public/mpf_new_footer_logo.png
# (441 x 345: the gold symbol above a white "My Property Fact" wordmark). Never edited here.
# The symbol is the part above the wordmark; it is enlarged about 2x for the icons, so replace
# the source with a larger or vector original when one is available and re-run this script.
set -e
cd "$(dirname "$0")/.."
SRC=assets/images/logo-source.png
OUT=assets/images
TMP="${TMPDIR:-/tmp}/mpf-icons"; mkdir -p "$TMP"
GREEN=0x0D5834      # Heritage green: the icon and light splash background
DARK=0x0B0F0E       # the dark theme's background: the dark splash
FF="ffmpeg -loglevel error -y"
ONE="-frames:v 1 -update 1"

# Symbol only: the rows above the wordmark, with its glow (measured: x 90-350, y 0-258)
$FF -i "$SRC" -vf "crop=280:264:80:0" $ONE "$TMP/symbol.png"

# place <input> <size> <output>: on a transparent 1024 canvas, centred, longest side = size
place() {
  $FF -i "$1" -vf "scale=$2:$2:force_original_aspect_ratio=decrease:flags=lanczos,pad=1024:1024:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=rgba" $ONE "$3"
}
# on_colour <transparent 1024 input> <colour> <output>: flatten on a solid colour, no alpha
on_colour() {
  $FF -f lavfi -i "color=c=$2:s=1024x1024" -i "$1" -filter_complex "[0][1]overlay=format=auto,format=rgb24" $ONE "$3"
}

# iOS / store icon: 1024, opaque, symbol at 58 % of the width
place "$TMP/symbol.png" 594 "$TMP/icon-fg.png"
on_colour "$TMP/icon-fg.png" $GREEN "$OUT/icon.png"

# Android adaptive icon. The foreground is 1024 with the symbol inside the central safe zone:
# launchers show only the middle 66 % (a 676 px circle at worst), so the symbol's longest side is
# 470 px and its corners stay inside that circle. The background is the colour in app.config.
place "$TMP/symbol.png" 470 "$OUT/android-icon-foreground.png"

# Android 13+ themed icon: one flat colour (the launcher tints it), same placement. The glow is
# dropped so it does not turn into a blob: only solid gold or green pixels are kept (the glow and
# the drop shadow are faint or colourless).
$FF -i "$OUT/android-icon-foreground.png" -vf "format=rgba,geq=r=255:g=255:b=255:a='if(gt(alpha(X,Y),150)*gt(max(r(X,Y)-b(X,Y)-55,g(X,Y)-r(X,Y)-25),0),alpha(X,Y),0)'" $ONE "$OUT/android-icon-monochrome.png"

# Splash: the symbol on a transparent square. Android 12+ shows the splash image inside a circle
# two-thirds of its box, so it has the same safe-zone padding as the adaptive icon.
place "$TMP/symbol.png" 560 "$OUT/splash-icon.png"

# Android notification icon: white on transparent, 96 px (the status bar tints it)
$FF -i "$OUT/android-icon-monochrome.png" -vf "crop=560:560:232:232,scale=96:96:flags=lanczos" $ONE "$OUT/notification-icon.png"

# Web favicon
$FF -i "$OUT/icon.png" -vf "scale=96:96:flags=lanczos" $ONE "$OUT/favicon.png"

echo "wrote icon.png, android-icon-{foreground,monochrome}.png, splash-icon.png, favicon.png"

[ "$1" = "--preview" ] || exit 0
P="${PREVIEW_DIR:-$TMP/preview}"; mkdir -p "$P"
S=360
# The adaptive icon as a launcher draws it: background + the middle 66 % of the foreground
$FF -f lavfi -i "color=c=$GREEN:s=1024x1024" -i "$OUT/android-icon-foreground.png" \
  -filter_complex "[0][1]overlay=format=auto,crop=676:676:174:174,scale=$S:$S:flags=lanczos,format=rgba" $ONE "$TMP/adaptive.png"
mask() { # mask <name> <alpha expression>
  $FF -i "$TMP/adaptive.png" -vf "format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='$2'" $ONE "$TMP/shape-$1.png"
}
C=$((S / 2))
mask circle "if(lte(hypot(X-$C,Y-$C),$C),255,0)"
mask squircle "if(lte(pow(abs(X-$C)/$C,4)+pow(abs(Y-$C)/$C,4),1),255,0)"
mask square "255"
# Themed icon sample: the monochrome layer tinted on a pastel wallpaper colour
$FF -f lavfi -i "color=c=0xD7E8CD:s=1024x1024" -i "$OUT/android-icon-monochrome.png" \
  -filter_complex "[1]format=rgba,colorchannelmixer=rr=0.15:gg=0.25:bb=0.12[m];[0][m]overlay=format=auto,crop=676:676:174:174,scale=$S:$S:flags=lanczos,format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(lte(hypot(X-$C,Y-$C),$C),255,0)'" $ONE "$TMP/shape-themed.png"
$FF -f lavfi -i "color=c=0x8A8F98:s=$((S * 4 + 200))x$((S + 80))" -i "$TMP/shape-circle.png" -i "$TMP/shape-squircle.png" -i "$TMP/shape-square.png" -i "$TMP/shape-themed.png" \
  -filter_complex "[0][1]overlay=40:40[a];[a][2]overlay=$((S + 80)):40[b];[b][3]overlay=$((S * 2 + 120)):40[c];[c][4]overlay=$((S * 3 + 160)):40" $ONE "$P/icon-shapes.png"

# Splash on a 360 x 780 dp phone (drawn at 1.5 px per dp): the image box is 288 dp, as on Android 12+
splash() { # splash <colour> <output>
  $FF -f lavfi -i "color=c=$1:s=540x1170" -i "$OUT/splash-icon.png" \
    -filter_complex "[1]scale=432:432:flags=lanczos[i];[0][i]overlay=(W-w)/2:(H-h)/2:format=auto" $ONE "$2"
}
splash $GREEN "$TMP/splash-light.png"
splash $DARK "$TMP/splash-dark.png"
$FF -i "$TMP/splash-light.png" -i "$TMP/splash-dark.png" -filter_complex "[0]pad=iw+30:ih:0:0:color=0x8A8F98[a];[a][1]hstack" $ONE "$P/splash.png"

# Why green: the same icon on white, for comparison
on_colour "$TMP/icon-fg.png" 0xFFFFFF "$TMP/icon-white.png"
$FF -i "$OUT/icon.png" -i "$TMP/icon-white.png" -filter_complex "[0]scale=$S:$S[a];[1]scale=$S:$S[b];[a]pad=iw+30:ih:0:0:color=0x8A8F98[a2];[a2][b]hstack" $ONE "$P/green-vs-white.png"
echo "previews in $P"
