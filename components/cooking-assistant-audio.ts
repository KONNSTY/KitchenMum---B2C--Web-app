const SAMPLE_RATE = 16_000;
export const RECORDING_MS = 19_000;

export async function encodeRecording(recording: Blob): Promise<string> {
  const decoder = new AudioContext();
  try {
    const decoded = await decoder.decodeAudioData(await recording.arrayBuffer());
    const frames = Math.min(SAMPLE_RATE * 20, Math.ceil(SAMPLE_RATE * decoded.duration));
    if (frames < SAMPLE_RATE / 10) throw new Error("Recording is too short");
    const converter = new OfflineAudioContext(1, frames, SAMPLE_RATE);
    const source = converter.createBufferSource();
    source.buffer = decoded;
    source.connect(converter.destination);
    source.start();
    const samples = (await converter.startRendering()).getChannelData(0);
    const bytes = new Uint8Array(44 + 2 * frames);
    const view = new DataView(bytes.buffer);
    bytes.set(new TextEncoder().encode("RIFF"), 0);
    view.setUint32(4, bytes.length - 8, true);
    bytes.set(new TextEncoder().encode("WAVEfmt "), 8);
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, SAMPLE_RATE, true);
    view.setUint32(28, SAMPLE_RATE * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    bytes.set(new TextEncoder().encode("data"), 36);
    view.setUint32(40, frames * 2, true);
    for (let i = 0; i < frames; i++) {
      const sample = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(44 + i * 2, sample * (sample < 0 ? 32768 : 32767), true);
    }
    let binary = "";
    for (let i = 0; i < bytes.length; i += 8192) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    }
    return btoa(binary);
  } finally {
    await decoder.close();
  }
}
