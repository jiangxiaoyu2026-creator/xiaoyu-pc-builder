// A short original dissolve sound. No file, network request or audio context at page load.
const DURATION_SECONDS = .30;
const SOUND_GAIN = .27;

type ActiveSound = { source: AudioBufferSourceNode; gain: GainNode };
let context: AudioContext | undefined;
let buffer: AudioBuffer | undefined;
let active: ActiveSound | undefined;
let playSerial = 0;

function createDissolveBuffer(audio: AudioContext): AudioBuffer {
    const length = Math.ceil(audio.sampleRate * DURATION_SECONDS);
    const result = audio.createBuffer(1, length, audio.sampleRate);
    const samples = result.getChannelData(0);
    let seed = 0x19b37a9;
    let smooth = 0;

    for (let i = 0; i < length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const noise = seed / 2147483648 - 1;
        smooth += .17 * (noise - smooth);
        const t = i / audio.sampleRate;
        const attack = Math.min(1, t / .008);
        const tail = Math.pow(Math.max(0, 1 - t / DURATION_SECONDS), 1.85);
        const grains = .78 + .22 * Math.sin(2 * Math.PI * (31 * t - 19 * t * t));
        samples[i] = (.52 * (noise - smooth) + .48 * smooth) * attack * tail * grains;
    }
    return result;
}

export function playClearParticleSound() {
    // Must be called from the user click; browsers may deny sound and the UI must still work.
    const request = ++playSerial;
    const clickedAt = performance.now();
    try {
        const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Audio) return;
        if (!context || context.state === 'closed') {
            context = new Audio();
            buffer = undefined;
            active = undefined;
        }
        const audio = context;
        if (!buffer) buffer = createDissolveBuffer(audio);

        const play = () => {
            // Avoid a late or superseded sound if autoplay permission takes too long.
            if (request !== playSerial || performance.now() - clickedAt > 120 || audio.state !== 'running' || !buffer) return;
            const now = audio.currentTime;
            if (active) {
                try {
                    active.gain.gain.setTargetAtTime(0, now, .004);
                    active.source.stop(now + .018);
                } catch { /* Already ended. */ }
            }
            const source = audio.createBufferSource();
            const gain = audio.createGain();
            source.buffer = buffer;
            gain.gain.value = SOUND_GAIN;
            source.connect(gain);
            gain.connect(audio.destination);
            active = { source, gain };
            source.onended = () => {
                source.disconnect();
                gain.disconnect();
                if (active?.source === source) active = undefined;
            };
            source.start(now + .012);
        };

        if (audio.state === 'running') play();
        else void audio.resume().then(play).catch(() => { /* Audio blocked by browser. */ });
    } catch {
        // Sound is optional; never interrupt clearing a product.
    }
}
