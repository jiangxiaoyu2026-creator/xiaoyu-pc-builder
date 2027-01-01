import type { Benchmark } from './measuredFps';
import type { Resolution } from './gameFpsData';

const cyber = '赛博朋克 2077';
const reviews: Benchmark[] = [];
const resolutions: Resolution[] = ['1080p','1440p','4K'];

// Each cell contains the two *averages* on the same test bench, Ultra and
// Ultra DXR. The first column of the original charts is minimum FPS, not 1% low.
const cyberTable: [string, [number, number], [number, number]?, [number, number]?][] = [
    ['RTX 5090', [240,154.1], [217.1,105.3], [111.9,56.1]],
    ['RTX 5080', [216.5,102.4], [149.7,67.2], [72.3,34]],
    ['RTX 5070 Ti', [200.5,94], [129.9,60.1], [59.7,30.2]],
    ['RTX 5070', [166.3,68.6], [106.2,43], [48.2,20.7]],
    ['RTX 5060 Ti 16GB', [123.6,54.5], [79,33.9]],
    ['RTX 5060 Ti 8GB', [123,43.1], [78.5,10.6]],
    ['RTX 5060', [110.8,43.1], [68.5,18.3]],
    ['RTX 5050', [83.5,35]],
    ['RX 9070 XT', [195.4,116.6], [133.4,77.7], [63.4,39.1]],
    ['RX 9070', [175.6,99], [117.4,64.5], [54.4,32]],
    ['RX 9070 GRE', [147.9,61.6], [96.8,38.3], [43.5,14.4]],
    ['RX 9060 XT 16GB', [114.6,46.6], [72.7,28.5]],
    ['RX 9060 XT 8GB', [100.7,42.2], [69.8,24.7]],
    ['RX 7900 XTX', [206.3,73.7], [142,46.4], [65.4,22.1]],
    ['RX 7700 XT', [124.1,42.7], [79.4,25.8]],
    ['RX 7600', [82.7,21]],
    ['Arc B580', [100.7,40.1], [66.3,25.4]],
    ['Arc B570', [88,34.6], [57.1,21.8]],
];
for (const [gpu,...points] of cyberTable) {
    points.forEach((cell,i) => {
        if (!cell) return;
        reviews.push({
            cpu:'9800X3D', gpu, resolution: resolutions[i],
            source:'Tweakers · GPU 横评', url:'https://tweakers.net/best-buy-guide/videokaarten/benchmarks',
            notes:'CPU 全核 5.4 GHz，DDR5-6000 32GB，超分及帧生成未单列',
            readings:[
                {game:cyber, settings:'Ultra / 关闭光追', fps:cell[0]},
                {game:cyber, settings:'Ultra / 超级光追 DXR', fps:cell[1], variant:true},
            ],
        });
    });
}

for (const [resolution, fps, ray] of [['1440p',132,95],['4K',61,53]] as const) {
    reviews.push({
        cpu:'270KPLUS', gpu:'RTX 5070 Ti', resolution,
        source:'ThePCEnthusiast · MSI Frieren OC',
        url:'https://thepcenthusiast.com/msi-geforce-rtx-5070-ti-16g-frieren-edition-oc-review/',
        notes:'DDR5-8000 48GB，非 3440×1440 超宽屏',
        readings:[
            {game:cyber, settings:'原生 Ultra / 关闭光追', fps},
            {game:cyber, settings:'光追 / DLSS 质量', fps:ray, variant:true},
        ],
    });
}

// Standard 16:9 rasterization charts only. No UWQHD, ray tracing or generated frames.
type Point = [number, number];
const horizon: [string, Point, Point?][] = [
    ['RTX 5090',[197.2,170.2],[163,143.5]], ['RTX 4090',[166.1,149],[131.8,121.4]],
    ['RTX 5080',[151.9,135.6],[114.1,103.7]], ['RTX 4080 SUPER',[138.6,127.2],[104.6,95.5]],
    ['RTX 5070 Ti',[138.5,127.4],[102.5,93.7]], ['RTX 5070',[118,105.8],[82.8,76.5]],
    ['RTX 4070',[98.6,89.6],[68.3,63.3]], ['RTX 5060 Ti 16GB',[88.1,78.8],[60.3,55.3]],
    ['RTX 5060',[52.9,43.2]], ['RTX 4060',[48.4,42.6]],
    ['RX 9070 XT',[161.9,145.4],[107.2,98.1]], ['RX 9070',[146.4,130.5],[96.3,88.6]],
    ['RX 9060 XT 16GB',[92.5,82.9],[57.9,53.4]], ['RX 7900 XTX',[150,127.3],[109.5,95.1]],
    ['RX 7800 XT',[99.3,82.5],[70.1,60.6]], ['RX 6700 XT',[65,58.7]],
    ['RX 7600',[20.4,15.7]], ['Arc B580',[71.9,62.4]],
];
for (const [gpu,...points] of horizon) {
    const upscaler = gpu.startsWith('RTX') ? 'DLSS 4 平衡' : gpu.startsWith('Arc') ? 'XeSS 质量'
        : gpu.startsWith('RX 9') ? 'FSR 4.1 平衡' : 'FSR 3.1 平衡';
    points.forEach((cell,i) => {
        if (!cell) return;
        reviews.push({
            cpu:'9800X3D', gpu, resolution:resolutions[i+1],
            source:'ComputerBase · 地平线 6',
            url:'https://www.computerbase.de/artikel/gaming/forza-horizon-6-benchmark-test-neu.97418/seite-4',
            notes:'默认 CPU，DDR5-6000 48GB，Thunderbird 漂移区附近碎石路 20 秒',
            readings:[{game:'极限竞速：地平线 6', settings:'极端 / 关闭光追 / '+upscaler+' 58%', fps:cell[0], low:cell[1]}],
        });
    });
}
export const gpuReviews = reviews;
