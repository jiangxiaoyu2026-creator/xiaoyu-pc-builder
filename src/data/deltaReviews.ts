import type { Benchmark } from './measuredFps';

// Arrays follow the CPU, GPU or resolution order of each source's comparison.
// Preserve the reported settings. Missing 1% lows and frame-generation modes stay unset.
const b860m = {
    cpu: '250KPLUS', gpu: 'RTX 5070',
    source: 'IT之家 · 战斧 B860M 超级黑刃', url: 'https://www.ithome.com/0/945/716.htm',
    notes: '未注明光追、超分与帧生成设置',
};
const raster = '光栅 / 关闭光追和帧生成 / 预设、超分未注明';
const maxQuality = '最高画质 / 关闭光追、DLSS 和帧生成';
const binaryOff = '最低画质 / 关闭 DLSS 和二进制优化';

// The author reports intervals, not averages or lows. Keep them out of the FPS tables.
export const deltaRanges = ['RTX 5060 Ti 8GB', 'RTX 5060 Ti 16GB'].flatMap(gpu =>
    [1080, 1440].map(height => ({
        cpu: '14400F', gpu, height, range: height === 1080 ? '100–140' : '90–120',
        settings: '全面战场 / Ultimate / 关闭超分',
        sourceLabel: 'iHAVECPU · 19:38 起', url: 'https://www.youtube.com/watch?v=L_NPcg_axlw&t=1178s',
        notes: 'DDR4-3200 8GB × 2，未注明帧生成。作者只给出帧率区间，未报告均帧和 1% 低帧。',
    }))
);

// Read AVG and 1% Low at the indicated time, not the instantaneous FPS.
// Use Ultra for all four defaults. Each chapter covers a different battle sequence.
function panda(gpu: 'RTX 5060' | 'RTX 5060 Ti 16GB', resolution: '1080p' | '1440p',
    preset: 'Ultra' | 'High', start: string, timestamp: string, fps: number, low: number): Benchmark {
    const [minutes, seconds] = timestamp.split(':').map(Number);
    const ti = gpu === 'RTX 5060 Ti 16GB';
    const video = ti ? 'S0ABcNqRzQw' : 'xGnN0OLXnuU';
    const card = ti ? 'Palit INFINITY 3 16GB' : 'Palit Dual 8GB';
    return {
        cpu: '14400F', gpu, resolution, source: 'Panda Benchmarks · ' + timestamp,
        url: 'https://www.youtube.com/watch?v=' + video + '&t=' + (minutes * 60 + seconds) + 's',
        notes: card + '，DDR4-3200 32GB。' + start + ' 起，读取画面 AVG 和 1% Low，超分与帧生成未注明。',
        readings: [{ game: '三角洲行动', settings: preset + ' / 全面战场片段', clip: true, variant: preset !== 'Ultra', fps, low }],
    };
}

