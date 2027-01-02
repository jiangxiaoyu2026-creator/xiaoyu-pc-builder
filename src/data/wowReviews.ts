import type { Benchmark } from './measuredFps';

const retail = '魔兽世界';
const forever = '魔兽世界：无限';
const unknown = '光追、超分和帧生成设置未注明。';
const resolutions = ['1080p', '1440p', '4K'] as const;

// Chart columns run from 1080p to 4K. Every pair is average FPS and 1% low.
type Point = [fps: number, low: number];
type Series = [Point, Point, Point];
const shadowglen: [string, ...Series][] = [
    ['RX 7900 XTX',     [232, 195], [182, 158], [129, 110]],
    ['RX 9070 XT',      [199, 161], [145, 120], [107, 87]],
    ['RX 9070',         [172, 131], [127, 105], [93, 76]],
    ['RX 9070 GRE',     [157, 135], [114, 99],  [79, 67]],
    ['RX 9060 XT 16GB', [101, 86],  [63, 57],   [46, 41]],
    ['RX 9060 XT 8GB',  [98, 84],   [63, 57],   [46, 41]],
    ['RX 7650 GRE',     [74, 66],   [53, 48],   [37, 32]],
];

const zol: [cpu: string, kazzak: Series, lake: Series][] = [
    ['9800X3D', [[154, 113], [115, 84], [73, 61]], [[189, 132], [131, 95], [87, 66]]],
    ['285K',    [[143, 99],  [93, 71],  [65, 57]], [[186, 124], [129, 92], [85, 61]]],
];

const stormwind: [cpu: string, preset10: Series, preset6: Series, preset1: Series][] = [
    ['9800X3D', [[195, 113], [121, 85], [86, 67]], [[274, 158], [201, 139], [103, 78]], [[341, 222], [267, 161], [141, 103]]],
    ['285K',    [[180, 110], [108, 81], [79, 65]], [[244, 162], [188, 119], [109, 81]], [[309, 202], [240, 159], [130, 92]]],
];

