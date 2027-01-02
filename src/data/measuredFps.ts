import { wowReviews } from './wowReviews';
import { hardwareReviews } from './hardwareReviews';
import samples from './measuredFps.json';
import { gpuReviews } from './gpuReviews';
import { deltaReviews } from './deltaReviews';
import type { Resolution } from './gameFpsData';

export interface Reading {
    game: string;
    settings: string;
    fps: number;
    low?: number;
    generation?: 2 | 3 | 4;
    clip?: boolean;
    review?: string;
    // Secondary presets (e.g. DXR) require an explicit selection.
    variant?: boolean;
}
export interface Benchmark {
    cpu: string;
    gpu: string;
    resolution: Resolution;
    source: string;
    url?: string;
    notes: string;
    readings: Reading[];
}

// CPU游戏帧数实测表(1).xlsx. Keep the original sheet row for traceability.
// 1K = 1080p, 2K = 1440p. The owner confirmed that column E means Valorant.
// Omit flagged Intel E9/E11/E13, H7/H8 and ambiguous Intel frame-generation pairs.
// AMD J28 has an invalid second reading. Do not infer it or any missing Low.
type Pair = [number, number | null] | null;
type Sample = [cpu: string, gpu: string, resolution: Resolution, row: number,
    delta: number, naraka: number, pubg: number, cs: number | null, valorant: number | null,
    wukong: Pair, cyberpunk: Pair];

function fromSheet([cpu, gpu, resolution, row, delta, naraka, pubg, cs, valorant, wukong, cyberpunk]: Sample): Benchmark {
    const intel = cpu.endsWith('F') || cpu.startsWith('265');
    const readings: Reading[] = [
        { game: '三角洲行动', settings: '高画质 / DLSS 质量 / 匹配整局', fps: delta },
        { game: '永劫无间', settings: '高画质 / DLSS 质量 / 人机单排', fps: naraka },
        {
            game: '绝地求生', settings: intel ? '三极致 / 对枪 60 秒' : '三极致 / 对枪 30 秒', fps: pubg,
            review: cpu === '9700X' && (row === 16 || row === 18)
                ? '原表同为 4K，RTX 5080 比 RTX 5070 Ti 低约 20%。对枪场景可能不同，暂不用于显卡排名。'
                : undefined,
        },
    ];
    if (cs) readings.push({ game: '反恐精英 2', settings: intel ? '预设高' : '预设高 / 基准测试', fps: cs });
    if (valorant) readings.push({
        game: '无畏契约', settings: intel ? '全高 / 靶场蹲姿开镜' : '靶场蹲姿开镜 / 画质未注明', fps: valorant,
        review: cpu.startsWith('265') && (row === 19 || row === 21)
            ? '原表同为 1080P，RTX 5060 Ti 比 RTX 5060 低约 10%。CPU 完整型号未注明，暂不用于显卡排名。'
            : undefined,
    });
    function addGenerated(game: string, settings: string, pair: Pair) {
        if (!pair) return;
        readings.push({ game, settings, fps: pair[0], generation: 2 });
        if (pair[1]) readings.push({ game, settings, fps: pair[1], generation: 4 });
    }
    addGenerated('黑神话：悟空', '超高 / DLSS 质量 / 虎先锋', wukong);
    addGenerated('赛博朋克 2077', '超高 / DLSS 质量 / 基准测试', cyberpunk);
    return {
        cpu, gpu, resolution, readings,
        source: `装机实测表 · ${intel ? 'Intel' : 'AMD'} 平台第 ${row} 行`,
        notes: ['内存配置未注明', gpu === 'RTX 5060 Ti' && '显存容量未注明',
            cpu.startsWith('265') && '原表未写完整 CPU 型号'].filter(Boolean).join('，'),
    };
}

