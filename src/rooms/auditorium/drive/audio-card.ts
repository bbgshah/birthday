import type { VDesc } from "../studio/types";

function clock(seconds: number) {
  const whole = Math.max(0,Math.floor(seconds));
  return Math.floor(whole/60) + ":" + String(whole%60).padStart(2,"0");
}

export function createDriveAudioCard(media: HTMLMediaElement, title: string): VDesc {
  const canvas = document.createElement("canvas");
  canvas.width = 1152;
  canvas.height = 512;
  const cx = canvas.getContext("2d")!;
  const background = cx.createLinearGradient(0,0,1152,512);
  background.addColorStop(0,"#101924");
  background.addColorStop(1,"#080c14");
  let last = "";
  const render = () => {
    const position = Number.isFinite(media.currentTime) ? media.currentTime : 0;
    const duration = Number.isFinite(media.duration) ? media.duration : 0;
    const key = [Math.round(position*4),duration,media.paused].join("/");
    if (key === last) return;
    last = key;
    cx.fillStyle = background;
    cx.fillRect(0,0,1152,512);
    cx.textAlign = "center";
    cx.fillStyle = "#82dcca";
    cx.font = "600 22px system-ui";
    cx.fillText(media.paused ? "PAUSED" : "NOW PLAYING",576,149);
    cx.fillStyle = "#fff1d7";
    cx.font = "700 56px system-ui";
    cx.fillText(title,576,236,996);
    cx.fillStyle = "#283e4b";
    cx.fillRect(180,322,792,8);
    cx.fillStyle = "#82dcca";
    if (duration) cx.fillRect(180,322,792*Math.min(1,position/duration),8);
    cx.fillStyle = "#bfd5e0";
    cx.font = "24px monospace";
    cx.fillText(clock(position) + " / " + clock(duration),576,376);
  };
  return {el:canvas,w:canvas.width,h:canvas.height,render,name:title,res:"Server audio",fit:0,br:1,ct:1,sat:1,osd:[]};
}
