# go.sh 幅 高さ AA mode az0 az1 el0 el1 eye deck out
W=$1; H=$2; A=$3; shift 3; O=${8}; set -- "$@"
[ -f terr.bin ] || ./pano 8 8 1 0 0 1 0 1 2000 1000 terr.bin 0 1 > /dev/null
for i in 0 1; do ./pano $W $H $A $1 $2 $3 $4 $5 $6 $7 terr.bin $i 2 > p$i.rgb & done; wait
python3 -c "
from PIL import Image
Image.frombytes('RGB',($W,$H),open('p0.rgb','rb').read()+open('p1.rgb','rb').read()).save('$O')"
