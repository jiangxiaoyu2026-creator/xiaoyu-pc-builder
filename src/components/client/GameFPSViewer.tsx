import { HowManyFps1080, referenceGames } from './HowManyFps1080';
import { benchmarks } from '../../data/measuredFps';
import { reportedRange, exactBenchmarks, directResult, cyberGame, cyberRT, findCpuModel, findGpuModel } from '../../services/buildFps';
import { aliases } from '../../services/performanceData';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    Activity,
    AlertTriangle,
    ChevronDown,
    Cpu,
    Gamepad2,
    GaugeCircle,
    MonitorPlay,
    RefreshCw,
    Search,
    Target,
} from 'lucide-react';
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import {
    combinedLow,
    type CompactFpsEntry as CompactEntry,
    GameFpsGameData,
    GameFpsHardware,
    GameFpsIndex,
    GameFpsResolution,
    getGameFpsGame,
    getGameFpsIndex,
    getGameVisual as originalVisual,
} from '../../services/gameFpsApi';

const resolutionLabels: Record<GameFpsResolution, string> = {
    '1080p': '1080P',
    '1440p': '2K',
    '4K': '4K',
};

const paletteClasses = [
    'from-indigo-500 to-sky-500',
    'from-emerald-500 to-cyan-500',
    'from-rose-500 to-orange-500',
    'from-violet-500 to-fuchsia-500',
    'from-blue-500 to-teal-500',
    'from-amber-500 to-red-500',
];

type GameEstimate = {
    avgFps: number | null;
    lowFps: number | null;
    bottleneckType: 'cpu' | 'gpu' | 'balanced' | 'missing';
};

function fpsTone(fps: number) {
    if (!fps) return { text: 'text-slate-500', bg: 'bg-slate-100', bar: 'bg-slate-400', label: '暂无数据' };
    if (fps >= 240) return { text: 'text-indigo-600 dark:text-indigo-300', bg: 'bg-indigo-50 dark:bg-indigo-500/10', bar: 'bg-indigo-500', label: '电竞高刷' };
    if (fps >= 144) return { text: 'text-blue-600 dark:text-blue-300', bg: 'bg-blue-50 dark:bg-blue-500/10', bar: 'bg-blue-500', label: '高刷流畅' };
    if (fps >= 60) return { text: 'text-emerald-600 dark:text-emerald-300', bg: 'bg-emerald-50 dark:bg-emerald-500/10', bar: 'bg-emerald-500', label: '稳定可玩' };
    return { text: 'text-orange-600 dark:text-orange-300', bg: 'bg-orange-50 dark:bg-orange-500/10', bar: 'bg-orange-500', label: '需要优化' };
}

function formatNumber(value: number | null | undefined) {
    if (!Number.isFinite(value)) return '--';
    return Math.round(value as number).toLocaleString('zh-CN');
}

function formatSegment(segment: string | null) {
    if (segment === 'Desktop') return '桌面端';
    if (segment === 'Mobile') return '移动端';
    return segment || '未知类型';
}

function AnimatedNumber({
    value,
    className = '',
    duration = 0.55,
    exact = false,
}: {
    value: number | null | undefined;
    className?: string;
    duration?: number;
    exact?: boolean;
}) {
    const prefersReducedMotion = useReducedMotion();
    const numericValue = Number.isFinite(value) ? Number(value) : null;
    const count = useMotionValue(numericValue ?? 0);
    const rounded = useTransform(count, (latest) => formatNumber(latest));

    useEffect(() => {
        if (numericValue === null) return;
        if (exact || prefersReducedMotion) {
            count.set(numericValue);
            return;
        }
        const controls = animate(count, numericValue, {
            duration,
            ease: [0.16, 1, 0.3, 1],
        });
        return controls.stop;
    }, [count, duration, exact, numericValue, prefersReducedMotion]);

    if (numericValue === null) return <span className={className}>—</span>;
    if (exact) return <span className={className}>{numericValue}</span>;

    return (
        <motion.span className={`tabular-nums ${className}`}>
            {rounded}
        </motion.span>
    );
}

function MetricPulse({
    pulseKey,
    className = 'rounded-3xl bg-emerald-300/14',
}: {
    pulseKey: string;
    className?: string;
}) {
    return (
        <motion.div
            key={pulseKey}
            className={`pointer-events-none absolute inset-0 ${className}`}
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: [0, 1, 0], scale: [0.98, 1.012, 1] }}
            transition={{ duration: 0.72, ease: 'easeOut' }}
        />
    );
}

