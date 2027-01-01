#!/bin/bash
# regenerates the stage-select art from the live game world
T=$(mktemp -d); node tools/shot.cjs $T/t.png "b=0&R=.01&d=95&p=0.5&yaw=0.5&x=6&z=8" "b=1&R=.01&d=95&p=0.5&yaw=0.5&x=6&z=8" "b=2&R=.01&d=75&p=0.5&yaw=0.5&x=6&z=8" "b=3&R=.01&d=100&p=0.4&yaw=0.5&x=6&z=8" "b=4&R=.01&d=95&p=0.5&yaw=0.5&x=6&z=8" >/dev/null
for i in 0 1 2 3 4; do ffmpeg -v error -y -i $T/t_$i.png -vf "crop=600:700:340:0,scale=360:-1" -q:v 4 src/assets/st$i.jpg; done
