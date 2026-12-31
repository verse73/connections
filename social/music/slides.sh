# usage: bash slides.sh picture1.jpg picture2.jpg CHANT outname   -> outname-1.mp4 outname-2.mp4 (each picture as a video, the same chant on both)
D=$(cd "$(dirname "$0")" && pwd); A=$D/$3.m4a; L=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$A")
for k in 1 2; do [ $k = 1 ] && P=$1 || P=$2
ffmpeg -y -v error -framerate 30 -i "$P" -i "$A" -vf "format=yuv420p,loop=-1:1,trim=duration=$L" -c:v libx264 -preset medium -crf 14 -tune stillimage -g 60 -c:a copy -shortest -movflags +faststart "$4-$k.mp4" || exit 1; done
