console.log("script loaded!");
console.log("Hello,World!");


let activeSynth = null;          // currently playing synth
let currentMetadata = null;      // always holds metadata for current image

// LIST OF IMAGES
const images = [
    "images/1b.png",
    "images/2b.png",
    "images/3a.png",
    "images/4b.png",
    "images/5a.png",
    "images/6b.png",
    "images/7a.png",
    "images/8b.png"
];

let currentIndex = 0;

// -------------------------------------
// MAIN INIT CODE
// -------------------------------------
window.addEventListener("load", () => {
    const btn = document.getElementById("sound-btn");
    const nextBtn = document.getElementById("next-btn");
    const prevBtn = document.getElementById("prev-btn");
    const img = document.getElementById("test-image");

    console.log("Button element:", btn);
    console.log("Image element found?", img);

    // -------------------------------------
    // SOUND BUTTON
    // -------------------------------------
    btn.addEventListener("click", async () => {
        console.log("Button clicked!");
        await Tone.start();
        console.log("AudioContext started");

        if (!currentMetadata) {
            console.log("Metadata not ready yet.");
            return;
        }

        playImageSound(currentMetadata);
    });

    // -------------------------------------
    // NEXT IMAGE BUTTON
    // -------------------------------------
    nextBtn.addEventListener("click", () => {
        if (activeSynth) {
            activeSynth.triggerRelease();
            activeSynth.dispose();
            activeSynth = null;
        }

        currentIndex = (currentIndex + 1) % images.length;
        img.src = images[currentIndex];  // onload updates metadata
    });

    // -------------------------------------
    // PREV IMAGE BUTTON
    // -------------------------------------
    prevBtn.addEventListener("click", () => {
        if (activeSynth) {
            activeSynth.triggerRelease();
            activeSynth.dispose();
            activeSynth = null;
        }

        currentIndex = (currentIndex - 1 + images.length) % images.length;
        img.src = images[currentIndex];  // onload updates metadata
    });

    // -------------------------------------
    // IMAGE LOAD → UPDATE METADATA
    // -------------------------------------
    img.addEventListener("load", () => {
        console.log("IMAGE LOADED → REFRESHING METADATA");
        currentMetadata = getImageMetaData(img);
        console.log("NEW METADATA:", currentMetadata);
    });

    if (img.complete) {
        console.log("Initial image already loaded → generating metadata");
        currentMetadata = getImageMetaData(img);
    }
});



// -------------------------------------
// IMAGE METADATA
// -------------------------------------
function getImageMetaData(img) {
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;

    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);

    const { data } = ctx.getImageData(0, 0, img.width, img.height);

    let totalBrightness = 0;
    let totalContrast = 0;
    let brightnessVals = [];

    let totalSaturation = 0;
    let totalTemp = 0;

    let darkPixels = 0;

    const pixelCount = img.width * img.height;

    // FIRST PASS — brightness
    for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        brightnessVals.push(lum);
        totalBrightness += lum;
    }

    const avgBrightness = totalBrightness / pixelCount;

    // SECOND PASS — contrast, saturation, etc.
    for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        const lum = brightnessVals[i / 4];

        totalContrast += Math.abs(lum - avgBrightness);

        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const sat = max === 0 ? 0 : (max - min) / max;
        totalSaturation += sat;

        totalTemp += (r - b);

        if (lum < 50) darkPixels++;
    }

    return {
        brightness: avgBrightness,
        contrast: totalContrast / pixelCount,
        saturation: totalSaturation / pixelCount,
        temperature: totalTemp / pixelCount,
        darknessRatio: darkPixels / pixelCount
    };
}



// -------------------------------------
// EXTRA SHIMMER
// -------------------------------------
function addWhimsyGliss(baseFreq) {
    const bell = new Tone.Synth({
        oscillator: { type: "sine" },
        envelope: {
            attack: 0.05,
            decay: 1.8,
            sustain: 0,
            release: 2.8
        },
        volume: -16
    }).toDestination();

    bell.triggerAttackRelease(baseFreq * 2.2, 2.5);
}



// -------------------------------------
// PLAY SOUND
// -------------------------------------
function playImageSound(meta) {

    const noise = new Tone.NoiseSynth({
        noise: { type: "pink" },
        envelope: {
            attack: 0.4,
            decay: 10,
            sustain: 0
        },
        volume: -39
    }).toDestination();

    const tensionOsc = new Tone.Synth({
        oscillator: { type: "triangle" },
        envelope: {
            attack: 0.4,
            decay: 1.2,
            sustain: 0.3,
            release: 2
        },
        volume: -18
    }).toDestination();
    
    noise.triggerAttackRelease(3.5);

    if (activeSynth) {
        activeSynth.triggerRelease();
        activeSynth.dispose();
        activeSynth = null;
    }

    const synth = new Tone.Synth({
        oscillator: { type: "sine" },
        envelope: {
            attack: 0.6,
            decay: 1.2,
            sustain: 0.4,
            release: 2.5
        }
    });

    const filter = new Tone.Filter({
        type: "lowpass",
        frequency: mapRange(meta.brightness, 0, 255, 1200, 10000),
        Q: 1
    });

    const sweepLFO = new Tone.LFO({
        frequency: 0.07,
        min: filter.frequency.value * 0.4,
        max: filter.frequency.value * 1.3
    }).start();
    
    sweepLFO.connect(filter.frequency);

    const chorus = new Tone.Chorus({
        frequency: 0.8,
        depth: 0.6,
        wet: 0.35
    }).start();

    const reverb = new Tone.Reverb({
        decay: mapRange(meta.saturation, 0, 1, 1.2, 4),
        wet: 0.4
    });

    const vibrato = new Tone.Vibrato({
        frequency: 5,
        depth: mapRange(meta.contrast, 0, 60, 0.05, 0.3)
    });

    synth.chain(filter, vibrato, chorus, reverb, Tone.Destination);

    const freq = mapRange(meta.brightness, 0, 255, 80, 450);

    synth.detune.value = mapRange(meta.temperature, -255, 255, -40, 40);

    synth.volume.value = mapRange(meta.darknessRatio, 0, 1, -6, -16);

    if (meta.darknessRatio > 0.4) {
        const rumble = new Tone.Synth({
            oscillator: { type: "sine" },
            envelope: {
                attack: 1,
                decay: 3,
                sustain: 0.2,
                release: 3
            },
            volume: -10
        }).toDestination();
    
        rumble.triggerAttackRelease(freq * 0.25, 5);
    }

    activeSynth = synth;
    synth.triggerAttackRelease(freq, 6);

    addWhimsyGliss(freq);
}



// -------------------------------------
function mapRange(value, inMin, inMax, outMin, outMax) {
    return ((value - inMin) * (outMax - outMin)) / (inMax - inMin) + outMin;
}



