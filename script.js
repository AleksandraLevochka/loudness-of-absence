console.log("script loaded!");
console.log("Hello,World!");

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

// MAIN INIT
window.addEventListener("load", () => {
    const btn = document.getElementById("sound-btn");
    const nextBtn = document.getElementById("next-btn");
    const img = document.getElementById("test-image");

    console.log("Button element:", btn);
    console.log("Image element found?", img);

    // SOUND BUTTON
    btn.addEventListener("click", async () => {
        console.log("Button clicked!");

        await Tone.start();
        console.log("AudioContext started");

        const metadata = getImageMetaData(img);
        console.log("Metadata:", metadata);

        playImageSound(metadata);
    });

    // NEXT IMAGE BUTTON
    nextBtn.addEventListener("click", () => {
        currentIndex = (currentIndex + 1) % images.length;
        img.src = images[currentIndex];
        console.log("Switched to image:", images[currentIndex]);
    });

    // IMAGE LOAD LOG
    img.addEventListener("load", () => {
        console.log("IMAGE LOADED EVENT FIRED!");
    });
});

// -----------------------------------
// IMAGE METADATA
// -----------------------------------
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

// -----------------------------------
// PLAY SOUND FOR 10 SECONDS
// -----------------------------------
function playImageSound(meta) {

    const synth = new Tone.Synth({
        oscillator: { type: "sine" },
        envelope: { attack: 0.2, release: 2 }
    }).toDestination();

    const freq = mapRange(meta.brightness, 0, 255, 120, 900);

    const vibrato = new Tone.Vibrato({
        frequency: 6,
        depth: mapRange(meta.contrast, 0, 60, 0, 0.8)
    }).toDestination();
    synth.connect(vibrato);

    const filter = new Tone.Filter({
        type: "lowpass",
        frequency: mapRange(meta.saturation, 0, 1, 300, 8000)
    }).toDestination();
    vibrato.connect(filter);

    synth.detune.value = mapRange(meta.temperature, -255, 255, -600, 600);

    const volume = mapRange(meta.darknessRatio, 0, 1, 0, -20);
    synth.volume.value = volume;

    console.log("Playing sound with:", {
        freq, vibratoDepth: vibrato.depth.value,
        filterFreq: filter.frequency.value,
        detune: synth.detune.value, volume
    });

    // Play for 10 seconds
    synth.triggerAttackRelease(freq, 3);
}

// -----------------------------------
function mapRange(value, inMin, inMax, outMin, outMax) {
    return ((value - inMin) * (outMax - outMin)) / (inMax - inMin) + outMin;
}


