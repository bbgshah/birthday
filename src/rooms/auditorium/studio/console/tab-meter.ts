import type { Dev, Engine } from "../engine";

export function createTabMeter(e: Engine, server: Dev, share: HTMLButtonElement,
  shareStatus: HTMLElement, getSession: () => object | undefined) {
  let tab: MediaStream | undefined;
  let tabAudio: MediaStreamAudioSourceNode | undefined;
  let choosingTab = false;
  let shareMessage = "";

  function updateShareButton() {
    share.hidden = !getSession() || !navigator.mediaDevices?.getDisplayMedia;
    share.disabled = choosingTab;
    share.textContent = tab ? "Stop tab meter" : "Meter tab audio";
    shareStatus.textContent = shareMessage;
  }

  function stopTabMeter() {
    tabAudio?.disconnect();
    tab?.getTracks().forEach(track => track.stop());
    if (tab) e.sp.setMonitoringOnly(false);
    tab = tabAudio = undefined;
    shareMessage = "";
    updateShareButton();
  }

  share.onclick = async () => {
    if (tab) return stopTabMeter();
    const trackSession = getSession();
    if (!trackSession || choosingTab) return;
    choosingTab = true;
    shareMessage = "Choose the Birthday tab and enable Share tab audio.";
    updateShareButton();
    try {
      const options = {
        video: { displaySurface: "browser" },
        audio: { channelCount: { ideal: 2 }, suppressLocalAudioPlayback: false },
        preferCurrentTab: true,
        systemAudio: "exclude",
      };
      const shared = await navigator.mediaDevices.getDisplayMedia(options);
      const video = shared.getVideoTracks()[0];
      const audio = shared.getAudioTracks()[0];
      if (getSession() !== trackSession || !audio || video?.getSettings().displaySurface !== "browser") {
        shared.getTracks().forEach(track => track.stop());
        if (getSession() === trackSession) shareMessage = "Select a browser tab with Share tab audio enabled.";
        return;
      }
      tab = shared;
      audio.addEventListener("ended", stopTabMeter, { once: true });
      video.addEventListener("ended", stopTabMeter, { once: true });
      // Meter the tab mix through the rack. The tab already plays audio locally.
      e.sp.setMonitoringOnly(true);
      tabAudio = e.ctx!.createMediaStreamSource(shared);
      tabAudio.connect(server.n.mix);
      shareMessage = "Tab audio is feeding the studio meters.";
    } catch {
      stopTabMeter();
      if (getSession() === trackSession) shareMessage = "Tab audio sharing did not start.";
    } finally {
      choosingTab = false;
      updateShareButton();
    }
  };

  return {
    stop: stopTabMeter,
    update: updateShareButton,
    get active() { return !!tab; },
    get message() { return shareMessage; },
  };
}