export const wowReviews: Benchmark[] = [
    // Retail flight charts give two directions, both averages. Neither is a 1% low.
    {
        cpu: '9800X3D', gpu: 'RTX 5070', resolution: '4K',
        source: '超能网 · 2026-03-03 · 微星圣光 OC', url: 'https://m.sohu.com/a/992107566_121948415',
        notes: 'DDR5-6000 C36，驱动 591.86。飞行路线按方向分别计均帧，未测团本。超分、帧生成及 1% 低帧未注明。',
        readings: ([
            ['希尔海姆农场 → 潜暗之峡', 106], ['潜暗之峡 → 希尔海姆农场', 122],
            ['希尔海姆农场 → 机遇角', 102], ['机遇角 → 希尔海姆农场', 100],
            ['圣焰隐修院 → 希尔海姆农场', 116], ['希尔海姆农场 → 圣焰隐修院', 102],
        ] as const).map(([route, fps], i) => ({
            game: retail, settings: '正式服 · 地心之战 11.0 / 最高画质 / FXAA 高级 / 开启光追 / 飞行 ' + route,
            fps, variant: i !== 0,
        })),
    },
    ...['9800X3D', '285K', '14900K'].map((cpu, i): Benchmark => ({
        cpu, gpu: 'RTX 4090 D', resolution: '1080p',
        source: '兔玩电竞 · 2024-11-28 · 主城测试', url: 'https://www.sohu.com/a/831302920_596879',
        notes: (i === 0 ? 'DDR5-6000 CL28' : 'DDR5-7800 CL38') + '，技嘉 4090 D AERO，驱动 566.14。' + unknown,
        readings: [{
            game: retail, settings: '正式服 · 地心之战 / 10 档 / 主城多恩诺加尔',
            fps: [202.1, 159.1, 177.4][i], low: [144.8, 119.6, 129.8][i],
        }],
    })),

    // Forever after launch. Preserve the two RX 9060 XT capacities even where FPS coincides.
    ...shadowglen.flatMap(([gpu, ...points]) => points.map(([fps, low], i): Benchmark => ({
        cpu: '9850X3D', gpu, resolution: resolutions[i],
        source: '什么值得买 · 2026-11-18 · 七款 A 卡实测', url: 'https://post.smzdm.com/p/a704vd55/',
        notes: 'PBO 开启，DDR5-6000 C26 16GB × 2，EXPO 开启，驱动 26.11.1。劣魔营地至泉水，未测团本。' + unknown,
        readings: [{ game: forever, settings: '公测 / 10 档 / 幽影谷夜间跑图 / 最远视角', fps, low }],
    }))),
    ...['9600X', '14600K'].map((cpu, i): Benchmark => ({
        cpu, gpu: 'RTX 5090 D V2', resolution: '1080p',
        source: '游民星空 · 2026-11-10 · 开服实测', url: 'https://www.gamersky.com/hardware/202611/2244045_4.shtml',
        notes: (i === 0 ? 'DDR5-6400 16GB 单通道' : 'DDR4-3600 32GB 双通道')
            + '，微星 VENTUS 3X OC 24GB。11 月 6 日凌晨 2 点起测，原文第 5–7 页为分场景图表。' + unknown,
        readings: [
            { game: forever, settings: '公测 / 10 档 / 垂直同步关 / 艾尔文森林野外战斗', fps: 134, low: [89, 83][i] },
            { game: forever, settings: '公测 / 10 档 / 垂直同步关 / 暴风城旅馆起跑', fps: [179, 170][i], low: [106, 91][i], variant: true },
            { game: forever, settings: '公测 / 10 档 / 垂直同步关 / 北郡山谷出生点', fps: [240, 229][i], low: [149, 147][i], variant: true },
        ],
    })),

    // Pre-launch samples are separate comparisons. Only one default per exact rig and resolution.
    ...zol.flatMap(([cpu, boss, lake]) => resolutions.map((resolution, i): Benchmark => ({
        cpu, gpu: 'RTX 5070 Ti', resolution,
        source: '中关村在线 · 2026-10-30 · 测试服', url: 'https://diy.zol.com.cn/1266/12667720.html',
        notes: 'DDR5-6000 16GB × 2。世界首领为多人野外战斗，未测团队副本。' + unknown,
        readings: [
            { game: forever, settings: '测试服 / 10 档 / 世界首领卡扎克多人团战', fps: boss[i][0], low: boss[i][1] },
            { game: forever, settings: '测试服 / 10 档 / 风歌湖', fps: lake[i][0], low: lake[i][1], variant: true },
        ],
    }))),
    ...stormwind.flatMap(([cpu, ...presets]) => resolutions.map((resolution, i): Benchmark => ({
        cpu, gpu: 'RTX 5080', resolution,
        source: '3DM · 2026-11-03 · 开服前测试', url: 'https://3c.3dmgame.com/show-50-22551-1.html',
        notes: 'DDR5-6800 16GB × 2。固定路线跑图与野怪战斗合并统计，未测团本。' + unknown,
        readings: presets.map((points, j) => ({
            game: forever, settings: '测试服 / ' + [10, 6, 1][j] + ' 档 / 暴风城跑图与野怪战斗',
            fps: points[i][0], low: points[i][1], variant: j !== 0,
        })),
    }))),
    ...['7800X3D', '14700K'].map((cpu, i): Benchmark => ({
        cpu, gpu: 'RX 9070 XT', resolution: '1080p',
        source: '超能网 · 2026-10-20 · 测试服', url: 'https://m.sohu.com/a/1090269723_121948415/',
        notes: (i === 0 ? '开启 PBO，DDR5-7200 24GB 单通道' : 'DDR4-3600 C16 32GB 双通道')
            + '，盈通樱瞳水着 OC 16GB。' + unknown,
        readings: [
            { game: forever, settings: '测试服 / 10 档 / 关闭抗锯齿 / 影风森林刷怪', fps: [181, 180.9][i], low: [120.7, 116.6][i] },
            { game: forever, settings: '测试服 / 10 档 / 关闭抗锯齿 / 雷霆崖往返奥格瑞玛飞行', fps: [205, 189.9][i], low: [82.6, 88.7][i], variant: true },
        ],
    })),
];