export const deltaReviews: Benchmark[] = [
    panda('RTX 5060', '1080p', 'Ultra', '08:43', '10:08', 158, 97),
    panda('RTX 5060', '1440p', 'Ultra', '24:30', '25:47', 99, 22),
    panda('RTX 5060 Ti 16GB', '1080p', 'Ultra', '01:58', '03:25', 173, 107),
    panda('RTX 5060 Ti 16GB', '1440p', 'Ultra', '17:59', '19:34', 124, 82),
    panda('RTX 5060', '1080p', 'High', '07:06', '08:31', 191, 63),
    panda('RTX 5060', '1440p', 'High', '22:44', '24:13', 128, 80),
    panda('RTX 5060 Ti 16GB', '1440p', 'High', '16:18', '17:40', 139, 80),
    {
        cpu: '14600KF', gpu: 'RTX 5060', resolution: '1080p',
        source: '什么值得买 · 映众 RTX 5060 曜夜', url: 'https://post.smzdm.com/p/a74mrgrg/',
        notes: 'DDR5-6400 16GB × 2，超分与帧生成未注明。仅代表烬区这局。',
        readings: [{ game: '三角洲行动', settings: '全高 / 全面战场 · 烬区整局', variant: true, fps: 252, low: 140 }],
    },
    {
        cpu: '14600KF', gpu: 'RTX 5060 Ti 16GB', resolution: '1080p',
        source: '什么值得买 · 映众超级冰龙 16GB', url: 'https://post.smzdm.com/p/aomplwqr/',
        notes: '游戏模式和帧生成未注明，与 2K 高画质来自不同测试。',
        readings: [
            { game: '三角洲行动', settings: '极致 / DLSS 平衡', fps: 150, low: 107 },
            { game: '永劫无间', settings: '超级 / DLSS 平衡', fps: 142, low: 83 },
            { game: '绝地求生', settings: '三极致', fps: 206, low: 122 },
            { game: '无畏契约', settings: '最高画质 / 场景未注明', fps: 453, low: 220 },
        ],
    },
    {
        cpu: '14600KF', gpu: 'RTX 5060 Ti 16GB', resolution: '1440p',
        source: '什么值得买 · 14600KF DDR4 平台', url: 'https://post.smzdm.com/p/ae6dw553/',
        notes: 'iGame Ultra OC 16GB，DDR4-3200 8GB × 2。模式、超分和帧生成未注明，与 1K 极致画质来自不同测试。',
        readings: [
            { game: '三角洲行动', settings: '高画质 / 20 分钟', fps: 162, low: 113 },
            { game: '绝地求生', settings: '三极致 / 20 分钟', fps: 226, low: 125 },
        ],
    },
    {
        cpu: '14600KF', gpu: 'RTX 5060 Ti 8GB', resolution: '1440p',
        source: '游戏加加 · 2026-05-07 性能报告', url: 'https://post.smzdm.com/p/a5r02zwk/',
        notes: '报告截图显示 8GB 显存、16GB 内存。画质、模式、超分和帧生成未注明。',
        readings: [{ game: '三角洲行动', settings: '25 分钟 / 设置未知', fps: 275, low: 156,
            review: '报告与文中配置单不一致，缺少画质和帧生成设置，暂不用于配单或对比。' }],
    },
    // The platform and charts specify 14600K. Do not alias the conclusion's KF to this sample.
    ...['9600X', '14600K'].map((cpu, i): Benchmark => ({
        cpu, gpu: 'RTX 5060 Ti 16GB', resolution: '1080p',
        source: 'IT之家 · 9600X 与 14600K 对比', url: 'https://m.ithome.com/html/1018083.htm',
        notes: (i === 0 ? 'DDR5-6000 C28 16GB 单条，自动 PBO' : '标题写 KF，按测试平台和图表记为 14600K。DDR4-3600 C18 8GB × 2，Optimized')
            + '，驱动 617.42。未单列的超分、光追与帧生成设置未知',
        readings: [
            { game: '三角洲行动', settings: '高画质 / 全面战场', fps: [158, 144][i], low: [83, 71][i] },
            { game: '反恐精英 2', settings: '高画质 / 社区基准测试', fps: [479, 441][i], low: [196, 177][i] },
            { game: '无畏契约', settings: '最高画质 / 靶场射击，仅供靶场参考', fps: [1006, 849][i], low: [517, 494][i] },
            { game: '永劫无间', settings: '高画质 / DLSS 质量 / 火罗国单排', fps: [220, 213][i], low: [141, 131][i] },
            { game: '绝区零', settings: '高画质 / 光映广场', fps: [140, 124][i], low: [90, 83][i] },
            { game: '极限竞速：地平线 5', settings: '高画质 / 基准测试', fps: [249, 235][i], low: [177, 167][i] },
            { game: '孤岛惊魂 6', settings: '高画质 / 基准测试', fps: [145, 116][i], low: [100, 90][i] },
            { game: '生化危机：安魂曲', settings: '高画质 / 固定场景', fps: [138, 131][i], low: [100, 100][i] },
        ],
    })),
    ...(['1080p', '1440p'] as const).map((resolution, i): Benchmark => {
        const readings: Benchmark['readings'] = [
            { game: '反恐精英 2', settings: '高特效', fps: [448.1, 308.9][i], low: [199.9, 129.7][i] },
            { game: '永劫无间', settings: '高画质 / 原生', fps: [194, 123][i] },
            { game: '永劫无间', variant: true, settings: '高画质 / DLSS 质量', fps: [266, 179][i] },
            { game: '赛博朋克 2077', settings: '纹理高 / 原生光栅 / 关闭 DLSS 和帧生成', fps: [125.86, 80.36][i] },
            { game: '赛博朋克 2077', settings: '纹理高 / DLSS 质量', generation: 4, fps: [349.68, 215.17][i] },
            { game: '极限竞速：地平线 5', settings: '极端画质 / DLSS 质量', fps: [144, 110][i] },
            { game: '黑神话：悟空', settings: '超高画质 / 超采样清晰度 60 / 关闭帧生成', fps: [75, 62][i] },
            { game: '黑神话：悟空', settings: '超高画质 / 超采样清晰度 60 / DLSS 4', generation: 4, fps: [195, 173][i] },
        ];
        if (resolution === '1440p') readings.unshift({
            game: '三角洲行动', settings: '默认画质 / 模式、DLSS 和帧生成未注明', fps: 246.5, low: 153.5,
        });
        return {
            cpu: '250KPLUS', gpu: 'RTX 5060 Ti 8GB', resolution, readings,
            source: '游侠网 · 技嘉魔鹰 GAMING OC 8G', url: 'https://www.ali213.net/news/html/2026-5/1009923.html',
            notes: 'DDR5-6000 16GB × 2，驱动 595.97。未单列的光追和帧生成设置未知，2077 仅明确纹理档位',
        };
    }),
    {
        ...b860m, resolution: '1080p',
        readings: [
            { game: '三角洲行动', settings: '高画质 / 全面战场一局', fps: 223, low: 131 },
            { game: '反恐精英 2', settings: '高画质 / 工坊地图', fps: 550, low: 228 },
            { game: '绝区零', settings: '高画质 / 光映广场', fps: 123, low: 81 },
            { game: '极限竞速：地平线 5', settings: '高画质 / 基准测试', fps: 300, low: 160 },
            { game: '生化危机：安魂曲', settings: '手动全高 / 固定场景', fps: 205, low: 155 },
            { game: '赛博朋克 2077', settings: '超级画质 / 基准测试 / 光追、超分与帧生成未注明', fps: 169, low: 143 },
        ],
    },
    {
        ...b860m, resolution: '1440p',
        readings: [
            { game: '古墓丽影：暗影', settings: '高画质 / DX12 基准 / 关闭二进制优化 / 版本未注明', fps: 217, low: 140 },
            { game: '古墓丽影：暗影', settings: '高画质 / DX12 基准 / 开启二进制优化 / 版本未注明', variant: true, fps: 234, low: 145 },
            { game: '刺客信条：幻景', settings: '高画质 / 基准测试 / 关闭二进制优化', fps: 150, low: 118 },
            { game: '刺客信条：幻景', settings: '高画质 / 基准测试 / 开启二进制优化', variant: true, fps: 155, low: 119 },
        ],
    },
    ...(['1440p', '4K'] as const).map((resolution, i): Benchmark => ({
        cpu: '9800X3D', gpu: 'RTX 5060 Ti 16GB', resolution,
        source: '方方科技说 · 索泰 XGAMING OC', url: 'https://www.sohu.com/a/964288597_100119373',
        notes: '未注明帧生成开关和 1% Low。DLSS 自动或平衡模式下的均帧仅适用于该设置',
        readings: [
            { game: '三角洲行动', settings: 'S7 / 全极致 / DLSS 3.0 自动 / 模式和帧生成未注明', fps: [164, 109][i] },
            { game: '绝地求生', settings: '全极高 / 画面渲染 120%', fps: [118, 59][i] },
            { game: '永劫无间', settings: '极高 / 开启光追 / DLSS 4 自动 / 帧生成未注明', fps: [208, 147][i] },
            { game: '战地风云 6', settings: '全极限 / DLSS 4 平衡 / 帧生成未注明', fps: [241, 147][i] },
        ],
    })),
    ...([
        ['RX 9070 GRE', '1080p'], ['RTX 5060 Ti 8GB', '1080p'],
        ['RX 9070 GRE', '1440p'], ['RTX 5060 Ti 8GB', '1440p'],
    ] as const).map(([gpu, resolution], i): Benchmark => ({
        cpu: '9800X3D', gpu, resolution,
        source: '电脑报 · RX 9070 GRE 与 RTX 5060 Ti 8GB 对比', url: 'https://www.sohu.com/a/1057204220_404443',
        notes: 'DDR5-6000 32GB，未给出测试场景及 1% Low。原文 CPU 型号为 9800X3D，系列名误写为锐龙 9',
        readings: [
            { game: '三角洲行动', settings: raster + ' / 模式未注明', fps: [200, 140, 143, 106][i] },
            { game: '极限竞速：地平线 6', settings: raster, fps: [153, 96, 121, 78][i] },
            { game: '黑神话：悟空', settings: raster, fps: [65, 54, 47, 39][i] },
            { game: '战地风云 6', settings: raster, fps: [137, 113, 100, 76][i] },
            { game: '古墓丽影：暗影', settings: raster + ' / 版本未注明', fps: [181, 148, 124, 94][i] },
            { game: '死亡搁浅 2：冥滩', settings: raster, fps: [147, 110, 113, 80][i] },
            { game: '生化危机：安魂曲', settings: raster, fps: [164, 121, 113, 84][i] },
            {
                game: '007：初露锋芒', fps: [113, 78, 83, 48][i],
                settings: resolution === '1440p' ? '高画质 / 关闭光追和帧生成 / 超分未注明' : raster,
            },
            { game: '反恐精英 2', settings: raster, fps: [352, 304, 215, 202][i] },
            { game: '全面战争：三国', settings: raster, fps: [160, 129, 98, 82][i] },
        ],
    })),
    ...(['1080p', '1440p', '4K'] as const).map((resolution, i): Benchmark => ({
        cpu: '9800X3D', gpu: 'RX 9070 XT', resolution,
        source: '中关村在线 · 瀚铠 RX 9070 XT 超合金', url: 'https://www.sohu.com/a/867612443_114822',
        notes: '64GB 内存，未注明 1% Low 和帧生成开关。原生取自各图的原生对照组',
        readings: [
            { game: '三角洲行动', settings: '最高画质 / 原生 / 模式未注明', fps: [174, 138, 77][i] },
            { game: '三角洲行动', variant: true, settings: '最高画质 / FSR 2 质量 / 模式未注明', fps: [225, 175, 117][i] },
            { game: '三角洲行动', variant: true, settings: '最高画质 / FSR 2 平衡 / 模式未注明', fps: [243, 187, 116][i] },
            { game: '三角洲行动', variant: true, settings: '最高画质 / FSR 2 性能 / 模式未注明', fps: [253, 216, 139][i] },
            { game: '三角洲行动', variant: true, settings: '最高画质 / FSR 2 极致性能 / 模式未注明', fps: [288, 251, 182][i] },
            { game: '刺客信条：幻景', settings: '最高画质 / 原生', fps: [195, 153, 95][i] },
            { game: '怪物猎人：荒野', settings: '最高画质 / FSR 2 画质优先 / 关闭光追 / 基准测试', fps: [138, 116, 79][i] },
            { game: '怪物猎人：荒野', settings: '最高画质 / FSR 2 画质优先 / 开启光追 / 基准测试', variant: true, fps: [127, 109, 72][i] },
            { game: '无主之地 3', settings: '最高画质 / 超分未注明', fps: [234, 176, 102][i] },
            { game: '霍格沃茨之遗', settings: '最高画质 / 原生', fps: [217, 162, 89][i] },
            { game: '极限竞速：地平线 5', settings: '最高画质 / FSR 2 质量', fps: [227, 201, 146][i] },
            { game: '燕云十六声', settings: '最高画质 / 原生', fps: [87, 65, 64][i] },
            { game: '漫威争锋', settings: '最高画质 / 原生', fps: [152, 111, 60][i] },
        ],
    })),
    ...['9500F', '7500F'].flatMap((cpu, i): Benchmark[] => {
        const platform = {
            cpu, gpu: 'RTX 4060',
            source: '日日说科技 · 9500F 与 7500F 对比', url: 'https://www.sohu.com/a/934879642_99946558',
            notes: 'ROG STRIX X870-A，未注明测试地图。未单列的超分和帧生成设置未知',
        };
        return [
            {
                ...platform, resolution: '1080p',
                readings: [
                    { game: '反恐精英 2', settings: '中画质', fps: [471.6, 448][i], low: [159.5, 158.1][i] },
                    { game: '无畏契约', settings: '中画质', fps: [577.1, 540.9][i], low: [260.4, 231.1][i] },
                ],
            },
            {
                ...platform, resolution: '1440p',
                readings: [
                    {
                        game: '三角洲行动', settings: '中画质 / DLSS 极致性能 / 关闭帧生成 / 模式未注明',
                        fps: [233.6, 217.5][i], low: [120.9, 115.1][i],
                    },
                    { game: '绝地求生', settings: '画质未注明', fps: [171.5, 167.6][i], low: [105.6, 100.8][i] },
                    { game: '永劫无间', settings: 'DLSS 性能 / 画质未注明', fps: [139.9, 131.9][i], low: [52.4, 50.3][i] },
                    { game: '刀塔 2', settings: '画质未注明', fps: [235.9, 224.2][i], low: [96.4, 91.9][i] },
                ],
            },
        ];
    }),
    ...['270KPLUS', '265K', '9700X'].map((cpu, i): Benchmark => ({
        cpu, gpu: 'RTX 5080', resolution: '1080p',
        source: '3DM · 酷睿 Ultra 7 270K Plus 对比测试', url: 'https://3c.3dmgame.com/show-52-22059-1.html',
        notes: '采用八款游戏汇总图的平均帧和 1% Low，未逐项列明场景',
        readings: [
            { game: '三角洲行动', settings: maxQuality + ' / 模式未注明', fps: [238, 184, 196][i], low: [153, 134, 124][i] },
            {
                game: '赛博朋克 2077', settings: maxQuality + (i === 0 ? ' / 开启二进制优化' : ''),
                fps: [177, 147, 146][i], low: [138, 109, 101][i],
            },
            { game: '反恐精英 2', settings: maxQuality, fps: [614, 517, 464][i], low: [234, 184, 179][i] },
            { game: '绝地求生', settings: maxQuality, fps: [254, 161, 199][i], low: [142, 120, 136][i] },
            { game: '黑神话：悟空', settings: maxQuality, fps: [79, 72, 75][i], low: [70, 68, 70][i] },
            { game: '战地风云 6', settings: maxQuality, fps: [261, 243, 247][i], low: [179, 173, 158][i] },
            { game: '漫威争锋', settings: maxQuality, fps: [175, 157, 119][i], low: [127, 120, 104][i] },
            { game: '古墓丽影：暗影', settings: maxQuality + ' / 版本未注明', fps: [255, 237, 236][i], low: [96, 88, 93][i] },
        ],
    })),
    ...['285K', '270KPLUS', '265KF', '250KPLUS', '245K'].map((cpu, i): Benchmark => {
        const readings: Benchmark['readings'] = [
            {
                game: '三角洲行动', settings: '最低画质 / 关闭 DLSS / 模式未注明',
                fps: [325, 322, 193, 269, 175][i], low: [181, 190, 101, 158, 98][i],
            },
            { game: '反恐精英 2', settings: '最低画质 / 工坊基准沙漠 2', fps: [745.8, 749.6, 550.5, 663.5, 473.7][i] },
            { game: '极限竞速：地平线 5', settings: '最低画质', fps: [377, 348, 260, 339, 220][i] },
            { game: 'F1 25', settings: '最低画质', fps: [332, 287, 241, 257, 202][i] },
            { game: '生化危机：安魂曲', settings: '最低画质 / 室外', fps: [275, 258, 194, 235, 189][i] },
            { game: '生化危机：安魂曲', settings: '最低画质 / 室内', fps: [298, 278, 221, 254, 208][i] },
        ];
        // The separate binary optimization comparison only covers the two Plus models.
        if (cpu === '270KPLUS' || cpu === '250KPLUS') {
            const j = cpu === '270KPLUS' ? 0 : 1;
            readings.push(
                { game: '赛博朋克 2077', settings: binaryOff, fps: [221.33, 201.8][j] },
                { game: '最终幻想 14', settings: binaryOff, fps: [186, 179][j] },
                { game: '古墓丽影：暗影', settings: binaryOff + ' / 版本未注明', fps: [268, 265][j] },
                { game: '无主之地 3', settings: binaryOff, fps: [338.98, 330.54][j] },
            );
        }
        return {
            cpu, gpu: 'RTX 5090 D V2', resolution: '1080p', readings,
            source: '17173 · 酷睿 Ultra 200S Plus 首测', url: 'https://news.17173.com/content/03272026/120835899.shtml',
            notes: 'iGame Advanced OC 24GB，最低画质用于 CPU 对比。未单列的超分、光追和帧生成设置未知',
        };
    }),
];