const reviews: Benchmark[] = [
    {
        cpu: '9800X3D', gpu: 'RTX 5090 D V2', resolution: '1080p',
        source: 'IT之家 · X870E AORUS PRO X3D', url: 'https://www.ithome.com/0/914/395.htm',
        notes: '主板标准模式，Windows 11 23H2',
        readings: [
            { game: '三角洲行动', settings: '高画质 / 全面战场', fps: 341, low: 217 },
            { game: '永劫无间', settings: '高画质 / 火罗国单排', fps: 367, low: 245 },
            { game: '反恐精英 2', settings: '低画质 / 工坊地图', fps: 939, low: 333 },
            { game: '刺客信条：影', settings: '高画质 / 低光追 / 基准测试', fps: 100, low: 85 },
            { game: '黑神话：悟空', settings: '影视级 / TSR 100% / 基准测试', fps: 100, low: 79 },
            { game: '赛博朋克 2077', settings: '超级画质 / 基准测试', fps: 239, low: 153 },
        ],
    },
    {
        cpu: '9800X3D', gpu: 'RTX 5080', resolution: '1080p',
        source: 'IT之家 · X870E AORUS ELITE X3D ICE', url: 'https://www.ithome.com/0/941/186.htm',
        notes: '主板标准模式',
        readings: [
            { game: '三角洲行动', settings: '高画质 / 全面战场', fps: 370, low: 178 },
            { game: '永劫无间', settings: '高画质 / 训练场', fps: 340, low: 198 },
            { game: '反恐精英 2', settings: '低画质 / 工坊地图', fps: 899, low: 293 },
            { game: '绝区零', settings: '高画质 / 光映广场', fps: 178, low: 102 },
            { game: '极限竞速：地平线 5', settings: '高画质 / MSAA 2× / 基准测试', fps: 340, low: 238 },
            { game: '生化危机：安魂曲', settings: '全高 / 固定路线', fps: 304, low: 174 },
        ],
    },
    ...(['1080p', '1440p', '4K'] as const).map((resolution, i): Benchmark => {
        const readings: Reading[] = [
            { game: '生化危机：安魂曲', settings: '高画质 / 关闭光追 / 旅馆外', fps: [161, 110, 44][i], low: [114, 102, 42][i] },
            { game: '生化危机：安魂曲', settings: '高画质 / 关闭光追 / 疗养院大厅', fps: [161, 105, 53][i], low: [139, 73, 47][i] },
        ];
        if (resolution !== '4K') readings.push(
            { game: '黑神话：悟空', settings: '高画质 / DLSS 质量 62% / 基准测试', fps: [104, 85][i], low: [70, 62][i] },
            { game: '极限竞速：地平线 5', settings: '极端画质', fps: [151, 126][i], low: [130, 111][i] },
        );
        if (resolution === '1440p') readings.unshift(
            { game: '三角洲行动', settings: '高画质 / 全面战场', fps: 134, low: 98 },
            { game: '永劫无间', settings: '原生全高 / 火罗国单排', fps: 120, low: 55 },
            { game: '反恐精英 2', settings: '高画质', fps: 297, low: 137 },
        );
        if (resolution !== '4K') {
            const naraka = resolution === '1440p';
            ([2, 3, 4] as const).forEach((generation, j) => readings.push({
                game: naraka ? '永劫无间' : '黑神话：悟空',
                settings: naraka ? '全高 / DLSS 质量 / 火罗国' : '高画质 / 基准测试',
                fps: (naraka ? [154, 183, 202] : [140, 181, 210])[j],
                low: (naraka ? [76, 62, 52] : [62, 61, 52])[j], generation,
            }));
        }
        return {
            cpu: '9600X', gpu: 'RTX 5060 Ti 8GB', resolution, readings,
            source: 'IT之家 · 技嘉 AERO OC 8GB', url: 'https://m.ithome.com/html/925047.htm',
            notes: '驱动 591.86，Windows 11 25H2',
        };
    }),
    {
        cpu: '9850X3D', gpu: 'RX 9070 XT', resolution: '1080p',
        source: 'IT之家 · RX 9070 XT', url: 'https://www.ithome.com/1/004/744.htm',
        notes: '自动 PBO，DDR5-6000 C26，默认 XMP/EXPO，未开启低延迟模式',
        readings: [{ game: '无畏契约', settings: '高画质', fps: 1168 }],
    },
    {
        cpu: '9850X3D', gpu: 'RTX 5090 D V2', resolution: '1080p',
        source: 'IT之家 · RTX 5090 D V2', url: 'https://m.ithome.com/mip/html/962588.htm',
        notes: 'iGame Advanced OC，开启 PBO，DDR5-6000 C30 32GB × 2，开启 XMP/EXPO 和低延迟模式',
        readings: [{ game: '无畏契约', settings: '高画质', fps: 1218 }],
    },
];

export const benchmarks = [...(samples as Sample[]).map(fromSheet), ...reviews, ...gpuReviews, ...deltaReviews, ...hardwareReviews, ...wowReviews];

export function directReading(r: Reading) {
    return !r.generation && !r.variant && !r.review;
}

// Settings and the test series must both agree before computing a performance lead.
export function testSeries(b: Benchmark) {
    return b.url || (b.source.startsWith('装机实测表') ? '装机实测表' : b.source);
}
