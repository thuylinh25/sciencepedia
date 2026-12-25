#!/bin/sh
# Ghép các khung thành tờ để soát: sheet.sh ra.jpg <mỗi hàng mấy khung> khung1.jpg …
o=$1; c=$2; shift 2
d=$(mktemp -d); i=0
for f in "$@"; do i=$((i+1)); ln -s "$(realpath "$f")" "$d/$(printf %04d $i).jpg"; done
ffmpeg -loglevel error -y -i "$d/%04d.jpg" -vf "tile=${c}x$(( (i + c - 1) / c ))" -frames:v 1 -update 1 -q:v 3 "$o"
rm -r "$d"
