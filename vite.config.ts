import { defineConfig } from "vite";

export default defineConfig({
  build:{rolldownOptions:{output:{
    manualChunks(id){
      if(id.includes("/node_modules/three/"))return "three";
      if(id.includes("/node_modules/peerjs/"))return "peerjs";
      if(id.includes("/src/rooms/auditorium/speaker-gallery"))return "speaker-gallery";
      if(id.includes("/src/rooms/mansion/legacy-room/"))return;
      if(id.endsWith("/runtime.ts"))return "rooms";
      if(id.endsWith("/tvos.ts"))return "tv-os";
      if(id.endsWith("/phoneos.ts"))return "phone-os";
      if(id.endsWith("/windows.ts"))return "windows-os";
    }
  }}}
});