function GameInitials({ name, rank, className = '' }: { name: string; rank: number; className?: string }) {
    const initials = name.split(/\s|:|-/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
    const palette = paletteClasses[rank % paletteClasses.length];
    return (
        <div className={`bg-gradient-to-br ${palette} text-white flex items-center justify-center font-black ${className}`}>
            {initials || '#'}
        </div>
    );
}

function LoadingBlock({ label }: { label: string }) {
    return (
        <div className="min-h-[220px] sm:min-h-[360px] flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
            <RefreshCw size={28} className="animate-spin text-indigo-500" />
            <span className="text-sm font-bold">{label}</span>
        </div>
    );
}

function ResolutionTabs({
    value,
    onChange,
    compact = false,
}: {
    value: GameFpsResolution;
    onChange: (value: GameFpsResolution) => void;
    compact?: boolean;
}) {
    return (
        <div className={`grid grid-cols-3 gap-1 bg-slate-100 dark:bg-[#1A1A24] border border-slate-200 dark:border-[#2D3748] ${compact ? 'rounded-lg p-0.5' : 'rounded-xl p-1'}`}>
            {(['1080p', '1440p', '4K'] as GameFpsResolution[]).map((resolution) => (
                <button
                    key={resolution}
                    onClick={() => onChange(resolution)}
                    className={`${compact ? 'h-8 rounded-md text-xs' : 'h-9 sm:h-10 rounded-lg text-sm'} font-black transition-all ${
                        value === resolution
                            ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/20'
                            : 'text-slate-500 dark:text-slate-400 hover:bg-white dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white'
                    }`}
                >
                    {resolutionLabels[resolution]}
                </button>
            ))}
        </div>
    );
}

function MobileHardwareSelect({
    label,
    icon: Icon,
    options,
    value,
    onChange,
    placeholder,
}: {
    label: string;
    icon: typeof Cpu;
    options: GameFpsHardware[];
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
}) {
    const [open, setOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const wrapperRef = useRef<HTMLDivElement>(null);
    const selected = options.find((option) => option.queryName === value) || options[0];

    useEffect(() => {
        const closeOnOutsideClick = (event: MouseEvent) => {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) setOpen(false);
        };
        document.addEventListener('mousedown', closeOnOutsideClick);
        return () => document.removeEventListener('mousedown', closeOnOutsideClick);
    }, []);

    const filteredOptions = useMemo(() => {
        const keyword = searchTerm.trim().toLowerCase();
        if (!keyword) return options.slice(0, 80);
        return options.filter((option) => `${option.name} ${option.shortName} ${option.queryName}`.toLowerCase().includes(keyword)).slice(0, 120);
    }, [options, searchTerm]);

    return (
        <div ref={wrapperRef} className="relative">
            <button
                type="button"
                onClick={() => {
                    setOpen((current) => !current);
                    setSearchTerm('');
                }}
                className="flex h-11 w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-left transition-colors active:bg-slate-50 dark:border-white/10 dark:bg-[#151722] dark:active:bg-white/5"
            >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300">
                    <Icon size={15} />
                </div>
                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-black uppercase tracking-wide text-slate-400">{label}</span>
                        <span className="text-[10px] font-bold text-slate-400">{formatSegment(selected?.segment || null)}</span>
                    </div>
                    <div className="truncate text-[13px] font-black leading-tight text-slate-950 dark:text-white">
                        {selected?.shortName || selected?.name || placeholder}
                    </div>
                </div>
                <div className="shrink-0 text-right">
                    <div className="text-[9px] font-black uppercase text-slate-400">性能</div>
                    <div className="font-mono text-xs font-black text-slate-700 dark:text-slate-200">
                        {selected?.fpsScorePosition ? `#${selected.fpsScorePosition}` : '--'}
                    </div>
                </div>
                <ChevronDown size={16} className={`shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
                <div className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-[#2D3748] dark:bg-[#121218]">
                    <div className="border-b border-slate-100 p-2 dark:border-[#1E293B]">
                        <div className="relative">
                            <Search size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                value={searchTerm}
                                onChange={(event) => setSearchTerm(event.target.value)}
                                placeholder={placeholder}
                                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-base outline-none focus:border-indigo-500 dark:border-[#2D3748] dark:bg-[#1A1A24]"
                                autoFocus
                            />
                        </div>
                    </div>
                    <div className="max-h-[48vh] overflow-y-auto p-1.5 custom-scrollbar">
                        {filteredOptions.map((option) => (
                            <button
                                key={option.queryName}
                                type="button"
                                onClick={() => {
                                    onChange(option.queryName);
                                    setOpen(false);
                                    setSearchTerm('');
                                }}
                                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                                    option.queryName === value
                                        ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-200'
                                        : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/5'
                                }`}
                            >
                                <span className="min-w-0">
                                    <span className="block truncate text-sm font-bold">{option.name}</span>
                                    <span className="block truncate text-xs text-slate-400">{formatSegment(option.segment)} · {option.shortName}</span>
                                </span>
                                {option.fpsScorePosition && <span className="shrink-0 text-xs font-black text-slate-400">#{option.fpsScorePosition}</span>}
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

function HardwareSelect({
    label,
    icon: Icon,
    options,
    value,
    onChange,
    placeholder,
}: {
    label: string;
    icon: typeof Cpu;
    options: GameFpsHardware[];
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
}) {
    const [open, setOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const wrapperRef = useRef<HTMLDivElement>(null);
    const selected = options.find((option) => option.queryName === value) || options[0];

    useEffect(() => {
        const closeOnOutsideClick = (event: MouseEvent) => {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) setOpen(false);
        };
        document.addEventListener('mousedown', closeOnOutsideClick);
        return () => document.removeEventListener('mousedown', closeOnOutsideClick);
    }, []);

    const filteredOptions = useMemo(() => {
        const keyword = searchTerm.trim().toLowerCase();
        if (!keyword) return options.slice(0, 80);
        return options.filter((option) => `${option.name} ${option.shortName} ${option.queryName}`.toLowerCase().includes(keyword)).slice(0, 120);
    }, [options, searchTerm]);

    return (
        <div ref={wrapperRef} className="relative">
            <div className="mb-1 sm:mb-2 text-[11px] font-black uppercase tracking-widest text-slate-700 dark:text-slate-200">{label}</div>
            <button
                onClick={() => {
                    setOpen((current) => !current);
                    setSearchTerm('');
                }}
                className="w-full min-h-[50px] sm:min-h-[58px] rounded-xl sm:rounded-2xl bg-white dark:bg-[#1A1A24] border border-slate-200 dark:border-[#2D3748] hover:border-indigo-300 dark:hover:border-indigo-500/60 transition-colors px-3 sm:px-4 py-2.5 sm:py-3 flex items-center gap-2.5 sm:gap-3 text-left"
            >
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
                    <Icon size={18} />
                </div>
                <div className="min-w-0 flex-1">
                    <div className="font-black text-sm text-slate-900 dark:text-white truncate">{selected?.name || placeholder}</div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                        {selected ? `${formatSegment(selected.segment)} · 性能位 #${selected.fpsScorePosition ?? '-'}` : '请选择硬件'}
                    </div>
                </div>
                <ChevronDown size={18} className={`text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
                <div className="absolute z-50 bottom-full mb-2 w-full rounded-2xl border border-slate-200 dark:border-[#2D3748] bg-white dark:bg-[#121218] shadow-2xl overflow-hidden sm:bottom-auto sm:mb-0 sm:mt-2">
                    <div className="p-2 sm:p-3 border-b border-slate-100 dark:border-[#1E293B]">
                        <div className="relative">
                            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                value={searchTerm}
                                onChange={(event) => setSearchTerm(event.target.value)}
                                placeholder={placeholder}
                                className="w-full h-10 rounded-xl bg-slate-50 dark:bg-[#1A1A24] border border-slate-200 dark:border-[#2D3748] pl-9 pr-3 text-base sm:text-sm outline-none focus:border-indigo-500"
                                autoFocus
                            />
                        </div>
                    </div>
                    <div className="max-h-[42vh] sm:max-h-[320px] overflow-y-auto custom-scrollbar p-2">
                        {filteredOptions.map((option) => (
                            <button
                                key={option.queryName}
                                onClick={() => {
                                    onChange(option.queryName);
                                    setOpen(false);
                                    setSearchTerm('');
                                }}
                                className={`w-full px-3 py-2.5 rounded-xl text-left flex items-center justify-between gap-3 transition-colors ${
                                    option.queryName === value
                                        ? 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-200'
                                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5'
                                }`}
                            >
                                <span className="min-w-0">
                                    <span className="block text-sm font-bold truncate">{option.name}</span>
                                    <span className="block text-xs text-slate-400 truncate">{formatSegment(option.segment)} · {option.shortName}</span>
                                </span>
                                {option.fpsScorePosition && <span className="text-xs font-black text-slate-400 shrink-0">#{option.fpsScorePosition}</span>}
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

function findEntry(entries: CompactEntry[], queryName: string) {
    return entries.find((entry) => entry[0] === queryName) || null;
}

function createGameEstimate(gameData: GameFpsGameData, cpuQueryName: string, gpuQueryName: string, resolution: GameFpsResolution): GameEstimate {
    const cpuEntry = findEntry(gameData.cpu[resolution], cpuQueryName);
    const gpuEntry = findEntry(gameData.gpu[resolution], gpuQueryName);
    if (!cpuEntry || !gpuEntry) return { avgFps: null, lowFps: null, bottleneckType: 'missing' };

    const avgFps = Math.min(cpuEntry[1], gpuEntry[1]);
    const lowFps = combinedLow(cpuEntry, gpuEntry);
    const diff = Math.abs(cpuEntry[1] - gpuEntry[1]);
    const isBalanced = diff <= Math.max(5, avgFps * 0.05);

    return {
        avgFps,
        lowFps,
        bottleneckType: isBalanced ? 'balanced' : cpuEntry[1] < gpuEntry[1] ? 'cpu' : 'gpu',
    };
}

// Add only rigs missing from the component catalog. Their keys cannot match an estimate.
// The archived component file is exclusively RT Overdrive. Keep it separately
// selectable without letting it supply benchmarks for the regular preset.
function getGameVisual(game: Parameters<typeof originalVisual>[0]) {
    const visual = originalVisual(game);
    if (game.queryName === 'cyberpunk-2077') return { ...visual, displayName: cyberRT, searchText: visual.searchText + ' 光追超速' };
    if (game.name === cyberGame) return { ...originalVisual({...game, queryName:'cyberpunk-2077'}),displayName:cyberGame };
    return visual;
}

function includeTestHardware(items: GameFpsHardware[], type: 'cpu' | 'gpu') {
    const names = items.filter(item => item.segment === 'Desktop').map(item => item.name);
    const resolve = type === 'cpu' ? findCpuModel : findGpuModel;
    const models = new Set(benchmarks.map(b => b[type]));
    const extra = [...models].filter(name => !resolve(name, names)).map(name => {
        const id = 'sample-' + name;
        const shortName = name === 'RTX 5060 Ti' ? name + '（显存未注明）' : name;
        return { id, name, shortName, queryName: id, segment: 'Desktop', fpsScore: null, fpsScorePosition: null };
    });
    return [...items, ...extra];
}

export const GameFPSViewer: React.FC = () => {
    const [index, setIndex] = useState<GameFpsIndex | null>(null);
    const [indexError, setIndexError] = useState<string | null>(null);
    const [gameData, setGameData] = useState<GameFpsGameData | null>(null);
    const [gameDataLoading, setGameDataLoading] = useState(false);
    const [gameDataError, setGameDataError] = useState<string | null>(null);
    const [libraryEstimates, setLibraryEstimates] = useState<Record<string, GameEstimate>>({});
    const [libraryEstimatesLoading, setLibraryEstimatesLoading] = useState(false);
    const [selectedGameQueryName, setSelectedGameQueryName] = useState('');
    const [selectedCpuQueryName, setSelectedCpuQueryName] = useState('');
    const [selectedGpuQueryName, setSelectedGpuQueryName] = useState('');
    const [selectedResolution, setSelectedResolution] = useState<GameFpsResolution>('1080p');
    const modeRef = useRef<HTMLDivElement>(null);
    const [referenceSearch, setReferenceSearch] = useState<string | null>(null);
    const [gameSearch, setGameSearch] = useState('');
    const mobileConfigPanelRef = useRef<HTMLElement>(null);
    const desktopConfigPanelRef = useRef<HTMLElement>(null);
    const [isDesktopLayout, setIsDesktopLayout] = useState(() => (
        typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : false
    ));

    useEffect(() => {
        const media = window.matchMedia('(min-width: 1024px)');
        const handleChange = () => setIsDesktopLayout(media.matches);
        handleChange();
        media.addEventListener('change', handleChange);
        return () => media.removeEventListener('change', handleChange);
    }, []);

    const scrollToConfigPanel = (behavior: ScrollBehavior) => {
        const panel = isDesktopLayout
            ? desktopConfigPanelRef.current
            : mobileConfigPanelRef.current;
        if (!panel) return;

        let parent = panel.parentElement;
        let scrollParent: HTMLElement | null = null;
        while (parent && parent !== document.body) {
            const overflowY = window.getComputedStyle(parent).overflowY;
            if ((overflowY === 'auto' || overflowY === 'scroll') && parent.scrollHeight > parent.clientHeight) {
                scrollParent = parent;
                break;
            }
            parent = parent.parentElement;
        }

        if (!scrollParent) {
            panel.scrollIntoView({ behavior, block: 'start' });
            return;
        }

        const panelRect = panel.getBoundingClientRect();
        const parentRect = scrollParent.getBoundingClientRect();
        scrollParent.scrollTo({
            top: Math.max(0, scrollParent.scrollTop + panelRect.top - parentRect.top - 16),
            behavior,
        });
    };

    const handleSelectGame = (queryName: string) => {
        setSelectedGameQueryName(queryName);
        if (typeof window === 'undefined') return;
        window.setTimeout(() => scrollToConfigPanel('auto'), 80);
        window.setTimeout(() => scrollToConfigPanel('auto'), 650);
    };

    useEffect(() => {
        let ignore = false;
        getGameFpsIndex()
            .then((nextIndex) => {
                if (ignore) return;
                const defaultGame = nextIndex.games.find((game) => game.imageKind !== 'fallback_cover') || nextIndex.games[0];
                setIndex({ ...nextIndex, cpus: includeTestHardware(nextIndex.cpus, 'cpu'),
                    gpus: includeTestHardware(nextIndex.gpus, 'gpu') });
                setSelectedGameQueryName(defaultGame?.queryName || '');
                setSelectedCpuQueryName(nextIndex.baselineCpu.queryName);
                setSelectedGpuQueryName(nextIndex.baselineGpu.queryName);
            })
            .catch((error) => {
                if (!ignore) setIndexError(error instanceof Error ? error.message : 'FPS 数据加载失败');
            });
        return () => {
            ignore = true;
        };
    }, []);

    // Keep measured-only titles out of the component JSON download queue.
    const games = useMemo(() => {
        if (!index) return [];
        const known = new Set(index.games.map(g => getGameVisual(g).displayName));
        const names = new Set(benchmarks.flatMap(b => b.readings.map(r => r.game)));
        const additions = [...names].filter(name => !known.has(name)).map((name, i) => ({
            name, queryName: 'measured-' + name, rank: index.games.length + i + 1,
            preset: '仅实测', imageKind: null,
        }));
        return [...index.games, ...additions].sort((a, b) =>
            Number(b.name === '三角洲行动') - Number(a.name === '三角洲行动') ||
            Number(b.name === cyberGame) - Number(a.name === cyberGame));
    }, [index]);
    const measuredOnly = selectedGameQueryName.startsWith('measured-');
    useEffect(() => {
        if (!selectedGameQueryName) return;
        if (measuredOnly) {
            setGameData(null);
            setGameDataError(null);
            setGameDataLoading(false);
            return;
        }
        let ignore = false;
        setGameDataLoading(true);
        setGameDataError(null);

        getGameFpsGame(selectedGameQueryName)
            .then((data) => {
                if (!ignore) setGameData(data);
            })
            .catch((error) => {
                if (!ignore) setGameDataError(error instanceof Error ? error.message : '游戏数据加载失败');
            })
            .finally(() => {
                if (!ignore) setGameDataLoading(false);
            });

        return () => {
            ignore = true;
        };
    }, [selectedGameQueryName, measuredOnly]);

    useEffect(() => {
        if (!index || !selectedCpuQueryName || !selectedGpuQueryName) return;
        let ignore = false;
        setLibraryEstimatesLoading(true);

        Promise.all(index.games.map((game) => getGameFpsGame(game.queryName)))
            .then((gameDataList) => {
                if (ignore) return;
                const nextEstimates: Record<string, GameEstimate> = {};
                for (const nextGameData of gameDataList) {
                    nextEstimates[nextGameData.game.queryName] = createGameEstimate(nextGameData, selectedCpuQueryName, selectedGpuQueryName, selectedResolution);
                }
                setLibraryEstimates(nextEstimates);
            })
            .catch((error) => {
                console.error(error);
                if (!ignore) setLibraryEstimates({});
            })
            .finally(() => {
                if (!ignore) setLibraryEstimatesLoading(false);
            });

        return () => {
            ignore = true;
        };
    }, [index, selectedCpuQueryName, selectedGpuQueryName, selectedResolution]);

    const filteredGames = useMemo(() => {
        if (!index) return [];
        const keyword = gameSearch.trim().toLowerCase();
        return games.filter(game => {
            const visual = getGameVisual(game);
            return !keyword || visual.searchText.includes(keyword) || aliases[visual.displayName]?.includes(keyword)
                || (visual.displayName === '三角洲行动' && 'delta force deltaforce'.includes(keyword));
        });
    }, [gameSearch, index, games]);

    const selectedGame = games.find(game => game.queryName === selectedGameQueryName);
    const isCurrentGameData = gameData?.game.queryName === selectedGameQueryName;
    const activeGameData = isCurrentGameData ? gameData : null;
    const currentGameDataLoading = gameDataLoading || (!!selectedGameQueryName && !!gameData && !isCurrentGameData);
    const selectedVisual = selectedGame ? getGameVisual(selectedGame) : null;
    const selectedArtworkIsFallback = selectedGame?.imageKind === 'fallback_cover';
    const selectedCpu = index?.cpus.find((cpu) => cpu.queryName === selectedCpuQueryName) || null;
    const selectedGpu = index?.gpus.find((gpu) => gpu.queryName === selectedGpuQueryName) || null;
    // Restrict the dropdown, but never replace a customer's selected model on a miss.
    const options = useMemo(() => {
        if (!index || selectedVisual?.displayName !== '三角洲行动') return index;
        const tests = benchmarks.filter(b => b.resolution === selectedResolution &&
            b.readings.some(r => r.game === '三角洲行动' && !r.generation && !r.review));
        function choices(type: 'cpu' | 'gpu', items: GameFpsHardware[], selected?: string) {
            const names = items.filter(item => item.segment === 'Desktop').map(item => item.name);
            const resolve = type === 'cpu' ? findCpuModel : findGpuModel;
            const supported = new Set([...new Set(tests.map(b => b[type]))].map(n => resolve(n, names) || n));
            return items.filter(item => item.queryName === selected || supported.has(item.name));
        }
        return { cpus: choices('cpu', index.cpus, selectedCpuQueryName), gpus: choices('gpu', index.gpus, selectedGpuQueryName) };
    }, [index, selectedVisual?.displayName, selectedResolution, selectedCpuQueryName, selectedGpuQueryName]);
    const cpuEntry = activeGameData ? findEntry(activeGameData.cpu[selectedResolution], selectedCpuQueryName) : null;
    const gpuEntry = activeGameData ? findEntry(activeGameData.gpu[selectedResolution], selectedGpuQueryName) : null;
    const tests = useMemo(() => exactBenchmarks(selectedCpu?.name || '', selectedGpu?.name || '', selectedResolution),
        [selectedCpu, selectedGpu, selectedResolution]);
    const readings = tests.flatMap(test => test.readings.filter(r => !r.review && r.game === selectedVisual?.displayName)
        .map(reading => ({test,reading})));
    const current = directResult(tests, selectedVisual?.displayName || '');
    const test = current?.test;
    const limited = tests.some(t => t.cpu === '265（没调）' || t.gpu === 'RTX 5060 Ti');
    const measured = current?.reading;
    const interval = selectedVisual && selectedCpu && selectedGpu
        ? reportedRange(selectedCpu.name, selectedGpu.name, selectedVisual.displayName, parseInt(selectedResolution, 10)) : undefined;
    const showComponents = !measured && !interval && !measuredOnly;
    const finalAvgFps = measured ? measured.fps : !interval && cpuEntry && gpuEntry ? Math.min(cpuEntry[1], gpuEntry[1]) : null;
    const finalLowFps = measured ? measured.low ?? null : !interval && cpuEntry && gpuEntry ? combinedLow(cpuEntry, gpuEntry) : null;
    const fpsLabel = measured?.clip ? '片段平均帧' : interval && !measured ? '未报告均帧' : measured ? (limited ? '样本平均帧' : '实测平均帧') : measuredOnly ? '暂无对应实测' : '预估帧率';
    const preset = measured?.settings.split(' / ')[0] || interval?.settings.split(' / ')[0] || selectedGame?.preset;
    function cardResult(name: string, query: string) {
        const row = directResult(tests,name)?.reading;
        if (row) return { avgFps: row.fps, lowFps: row.low, bottleneckType: 'measured', preset:row.settings.split(' / ')[0] };
        return libraryEstimates[query];
    }
    const cpuAvgFps = cpuEntry?.[1] ?? null;
    const gpuAvgFps = gpuEntry?.[1] ?? null;
    const finalTone = fpsTone(finalAvgFps || 0);
    const maxCapability = Math.max(cpuAvgFps || 0, gpuAvgFps || 0, 1);
    const diff = cpuAvgFps !== null && gpuAvgFps !== null ? Math.abs(cpuAvgFps - gpuAvgFps) : 0;
    const balancedThreshold = Math.max(5, (finalAvgFps || 0) * 0.05);
    const isBalanced = cpuAvgFps !== null && gpuAvgFps !== null && diff <= balancedThreshold;
    const bottleneckType = !cpuEntry || !gpuEntry ? 'missing' : isBalanced ? 'balanced' : cpuEntry[1] < gpuEntry[1] ? 'cpu' : 'gpu';
    const bottleneckLabel = measured?.clip ? '片段实测' : interval && !measured ? '实测区间' : measured ? (limited ? '原表样本' : '整机实测') : bottleneckType === 'cpu' ? 'CPU 瓶颈' : bottleneckType === 'gpu' ? '显卡瓶颈' : bottleneckType === 'balanced' ? '整体均衡' : '数据不足';
    const bottleneckHint = interval && !measured ? interval.range + ' FPS · ' + interval.settings : measured ? measured.settings : measuredOnly ? '仅显示相同 CPU、显卡和分辨率的实测结果。' : bottleneckType === 'cpu'
        ? '当前 CPU 参考帧率较低，实际表现还受内存和游戏场景影响。'
        : bottleneckType === 'gpu'
            ? '当前显卡参考帧率较低，可尝试降低画质或分辨率。'
            : bottleneckType === 'balanced'
                ? 'CPU 与显卡上限接近，这套组合在当前游戏和分辨率下比较均衡。'
                : '当前搭配缺少可靠数据，已暂停帧率与瓶颈判断。';
    const activeConfigKey = `${selectedGameQueryName}-${selectedCpuQueryName}-${selectedGpuQueryName}-${selectedResolution}`;
    const fpsPulseKey = `${activeConfigKey}-${finalAvgFps ?? 'missing'}-${finalLowFps ?? 'missing'}`;
    const cpuPulseKey = `${activeConfigKey}-cpu-${cpuAvgFps ?? 'missing'}`;
    const gpuPulseKey = `${activeConfigKey}-gpu-${gpuAvgFps ?? 'missing'}`;

    const mode = referenceSearch !== null ? 1 : 0;
    const changeMode = (next: number, game = '') => {
        setReferenceSearch(next === 1 ? game : null);
        if (game) requestAnimationFrame(() => modeRef.current?.scrollIntoView({ block: 'start' }));
    };
    const referenceTitle = selectedVisual?.displayName === cyberGame ? 'Cyberpunk 2077' : selectedGame?.name;
    const hasReference = referenceTitle && selectedVisual?.displayName !== cyberRT && referenceGames(referenceTitle).some(g => g.name === referenceTitle);
    const sourceNote = (
        <div className="rounded-lg bg-slate-100 p-2 text-xs text-slate-600 dark:bg-white/5 dark:text-slate-300">
            {measured && <div><strong>{measured.settings}</strong> · {test?.source} · {test?.notes}</div>}
            {interval && <div><a href={interval.url} target="_blank" rel="noreferrer"><strong>实测区间 {interval.range} FPS</strong> · {interval.settings} · {interval.sourceLabel}</a> · {interval.notes}</div>}
            {measuredOnly && !measured && !interval && !readings.length && '这套配置在当前分辨率暂无实测。'}
            {readings.filter(r => r.reading !== measured).map(({reading:r,test:origin},i) => <div key={i}>
                {r.settings}{r.generation ? ' · ' + r.generation + '× 帧生成' : ''} · {r.fps} FPS{r.low != null && ' · 1% 低帧 ' + r.low} · {origin.source}
            </div>)}
            {showComponents && <div className="flex items-center justify-between gap-2">
                <strong>画质 · {selectedGame?.preset || '未注明'}</strong>
                <span>组件参考 · {index?.version}</span>
            </div>}
            {showComponents && !finalAvgFps && !currentGameDataLoading && <div className="mt-1">该搭配部分数据待核验，暂不预估。</div>}
            {hasReference && <button type="button" onClick={() => changeMode(1, referenceTitle)}
                className="mt-2 text-left font-bold text-indigo-600 dark:text-indigo-300">查看 9950X3D 搭配 8 个显卡条目的 1080P 对比 →</button>}
        </div>
    );
    const modeSwitch = (
        <div ref={modeRef} className="flex flex-wrap items-center gap-2 bg-[#F5F7FB] px-3 pt-3 text-xs font-bold sm:px-6 lg:px-8 dark:bg-[#090A0F]">
            {['游戏帧率', '1080P 显卡对比'].map((label, i) => {
                const active = mode === i;
                return (
                    <button key={label} type="button" aria-pressed={active} onClick={() => changeMode(i)}
                        className={`rounded-lg px-2 sm:px-4 py-2 ${active ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600 shadow-sm dark:bg-white/10 dark:text-white'}`}>
                        {label}
                    </button>
                );
            })}
            {mode === 0 && <span className="text-slate-500">同配置优先显示实测 · 共 {referenceGames('').length} 款游戏可查 1080P 显卡对比</span>}
        </div>
    );
    if (referenceSearch !== null) return <>{modeSwitch}<HowManyFps1080 initialSearch={referenceSearch} initialGpu={selectedGpu?.name} /></>;
    const references = gameSearch.trim() ? referenceGames(gameSearch) : [];
    const referenceLink = references.length > 0 && (
        <button type="button" className="w-full rounded-lg bg-indigo-50 p-3 text-left text-sm font-bold text-indigo-700"
            onClick={() => changeMode(1, gameSearch)}>查看《{references[0].zh}》{references.length > 1 ? '等 ' + references.length + ' 款游戏' : ''} 1080P 显卡对比 →</button>
    );
    if (indexError) {
        return (
            <>
            {modeSwitch}
            <div className="min-h-full bg-[#FAFAFA] dark:bg-[#0B0B10] p-4 sm:p-6 lg:p-8 text-slate-900 dark:text-white">
                <div className="max-w-4xl mx-auto bg-white dark:bg-[#121218] border border-red-200 dark:border-red-500/30 rounded-2xl p-8">
                    <div className="flex items-center gap-3 text-red-600 dark:text-red-300 font-bold">
                        <AlertTriangle size={22} /> FPS 数据加载失败
                    </div>
                    <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">{indexError}</p>
                </div>
            </div>
            </>
        );
    }

    if (!index) {
        return <>{modeSwitch}<LoadingBlock label="正在加载游戏 FPS 数据" /></>;
    }

    return (
        <>
        {modeSwitch}
        {!isDesktopLayout && (
        <div className="min-h-full bg-[#F5F7FB] dark:bg-[#090A0F] px-3 pt-3 pb-[calc(104px+env(safe-area-inset-bottom))] text-slate-950 dark:text-slate-100">
            <div className="space-y-3">
                <section className="overflow-hidden rounded-xl border border-slate-200 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-[#121218]">
                    <div className="flex gap-3">
                        <div className="relative h-[116px] w-[84px] shrink-0 overflow-hidden rounded-lg bg-slate-950">
                            <GameInitials name={selectedVisual?.displayName || 'FPS'} rank={selectedGame?.rank || 0} className="absolute inset-0 text-3xl" />
                            {selectedVisual?.coverPath && (
                                <img
                                    src={selectedVisual.coverPath}
                                    alt=""
                                    className={`absolute inset-0 h-full w-full object-cover ${
                                        selectedArtworkIsFallback ? 'scale-125 object-center opacity-80 blur-sm saturate-150' : ''
                                    }`}
                                    onError={(event) => { event.currentTarget.style.display = 'none'; }}
                                />
                            )}
                            {selectedArtworkIsFallback && selectedVisual?.coverPath && (
                                <img
                                    src={selectedVisual.coverPath}
                                    alt=""
                                    className="absolute left-1/2 top-1/2 h-[82%] max-w-[78%] -translate-x-1/2 -translate-y-1/2 rounded-sm object-contain shadow-md"
                                    onError={(event) => { event.currentTarget.style.display = 'none'; }}
                                />
                            )}
                            {selectedGame && <span className="absolute left-1.5 top-1.5 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-black text-white">#{selectedGame.rank}</span>}
                        </div>

                        <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                    <h1 className="truncate text-xl font-black leading-tight text-slate-950 dark:text-white">{selectedVisual?.displayName || '游戏帧率'}</h1>
                                    <p className="mt-0.5 truncate text-xs font-semibold text-slate-500 dark:text-slate-400">{measuredOnly ? resolutionLabels[selectedResolution] : selectedVisual?.originalName}</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => scrollToConfigPanel('smooth')}
                                    className="shrink-0 rounded-md bg-slate-950 px-2.5 py-1.5 text-[11px] font-black text-white active:scale-[0.98] dark:bg-indigo-500"
                                >
                                    调整
                                </button>
                            </div>

                            <div className="mt-2 flex items-end justify-between gap-3">
                                <div>
                                    <div className="flex items-center gap-1.5 text-[10px] font-black text-slate-500 dark:text-slate-400">
                                        <Target size={13} className="text-emerald-500" />
                                        {fpsLabel}
                                    </div>
                                    <div className="mt-0.5 flex items-end gap-1.5">
                                        <AnimatedNumber exact={!!measured} value={finalAvgFps} className="text-[2rem] font-black leading-none text-slate-950 dark:text-white" />
                                        <span className="pb-1 text-xs font-black text-slate-400">FPS</span>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <span className="rounded-md bg-indigo-50 px-2 py-1 text-[11px] font-black text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-200">{resolutionLabels[selectedResolution]}</span>
                                    <div className="mt-1.5 text-[10px] font-black text-slate-400">{preset}</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="mt-3 grid grid-cols-4 gap-1.5">
                        <div className="rounded-lg bg-slate-50 p-2 dark:bg-white/5">
                            <div className="text-[9px] font-black uppercase text-slate-400">1% Low</div>
                            <AnimatedNumber exact={!!measured} value={finalLowFps} className="mt-0.5 block text-lg font-black text-emerald-600 dark:text-emerald-300" />
                        </div>
                        <div className="rounded-lg bg-slate-50 p-2 dark:bg-white/5">
                            <div className="text-[9px] font-black uppercase text-slate-400">评级</div>
                            <div className="mt-0.5 truncate text-xs font-black text-slate-900 dark:text-white">{finalTone.label}</div>
                        </div>
                        <div className="rounded-lg bg-slate-50 p-2 dark:bg-white/5">
                            <div className="text-[9px] font-black uppercase text-slate-400">{showComponents ? '瓶颈' : '来源'}</div>
                            <div className="mt-0.5 truncate text-xs font-black text-slate-900 dark:text-white">{bottleneckLabel}</div>
                        </div>
                        <div className="rounded-lg bg-slate-50 p-2 dark:bg-white/5">
                            <div className="text-[9px] font-black uppercase text-slate-400">样本</div>
                            <div className="mt-0.5 text-xs font-black text-slate-900 dark:text-white">{games.length} 款</div>
                        </div>
                    </div>

                </section>

                <section ref={mobileConfigPanelRef} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-[#121218]">
                    <div className="mb-2 flex items-center justify-between gap-3">
                        <div>
                            <h2 className="text-sm font-black text-slate-950 dark:text-white">配置与画质</h2>
                            <p className="mt-0.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                                {index.counts.processedRows.toLocaleString('zh-CN')} 条组件参考数据
                            </p>
                        </div>
                        <motion.div
                            key={`${finalTone.label}-${finalAvgFps ?? 'missing'}-mobile`}
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.22 }}
                            className={`rounded-md px-2.5 py-1 text-xs font-black ${finalTone.bg} ${finalTone.text}`}
                        >
                            {finalTone.label}
                        </motion.div>
                    </div>

                    <div className="space-y-2">
                        <div className="space-y-1.5">
                            <MobileHardwareSelect label="CPU" icon={Cpu} options={options?.cpus || index.cpus} value={selectedCpuQueryName} onChange={setSelectedCpuQueryName} placeholder="搜索 CPU，例如 9800X3D / i5-14600K" />
                            <MobileHardwareSelect label="显卡" icon={MonitorPlay} options={options?.gpus || index.gpus} value={selectedGpuQueryName} onChange={setSelectedGpuQueryName} placeholder="搜索显卡，例如 RTX 5070 / RX 9070" />
                        </div>
                        <div>
                            <div className="mb-1 text-[10px] font-black uppercase tracking-widest text-slate-700 dark:text-slate-200">分辨率</div>
                            <ResolutionTabs value={selectedResolution} onChange={setSelectedResolution} compact />
                        </div>
                        {sourceNote}

                        {showComponents && <div className="grid grid-cols-2 gap-2">
                            <div className={`relative overflow-hidden rounded-lg border p-2 ${bottleneckType === 'cpu' ? 'border-orange-300 bg-orange-50 dark:border-orange-500/40 dark:bg-orange-500/10' : 'border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/5'}`}>
                                <MetricPulse pulseKey={`${cpuPulseKey}-mobile`} className="rounded-lg bg-indigo-300/12" />
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5 text-[11px] font-black text-slate-900 dark:text-white">
                                        <Cpu size={14} className="text-indigo-500" /> CPU 上限
                                    </div>
                                    {bottleneckType === 'cpu' && <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[9px] font-black text-orange-600 dark:bg-orange-500/15 dark:text-orange-200">瓶颈</span>}
                                </div>
                                <div className="mt-1 flex items-end justify-between">
                                    <AnimatedNumber value={cpuAvgFps} className="text-lg font-black leading-none text-slate-950 dark:text-white" />
                                    <span className="pb-0.5 text-[10px] font-bold text-slate-400">FPS</span>
                                </div>
                                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-200/70 dark:bg-white/10">
                                    <div className="h-full rounded-full bg-indigo-500 transition-[width] duration-700 ease-out" style={{ width: `${Math.min(100, ((cpuAvgFps || 0) / maxCapability) * 100)}%` }} />
                                </div>
                            </div>

                            <div className={`relative overflow-hidden rounded-lg border p-2 ${bottleneckType === 'gpu' ? 'border-orange-300 bg-orange-50 dark:border-orange-500/40 dark:bg-orange-500/10' : 'border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/5'}`}>
                                <MetricPulse pulseKey={`${gpuPulseKey}-mobile`} className="rounded-lg bg-emerald-300/12" />
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5 text-[11px] font-black text-slate-900 dark:text-white">
                                        <MonitorPlay size={14} className="text-emerald-500" /> 显卡上限
                                    </div>
                                    {bottleneckType === 'gpu' && <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[9px] font-black text-orange-600 dark:bg-orange-500/15 dark:text-orange-200">瓶颈</span>}
                                </div>
                                <div className="mt-1 flex items-end justify-between">
                                    <AnimatedNumber value={gpuAvgFps} className="text-lg font-black leading-none text-slate-950 dark:text-white" />
                                    <span className="pb-0.5 text-[10px] font-bold text-slate-400">FPS</span>
                                </div>
                                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-200/70 dark:bg-white/10">
                                    <div className="h-full rounded-full bg-emerald-500 transition-[width] duration-700 ease-out" style={{ width: `${Math.min(100, ((gpuAvgFps || 0) / maxCapability) * 100)}%` }} />
                                </div>
                            </div>
                        </div>}
                    </div>
                </section>

                <section className="space-y-3">
                    <div className="flex items-end justify-between gap-3">
                        <div>
                            <h2 className="text-base font-black text-slate-950 dark:text-white">游戏库</h2>
                            <p className="mt-0.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                                {libraryEstimatesLoading ? '正在刷新当前配置帧率' : `${filteredGames.length} 款游戏 · 点击切换`}
                            </p>
                        </div>
                    </div>
                    <div className="relative">
                        <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            value={gameSearch}
                            onChange={(event) => setGameSearch(event.target.value)}
                            placeholder="搜索游戏"
                            className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-base font-semibold outline-none shadow-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 dark:border-white/10 dark:bg-[#121218]"
                        />
                    </div>

                    {referenceLink}
                    <div className="space-y-2">
                        {filteredGames.map((game) => {
                            const visual = getGameVisual(game);
                            const estimate = cardResult(visual.displayName, game.queryName);
                            const measuredCard = estimate && 'preset' in estimate ? estimate : null;
                            const isActive = game.queryName === selectedGameQueryName;
                            const cardTone = fpsTone(estimate?.avgFps || 0);
                            const estimateLabel = measuredCard ? (limited ? '样本' : '实测') : estimate?.bottleneckType === 'cpu' ? 'CPU' : estimate?.bottleneckType === 'gpu' ? '显卡' : estimate?.bottleneckType === 'balanced' ? '均衡' : '暂无数据';
                            const cardArtworkIsFallback = game.imageKind === 'fallback_cover';

                            return (
                                <button
                                    key={game.queryName}
                                    onClick={() => handleSelectGame(game.queryName)}
                                    className={`flex min-h-[74px] w-full items-center gap-2.5 rounded-lg border bg-white p-2 text-left shadow-sm transition-all active:scale-[0.99] dark:bg-[#121218] ${
                                        isActive
                                            ? 'border-indigo-400 ring-2 ring-indigo-500/10'
                                            : 'border-slate-200 dark:border-white/10'
                                    }`}
                                >
                                    <div className="relative h-14 w-11 shrink-0 overflow-hidden rounded-md bg-slate-900">
                                        <GameInitials name={visual.displayName} rank={game.rank} className="absolute inset-0 text-lg" />
                                        {visual.coverPath && (
                                            <img
                                                src={visual.coverPath}
                                                alt=""
                                                className={`absolute inset-0 h-full w-full object-cover ${cardArtworkIsFallback ? 'scale-125 object-center opacity-80 blur-sm saturate-150' : ''}`}
                                                loading="lazy"
                                                onError={(event) => { event.currentTarget.style.display = 'none'; }}
                                            />
                                        )}
                                        {cardArtworkIsFallback && visual.coverPath && (
                                            <img
                                                src={visual.coverPath}
                                                alt=""
                                                className="absolute left-1/2 top-1/2 h-[82%] max-w-[78%] -translate-x-1/2 -translate-y-1/2 rounded-sm object-contain shadow-md"
                                                loading="lazy"
                                                onError={(event) => { event.currentTarget.style.display = 'none'; }}
                                            />
                                        )}
                                        <span className="absolute left-1 top-1 rounded bg-black/55 px-1 py-0.5 text-[9px] font-black text-white">#{game.rank}</span>
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <h3 className="truncate text-sm font-black text-slate-950 dark:text-white">{visual.displayName}</h3>
                                        <p className="mt-0.5 truncate text-[11px] font-semibold text-slate-400">{game.queryName.startsWith('measured-') ? resolutionLabels[selectedResolution] : visual.originalName}</p>
                                        <div className="mt-1 flex items-center gap-1">
                                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-black text-slate-500 dark:bg-white/10 dark:text-slate-300">{measuredCard?.preset || game.preset}</span>
                                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-black text-slate-500 dark:bg-white/10 dark:text-slate-300">{estimateLabel}</span>
                                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-black text-slate-500 dark:bg-white/10 dark:text-slate-300">Low {formatNumber(estimate?.lowFps)}</span>
                                            {isActive && <span className="rounded bg-indigo-600 px-1.5 py-0.5 text-[10px] font-black text-white">当前</span>}
                                        </div>
                                    </div>
                                    <div className="shrink-0 text-right">
                                        <div className={`font-mono text-lg font-black ${cardTone.text}`}>
                                            <AnimatedNumber exact={!!measuredCard} value={estimate?.avgFps} />
                                        </div>
                                        <div className="text-[10px] font-black text-slate-400">FPS</div>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </section>
            </div>
        </div>
        )}

        {isDesktopLayout && (
        <div className="min-h-full bg-[#F5F7FB] dark:bg-[#090A0F] text-slate-950 dark:text-slate-100 p-3 sm:p-6 lg:p-8">
            <div className="max-w-[1680px] mx-auto space-y-3 sm:space-y-6">
                <header className="flex flex-col xl:flex-row xl:items-end justify-between gap-3 sm:gap-5">
                    <div className="flex items-start gap-3 sm:gap-4">
                        <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-white dark:bg-[#14161F] border border-slate-200 dark:border-white/10 shadow-sm flex items-center justify-center">
                            <Gamepad2 className="text-indigo-600 dark:text-indigo-300" size={20} />
                        </div>
                        <div>
                            <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 py-1 rounded-full bg-white dark:bg-white/5 text-indigo-600 dark:text-indigo-200 text-[11px] sm:text-xs font-black border border-slate-200 dark:border-white/10 mb-1.5 sm:mb-3">
                                <Activity size={13} /> HowManyFPS Top 50 · {index.version}
                            </div>
                            <h1 className="text-xl sm:text-3xl font-black tracking-tight">游戏帧率实验室</h1>
                            <p className="mt-1 sm:mt-2 text-xs sm:text-[15px] text-slate-500 dark:text-slate-400 max-w-3xl leading-snug sm:leading-relaxed">
                                优先显示当前搭配的实测帧率。预估取 CPU 和显卡参考值中较低的一项。
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 h-9 sm:h-11 rounded-xl bg-white dark:bg-[#14161F] border border-slate-200 dark:border-white/10 text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400">
                            <GaugeCircle size={15} className="text-emerald-500" />
                            {games.length} 款可选配置的游戏
                        </div>
                        <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 h-9 sm:h-11 rounded-xl bg-white dark:bg-[#14161F] border border-slate-200 dark:border-white/10 text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400">
                            <Cpu size={15} className="text-indigo-500" />
                            {index.counts.cpus + index.counts.gpus} 个硬件样本
                        </div>
                    </div>
                </header>

                <section ref={desktopConfigPanelRef} className="relative rounded-[22px] sm:rounded-[28px] border border-white/80 dark:border-white/10 shadow-[0_18px_48px_rgba(15,23,42,0.14)] sm:shadow-[0_28px_80px_rgba(15,23,42,0.16)] dark:shadow-[0_28px_90px_rgba(0,0,0,0.45)] scroll-mt-3 sm:scroll-mt-4">
                    <div className="absolute inset-0 rounded-[22px] sm:rounded-[28px] overflow-hidden bg-slate-950">
                        {selectedGame && selectedVisual && (
                            <>
                                <GameInitials name={selectedVisual.displayName} rank={selectedGame.rank} className="absolute inset-0 text-8xl opacity-80" />
                                {selectedVisual.coverPath && (
                                    <img
                                        src={selectedVisual.coverPath}
                                        alt=""
                                        className={`absolute inset-0 h-full w-full object-cover ${
                                            selectedArtworkIsFallback ? 'scale-110 object-center opacity-90 saturate-150' : ''
                                        }`}
                                        onError={(event) => { event.currentTarget.style.display = 'none'; }}
                                    />
                                )}
                            </>
                        )}
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(255,255,255,0.16),transparent_34%),linear-gradient(90deg,rgba(2,6,23,0.94)_0%,rgba(2,6,23,0.74)_42%,rgba(2,6,23,0.32)_100%)]" />
                        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-slate-950 via-slate-950/70 to-transparent" />
                        {selectedArtworkIsFallback && selectedVisual?.coverPath && (
                            <img
                                src={selectedVisual.coverPath}
                                alt=""
                                className="hidden xl:block absolute right-[470px] top-10 bottom-10 w-[240px] object-contain rounded-[26px] shadow-[0_32px_90px_rgba(0,0,0,0.62)] ring-1 ring-white/25 opacity-95"
                                onError={(event) => { event.currentTarget.style.display = 'none'; }}
                            />
                        )}
                    </div>

                    <div className="relative grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_420px] gap-3 sm:gap-5 p-3 sm:p-6 lg:p-8 min-h-[430px] sm:min-h-[590px] xl:min-h-[520px]">
                        <motion.div
                            key={`${selectedGameQueryName}-hero`}
                            initial={{ opacity: 0, y: 14 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.24 }}
                            className="min-h-[295px] sm:min-h-[390px] xl:min-h-0 flex flex-col justify-between text-white select-none cursor-default"
                        >
                            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                {selectedGame && (
                                    <>
                                        <span className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl bg-white/12 border border-white/15 backdrop-blur-md text-xs font-black">#{selectedGame.rank}</span>
                                        <span className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl bg-white/12 border border-white/15 backdrop-blur-md text-xs font-bold">{preset}</span>
                                    </>
                                )}
                                <span className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl text-xs font-black backdrop-blur-md ${
                                    bottleneckType === 'balanced'
                                        ? 'bg-emerald-400/20 text-emerald-100 border border-emerald-300/25'
                                        : bottleneckType === 'missing'
                                            ? 'bg-white/12 text-white/80 border border-white/15'
                                            : 'bg-orange-400/20 text-orange-100 border border-orange-300/25'
                                }`}>
                                    {bottleneckLabel}
                                </span>
                            </div>

                            <div className="max-w-5xl">
                                <div className="mb-3 sm:mb-5">
                                    <h2 className="text-[2.35rem] sm:text-6xl lg:text-7xl font-black tracking-tight leading-[0.95]">
                                        {selectedVisual?.displayName || '游戏帧率'}
                                    </h2>
                                    <p className="mt-2 sm:mt-4 text-sm sm:text-lg text-white/62 font-semibold">{measuredOnly ? resolutionLabels[selectedResolution] : selectedVisual?.originalName}</p>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_180px] gap-3 sm:gap-4 max-w-3xl">
                                    <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-white/10 border border-white/15 backdrop-blur-xl p-4 sm:p-6">
                                        <MetricPulse pulseKey={fpsPulseKey} />
                                        <div className="flex items-center justify-between gap-3">
                                            <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-white/86">
                                                <Target size={16} className="text-emerald-300" />
                                                {fpsLabel}
                                            </div>
                                            <span className="px-2.5 py-1 rounded-lg bg-white/12 text-white text-xs font-black">{resolutionLabels[selectedResolution]}</span>
                                        </div>
                                        <div className="mt-2 sm:mt-3 flex items-end gap-2 sm:gap-3">
                                            <AnimatedNumber exact={!!measured} value={finalAvgFps} className="text-5xl sm:text-7xl font-black tracking-tight text-white" />
                                            <div className="pb-2 sm:pb-3 text-lg sm:text-xl font-black text-white/55">FPS</div>
                                        </div>
                                        <p className="mt-2 sm:mt-3 pr-9 sm:pr-0 text-xs sm:text-sm leading-snug sm:leading-relaxed text-white/58">{bottleneckHint}</p>
                                    </div>

                                    <div className="grid grid-cols-2 md:grid-cols-1 gap-2 sm:gap-3">
                                        <div className="relative overflow-hidden rounded-2xl bg-emerald-400/16 border border-emerald-200/20 backdrop-blur-xl p-3 sm:p-4">
                                            <MetricPulse pulseKey={`${fpsPulseKey}-low`} className="rounded-2xl bg-emerald-200/16" />
                                            <div className="text-xs font-black uppercase text-emerald-100/70">1% Low 帧率</div>
                                            <AnimatedNumber exact={!!measured} value={finalLowFps} className="mt-1.5 sm:mt-2 block text-3xl sm:text-4xl font-black text-emerald-100" />
                                            <div className="mt-0.5 sm:mt-1 text-[11px] font-bold text-emerald-100/55">稳定性参考</div>
                                        </div>
                                        <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-xl p-3 sm:p-4">
                                            <div className="text-xs font-black uppercase text-white/45">评级</div>
                                            <motion.div
                                                key={finalTone.label}
                                                initial={{ opacity: 0, y: 4 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                transition={{ duration: 0.22 }}
                                                className="mt-1.5 sm:mt-2 text-base sm:text-lg font-black"
                                            >
                                                {finalTone.label}
                                            </motion.div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </motion.div>

                        <div className="rounded-2xl sm:rounded-3xl bg-white/94 dark:bg-[#11131B]/94 border border-white/80 dark:border-white/10 shadow-2xl backdrop-blur-2xl p-3 sm:p-5 space-y-3 sm:space-y-4 self-start xl:self-stretch">
                            {currentGameDataLoading ? (
                                <LoadingBlock label="正在加载当前游戏数据" />
                            ) : gameDataError ? (
                                <div className="rounded-2xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 p-4 text-sm text-red-600 dark:text-red-300 font-bold">{gameDataError}</div>
                            ) : (
                                <>
                                    <div className="flex items-center justify-between gap-3">
                                        <div>
                                            <div className="hidden sm:block text-xs font-black uppercase tracking-widest text-slate-500 dark:text-slate-300">Benchmark Console</div>
                                            <div className="text-base sm:text-lg font-black text-slate-950 dark:text-white">测帧控制台</div>
                                        </div>
                                        <motion.div
                                            key={`${finalTone.label}-${finalAvgFps ?? 'missing'}`}
                                            initial={{ opacity: 0, y: -4 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ duration: 0.22 }}
                                            className={`px-2.5 py-1 rounded-lg text-xs font-black ${finalTone.bg} ${finalTone.text}`}
                                        >
                                            {finalTone.label}
                                        </motion.div>
                                    </div>

                                    <HardwareSelect label="选择 CPU" icon={Cpu} options={options?.cpus || index.cpus} value={selectedCpuQueryName} onChange={setSelectedCpuQueryName} placeholder="搜索 CPU，例如 9800X3D / i5-14600K" />
                                    <HardwareSelect label="选择显卡" icon={MonitorPlay} options={options?.gpus || index.gpus} value={selectedGpuQueryName} onChange={setSelectedGpuQueryName} placeholder="搜索显卡，例如 RTX 5070 / RX 9070" />
                                    <ResolutionTabs value={selectedResolution} onChange={setSelectedResolution} />
                                    {sourceNote}

                                    {showComponents && <div className="grid grid-cols-2 gap-2 sm:gap-3">
                                        <div className={`relative overflow-hidden rounded-2xl border p-2.5 sm:p-3 ${bottleneckType === 'cpu' ? 'border-orange-300 dark:border-orange-500/40 bg-orange-50 dark:bg-orange-500/10' : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5'}`}>
                                            <MetricPulse pulseKey={cpuPulseKey} className="rounded-2xl bg-indigo-300/12" />
                                            <div className="flex items-center gap-2 text-xs font-black text-slate-900 dark:text-white">
                                                <Cpu size={15} className="text-indigo-500" /> CPU 上限
                                            </div>
                                            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">{selectedCpu?.name || '未选择 CPU'}</div>
                                            <div className="mt-1.5 sm:mt-2 flex items-end justify-between gap-2">
                                                <AnimatedNumber value={cpuAvgFps} className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white" />
                                                <div className="pb-1 text-[10px] font-bold text-slate-400">FPS</div>
                                            </div>
                                            <div className="mt-2 h-1.5 rounded-full bg-slate-200/70 dark:bg-white/10 overflow-hidden">
                                                <div className="h-full rounded-full bg-indigo-500 transition-[width] duration-700 ease-out" style={{ width: `${Math.min(100, ((cpuAvgFps || 0) / maxCapability) * 100)}%` }} />
                                            </div>
                                        </div>

                                        <div className={`relative overflow-hidden rounded-2xl border p-2.5 sm:p-3 ${bottleneckType === 'gpu' ? 'border-orange-300 dark:border-orange-500/40 bg-orange-50 dark:bg-orange-500/10' : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5'}`}>
                                            <MetricPulse pulseKey={gpuPulseKey} className="rounded-2xl bg-emerald-300/12" />
                                            <div className="flex items-center gap-2 text-xs font-black text-slate-900 dark:text-white">
                                                <MonitorPlay size={15} className="text-indigo-500" /> 显卡上限
                                            </div>
                                            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">{selectedGpu?.name || '未选择显卡'}</div>
                                            <div className="mt-1.5 sm:mt-2 flex items-end justify-between gap-2">
                                                <AnimatedNumber value={gpuAvgFps} className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white" />
                                                <div className="pb-1 text-[10px] font-bold text-slate-400">FPS</div>
                                            </div>
                                            <div className="mt-2 h-1.5 rounded-full bg-slate-200/70 dark:bg-white/10 overflow-hidden">
                                                <div className="h-full rounded-full bg-emerald-500 transition-[width] duration-700 ease-out" style={{ width: `${Math.min(100, ((gpuAvgFps || 0) / maxCapability) * 100)}%` }} />
                                            </div>
                                        </div>
                                    </div>}
                                </>
                            )}
                        </div>
                    </div>
                </section>

                <section className="space-y-3 sm:space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 sm:gap-4">
                        <div>
                            <h2 className="text-lg sm:text-2xl font-black tracking-tight text-slate-950 dark:text-white">游戏库</h2>
                            <p className="mt-0.5 sm:mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                                {libraryEstimatesLoading ? '正在刷新当前配置帧率' : `${filteredGames.length} 款游戏 · 当前配置`}
                            </p>
                        </div>
                        <div className="relative w-full lg:w-[420px]">
                            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                value={gameSearch}
                                onChange={(event) => setGameSearch(event.target.value)}
                                placeholder="搜索游戏，例如 赛博朋克 / Valorant / GTA"
                                className="w-full h-11 sm:h-12 rounded-xl sm:rounded-2xl bg-white dark:bg-[#14161F] border border-slate-200 dark:border-white/10 pl-10 pr-3 text-base sm:text-sm font-medium outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 shadow-sm"
                            />
                        </div>
                    </div>

                    {referenceLink}
                    <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-3 sm:gap-4">
                        {filteredGames.map((game) => {
                            const visual = getGameVisual(game);
                            const estimate = cardResult(visual.displayName, game.queryName);
                            const measuredCard = estimate && 'preset' in estimate ? estimate : null;
                            const isActive = game.queryName === selectedGameQueryName;
                            const cardTone = fpsTone(estimate?.avgFps || 0);
                            const estimateLabel = measuredCard ? (limited ? '样本' : '实测') : estimate?.bottleneckType === 'cpu' ? 'CPU' : estimate?.bottleneckType === 'gpu' ? '显卡' : estimate?.bottleneckType === 'balanced' ? '均衡' : '暂无数据';
                            const cardArtworkIsFallback = game.imageKind === 'fallback_cover';

                            return (
                                <button
                                    key={game.queryName}
                                    onClick={() => handleSelectGame(game.queryName)}
                                    className={`group relative h-[178px] sm:h-[260px] rounded-2xl sm:rounded-3xl overflow-hidden border text-left shadow-sm transition-all select-none ${
                                        isActive
                                            ? 'border-indigo-400 shadow-[0_18px_45px_rgba(79,70,229,0.24)]'
                                            : 'border-white dark:border-white/10 hover:-translate-y-0.5 hover:shadow-[0_18px_45px_rgba(15,23,42,0.16)]'
                                    }`}
                                >
                                    <GameInitials name={visual.displayName} rank={game.rank} className="absolute inset-0 text-6xl" />
                                    {visual.coverPath && (
                                        <img
                                            src={visual.coverPath}
                                            alt=""
                                            className={`absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105 ${
                                                cardArtworkIsFallback ? 'scale-125 object-center opacity-75 blur-xl saturate-150 group-hover:scale-[1.32]' : ''
                                            }`}
                                            onError={(event) => { event.currentTarget.style.display = 'none'; }}
                                        />
                                    )}
                                    {cardArtworkIsFallback && visual.coverPath && (
                                        <img
                                            src={visual.coverPath}
                                            alt=""
                                            className="absolute z-[2] left-1/2 top-[43%] h-[74%] max-h-[198px] w-auto max-w-[44%] -translate-x-1/2 -translate-y-1/2 object-contain rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.55)] ring-1 ring-white/20 opacity-95 transition-transform duration-700 group-hover:scale-105"
                                            onError={(event) => { event.currentTarget.style.display = 'none'; }}
                                        />
                                    )}
                                    <div className="absolute z-[1] inset-0 bg-gradient-to-t from-slate-950 via-slate-950/38 to-slate-950/5" />
                                    <div className="absolute z-[3] left-3 sm:left-4 right-3 sm:right-4 top-3 sm:top-4 flex items-start justify-between gap-3">
                                        <span className="px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg sm:rounded-xl bg-black/45 text-white text-[11px] sm:text-xs font-black backdrop-blur-md">#{game.rank}</span>
                                        <span className={`px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-black backdrop-blur-md ${cardTone.bg} ${cardTone.text}`}>
                                            <AnimatedNumber exact={!!measuredCard} value={estimate?.avgFps} /> FPS
                                        </span>
                                    </div>
                                    <div className="absolute z-[3] left-3 sm:left-4 right-3 sm:right-4 bottom-3 sm:bottom-4 text-white">
                                        <div className="flex items-end justify-between gap-3">
                                            <div className="min-w-0">
                                                <h3 className="text-xl sm:text-2xl font-black tracking-tight truncate">{visual.displayName}</h3>
                                                <p className="mt-0.5 sm:mt-1 text-xs sm:text-sm text-white/62 truncate">{game.queryName.startsWith('measured-') ? resolutionLabels[selectedResolution] : visual.originalName}</p>
                                            </div>
                                            <div className="shrink-0 text-right">
                                                <div className="text-[10px] font-black uppercase text-white/45">{measuredCard || game.queryName.startsWith('measured-') ? '来源' : '瓶颈'}</div>
                                                <div className="mt-0.5 sm:mt-1 text-xs sm:text-sm font-black">{estimateLabel}</div>
                                            </div>
                                        </div>
                                        <div className="mt-2 sm:mt-3 flex items-center justify-between gap-2">
                                            <span className="px-2 sm:px-2.5 py-1 rounded-lg bg-white/12 border border-white/10 backdrop-blur-md text-[11px] sm:text-xs font-bold">{measuredCard?.preset || game.preset}</span>
                                            {isActive && <span className="px-2 sm:px-2.5 py-1 rounded-lg bg-indigo-500 text-white text-[11px] sm:text-xs font-black">已选中</span>}
                                        </div>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </section>
            </div>
        </div>
        )}
        </>
    );
};
