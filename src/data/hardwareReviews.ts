import type { Benchmark } from './measuredFps';

// The overlay is cumulative up to this timestamp. Its instantaneous FPS is not the average.
const naraka = (resolution: '1080p' | '1440p', start: string, seconds: number, fps: number, low: number): Benchmark => ({
    cpu: '14400F', gpu: 'RTX 5060 Ti 16GB', resolution,
    source: 'Panda Benchmarks · ' + (resolution === '1080p' ? '01:32' : '05:20'),
    url: 'https://www.youtube.com/watch?v=Qh5rLvO2Ho8&t=' + seconds + 's',
    notes: 'Palit INFINITY 3，DDR4-3200 16GB × 2。' + start + ' 起，取画面 AVG 与 1% Low。两段场景不同，超分和帧生成未注明。',
    readings: [{ game: '永劫无间', settings: '最高画质 / 实战片段', clip: true, fps, low }],
});

export const hardwareReviews: Benchmark[] = [
    {
        cpu: '14400F', gpu: 'RTX 5060', resolution: '1080p',
        source: 'Gameplay by Tânăru’ Emy · 2026-08-12', url: 'https://www.youtube.com/watch?v=LKURTssZQ3c',
        notes: '耕升 Ghost 8GB，DDR5-6000 CL30 16GB，驱动 591.74。作者统计，地图和模式未注明。',
        readings: [{ game: '无畏契约', settings: '高画质 / 场景未注明', fps: 376.5, low: 204.9 }],
    },
    {
        cpu: '14400F', gpu: 'RTX 5060', resolution: '1080p',
        source: 'Gameplay by Tânăru’ Emy · 2025-10-05', url: 'https://www.youtube.com/watch?v=_hx87hDvXLY',
        notes: '微星 SHADOW 2X OC 8GB，DDR5-6000 CL36 16GB × 2，驱动 576.80。作者统计，地图和模式未注明。',
        readings: [{ game: '无畏契约', settings: '高画质 / 场景未注明', fps: 390.7, low: 208.3, variant: true }],
    },
    {
        cpu: '14400F', gpu: 'RTX 5060', resolution: '1440p',
        source: 'Panda Benchmarks · 06:05', url: 'https://www.youtube.com/watch?v=S-PJ6TkCR3c&t=365s',
        notes: 'Palit Dual 8GB，DDR4-3200 16GB × 2。04:18 起，取画面 AVG 与 1% Low，不同对局不可直接比较。',
        readings: [{ game: '无畏契约', settings: 'UE5 / 高画质 / 对局片段', clip: true, fps: 326, low: 167 }],
    },
    {
        cpu: '14400F', gpu: 'RTX 5060 Ti 16GB', resolution: '1440p',
        source: 'Panda Benchmarks · 03:43', url: 'https://www.youtube.com/watch?v=7jRqCTnYlos&t=223s',
        notes: 'Palit INFINITY 3 16GB，DDR4-3200 16GB × 2。01:41 起，取画面 AVG 与 1% Low，不同对局不可直接比较。',
        readings: [{ game: '无畏契约', settings: 'UE5 / 高画质 / 对局片段', clip: true, fps: 325, low: 176 }],
    },
    naraka('1080p', '00:00', 92, 133, 79),
    naraka('1440p', '03:27', 320, 83, 64),
    {
        cpu: '9800X3D', gpu: 'RTX 5060 Ti 16GB', resolution: '1080p',
        source: '什么值得买 · 映众超级冰龙 16GB · 9800X3D 汇总图', url: 'https://post.smzdm.com/p/aomplwqr/',
        notes: '游戏场景、模式和帧生成未注明，无法据此推断整场最低帧数。',
        readings: [
            { game: '三角洲行动', settings: '极致 / DLSS 平衡 / 场景未注明', fps: 195, low: 147 },
            { game: '无畏契约', settings: '最高画质 / 场景未注明', fps: 779, low: 435 },
            { game: '绝地求生', settings: '三极致 / 场景未注明', fps: 291, low: 177 },
        ],
    },
    {
        cpu: '14600KF', gpu: 'RTX 5060 Ti 8GB', resolution: '1440p',
        source: '游戏加加 · 索泰月白 OC 8GB 实测', url: 'https://post.smzdm.com/p/a345kln5/',
        notes: '2025-06-07，DDR5-6800 16GB × 2，驱动 576.52。正文注明默认画质，均帧取游戏加加实测报告均值线。',
        readings: [{ game: '绝地求生', settings: '默认画质 / 5 分钟 / 超分和帧生成未注明', fps: 200.07, low: 107 }],
    },
];

// Reported gameplay ranges must never participate in average-FPS arithmetic.
const d4 = {
    cpu: '14400F', gpu: 'RTX 5060',
    sourceLabel: 'iHAVECPU · 2025-06-02', url: 'https://www.youtube.com/watch?v=2dF5ivgncZQ',
    notes: 'Palit Dual 8GB，DDR4-3200 16GB × 2。作者未报告均帧和 1% 低帧。',
};
export const gameplayRanges = [
    { ...d4, game: '永劫无间', height: 1080, range: '115–130', settings: '高画质 / 关闭超分 / 帧生成未注明' },
    { ...d4, game: '绝地求生', height: 1080, range: '150–220', settings: '全极致' },
    { ...d4, game: '绝地求生', height: 1440, range: '120–155', settings: '全极致' },
    ...['RTX 5060 Ti 8GB', 'RTX 5060 Ti 16GB'].flatMap((gpu, i) =>
        [1080, 1440].map((height, j) => ({
            cpu: '14400F', gpu, height, game: '绝地求生', settings: '全最低',
            range: [['200–230', '150–220'], ['210–230', '180–225']][i][j],
            sourceLabel: 'iHAVECPU · 13:37 起', url: 'https://www.youtube.com/watch?v=MvvpiMbpt7E&t=817s',
            notes: 'DDR5-5600 16GB × 2。' + (height === 1440 ? '另测全极致为 140–160 FPS。' : '') + '作者未报告均帧和 1% 低帧。',
        }))),
];
