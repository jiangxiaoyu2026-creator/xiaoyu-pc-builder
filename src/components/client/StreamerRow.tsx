import React, { useState, useRef, useMemo, useEffect } from 'react';

import { X, Sparkles, RefreshCw, SlidersHorizontal, TrendingUp } from 'lucide-react';
import { BuildEntry, HardwareItem } from '../../types/clientTypes';
import { CATEGORY_MAP } from '../../data/clientData';
import { storage } from '../../services/storage';
import { getIconByCategory } from './Shared';
import { ThemeContext } from './StreamerThemeContext';
import { RogLabRowTrace } from './RogLabVisuals';
import { RadioPartImage } from './RadioPartImage';
import { playClearParticleSound } from './clearParticleSound';
import './midnightRows.css';

export interface StreamerRowHandle {
    simulateType: (text: string) => void;
    simulateArrowDown: () => void;
    simulateEnter: () => void;
    focus: () => void;
    setValue: (val: string) => void;
    closeSuggestions: () => void;
}

const PIXEL_ICON_PATTERNS: Record<string, string[]> = {
    cpu: [
        '10101',
        '01110',
        '11111',
        '01110',
        '10101',
    ],
    mainboard: [
        '11110',
        '10010',
        '11110',
        '10100',
        '11111',
    ],
    gpu: [
        '11110',
        '10011',
        '11110',
        '00100',
        '01110',
    ],
    ram: [
        '11111',
        '10101',
        '11111',
        '01010',
        '01010',
    ],
    disk: [
        '11111',
        '10001',
        '10101',
        '10001',
        '11111',
    ],
    power: [
        '00100',
        '01110',
        '11100',
        '00110',
        '00100',
    ],
    cooling: [
        '00100',
        '10101',
        '01110',
        '10101',
        '00100',
    ],
    fan: [
        '10001',
        '01010',
        '00100',
        '01010',
        '10001',
    ],
    monitor: [
        '11111',
        '10001',
        '10001',
        '11111',
        '00100',
    ],
    case: [
        '11111',
        '10001',
        '10101',
        '10001',
        '11111',
    ],
    default: [
        '01110',
        '10001',
        '10101',
        '10001',
        '01110',
    ],
};

function PixelCategoryIcon({ category }: { category: string }) {
    const pattern = PIXEL_ICON_PATTERNS[category] || PIXEL_ICON_PATTERNS.default;
    return (
        <div className="grid grid-cols-5 gap-[1px] drop-shadow-[2px_2px_0_#050505]" aria-hidden="true">
            {pattern.flatMap((row, y) =>
                row.split('').map((cell, x) => (
                    <span
                        key={`${y}-${x}`}
                        className={`h-[3px] w-[3px] ${cell === '1' ? 'bg-current' : 'bg-transparent'}`}
                    />
                ))
            )}
        </div>
    );
}

const MARIO_CATEGORY_ICON_PATHS: Record<string, string> = {
    cpu: '/assets/icons/game-icons/cpu.svg',
    cooling: '/assets/icons/game-icons/cooling.svg',
    mainboard: '/assets/icons/game-icons/mainboard.svg',
    ram: '/assets/icons/game-icons/ram.svg',
    disk: '/assets/icons/game-icons/disk.svg',
    gpu: '/assets/icons/game-icons/gpu.svg',
    power: '/assets/icons/game-icons/power.svg',
    case: '/assets/icons/game-icons/case.svg',
    fan: '/assets/icons/game-icons/fan.svg',
    monitor: '/assets/icons/game-icons/monitor.svg',
    mouse: '/assets/icons/game-icons/mouse.svg',
    keyboard: '/assets/icons/game-icons/keyboard.svg',
    accessory: '/assets/icons/game-icons/accessory.svg',
};

function MarioCategoryIcon({ category }: { category: string }) {
    return (
        <img
            aria-hidden="true"
            alt=""
            src={MARIO_CATEGORY_ICON_PATHS[category] || MARIO_CATEGORY_ICON_PATHS.accessory}
            className="h-5 w-5 object-contain"
        />
    );
}

const ROG_CATEGORY_CODES: Record<string, string> = {
    cpu: 'CORE',
    cooling: 'RYUJIN',
    mainboard: 'CROSSHAIR',
    ram: 'DDR5',
    disk: 'M.2',
    gpu: 'ASTRAL',
    power: 'THOR',
    case: 'GR20',
    fan: 'Q-FAN',
    monitor: 'SWIFT',
    mouse: 'HARPE',
    keyboard: 'AZOTH',
    accessory: 'SLASH',
};

// Some catalog imports include the manufacturer's name in the model itself.
function radioModelName(item: HardwareItem) {
    const brand = item.brand?.trim();
    const model = item.model.trim();
    if (!brand) return model;

    const literalBrand = brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    const boundary = /[a-z]$/i.test(brand) ? '(?![a-z])' : '';
    return model.replace(new RegExp(`^${literalBrand}${boundary}[\\s:：_–—-]*`, 'i'), '');
}

function rowItemName(item: HardwareItem, radio: boolean) {
    if (!radio) return `${item.brand} ${item.model}`;
    return [item.brand?.trim(), radioModelName(item)].filter(Boolean).join(' ');
}

type ClearParticle = {
    x: number; y: number; dx: number; dy: number; size: number; delay: number; brand: boolean;
};

function makeClearParticles(text: string, width: number | undefined, fontSize: number, reserved: number, brand: string): ClearParticle[] {
    const estimate = (value: string) => Array.from(value).reduce((total, character) =>
        total + fontSize * ((character.codePointAt(0) ?? 0) > 255 ? 1 : .56), 0);
    const textWidth = Math.max(12, Math.min(estimate(text), width == null ? estimate(text) : Math.max(12, width - reserved)));
    const brandWidth = estimate(brand);
    const count = Math.min(24, Math.max(10, Math.round(textWidth / 11)));
    return Array.from({ length: count }, (_, index) => {
        const x = Math.round((index + .4) / count * textWidth);
        const rising = index % 2 === 0;
        return {
            x,
            y: 34 + (index * 17 % 33),
            dx: (index * 13 % 25) - 12,
            dy: (rising ? -1 : 1) * (7 + index * 7 % 13),
            size: 2 + index * 7 % 3,
            delay: index * 5 % 21,
            brand: x < brandWidth,
        };
    });
}

interface StreamerRowProps {
    entry: BuildEntry;
    index: number;
    onUpdate: (id: string, data: Partial<BuildEntry>) => void;
    onEnter: () => void;
    onPrev: () => void;
    onPreview: (image: string) => void;
    onOpenPicker?: (entry: BuildEntry, anchorElement: HTMLElement) => void;
    onOpenMarket?: (title: string, trigger: HTMLButtonElement) => void;
}

export const StreamerRow = React.forwardRef<StreamerRowHandle, StreamerRowProps>(({ entry, index, onUpdate, onEnter, onPrev, onPreview, onOpenPicker, onOpenMarket }, ref) => {
    const { theme, isLiveMode, liveStyle, liveStyleConfig } = React.useContext(ThemeContext);
    const isMarioLiveStyle = liveStyle === 'pixel';
    const isGundamLiveStyle = liveStyle === 'gundam';
    const isMessiLiveStyle = isLiveMode && liveStyle === 'pure';
    const isRogLiveStyle = liveStyle === 'pink';
    const isPixelLiveStyle = liveStyle.startsWith('pixel') && liveStyle !== 'pixel';
    const isSoftLightLiveStyle = liveStyleConfig.surface === 'light' && liveStyleConfig.frameTreatment === 'soft';
    const isRadio = isLiveMode && liveStyle === 'sunsetCoast';
    const isVioletLiveStyle = isLiveMode && liveStyle === 'violet';
    const selectedName = entry.item ? rowItemName(entry.item, isRadio) : entry.customName || '';
    const marketTitle = onOpenMarket && entry.item ? rowItemName(entry.item, true) : '';
    const [query, setQuery] = useState(selectedName);
    const [clearingModel, setClearingModel] = useState<{
        query: string; item: HardwareItem | null; radioBrand?: string; width?: number; themeKey: string; particles: ClearParticle[];
    } | null>(null);
    const clearTimerRef = useRef<number | null>(null);
    const clearThemeKey = `${isLiveMode}:${liveStyle}`;
    const cancelClearAnimation = React.useCallback(() => {
        if (clearTimerRef.current !== null) {
            window.clearTimeout(clearTimerRef.current);
            clearTimerRef.current = null;
            setClearingModel(null);
        }
    }, []);
    const [isModelInputFocused, setIsModelInputFocused] = useState(false);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [highlightIndex, setHighlightIndex] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);
    const qtyRef = useRef<HTMLInputElement>(null);
    const priceRef = useRef<HTMLInputElement>(null);

    const [hardwareList, setHardwareList] = useState<HardwareItem[]>([]);
    const suggestionsRef = useRef<HTMLDivElement>(null);

    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        const invalidate = () => setHardwareList([]);
        window.addEventListener('xiaoyu-storage-update', invalidate);
        return () => window.removeEventListener('xiaoyu-storage-update', invalidate);
    }, []);

    const loadCategoryProducts = async () => {
        if (hardwareList.length > 0 || isLoading) return;
        setIsLoading(true);
        try {
            const res = await storage.getCatalog(false, entry.category);
            setHardwareList(res.items);
        } catch (error) {
            console.error("Failed to load products for category:", entry.category, error);
        } finally {
            setIsLoading(false);
        }
    };

    // Auto-scroll suggestions list when highlightIndex changes
    useEffect(() => {
        if (showSuggestions && suggestionsRef.current) {
            const container = suggestionsRef.current;
            const highlightedItem = container.children[highlightIndex] as HTMLElement;
            if (highlightedItem) {
                // Ensure the item is visible within the container
                const containerTop = container.scrollTop;
                const containerBottom = containerTop + container.clientHeight;
                const itemTop = highlightedItem.offsetTop;
                const itemBottom = itemTop + highlightedItem.clientHeight;

                if (itemTop < containerTop) {
                    container.scrollTop = itemTop;
                } else if (itemBottom > containerBottom) {
                    container.scrollTop = itemBottom - container.clientHeight;
                }
            }
        }
    }, [highlightIndex, showSuggestions]);

    const suggestions = useMemo(() => {
        const searchStr = query.toLowerCase().trim();
        const searchTerms = searchStr ? searchStr.split(/\s+/) : [];

        const filtered = hardwareList.filter(item => {
            if (item.category !== entry.category) return false;
            if (!searchStr) return true;
            const searchableText = `${item.brand} ${item.model} ${CATEGORY_MAP[item.category] || item.category}`.toLowerCase();
            return searchTerms.every(term => searchableText.includes(term));
        });

        // 复合排序逻辑
        return filtered.sort((a, b) => {
            // 1. 价格为 0 的排在最后
            if (a.price === 0 && b.price !== 0) return 1;
            if (a.price !== 0 && b.price === 0) return -1;

            // 2. 推荐或折扣置顶
            const aIsSpecial = a.isRecommended || a.isDiscount;
            const bIsSpecial = b.isRecommended || b.isDiscount;
            if (aIsSpecial && !bIsSpecial) return -1;
            if (!aIsSpecial && bIsSpecial) return 1;

            // 3. 价格从低到高
            return a.price - b.price;
        });
    }, [query, entry.category, hardwareList]);

    useEffect(() => {
        setQuery(selectedName);
        if (selectedName) cancelClearAnimation();
        if (isVioletLiveStyle && entry.item && !entry.customName) setIsModelInputFocused(false);
    }, [entry.item, entry.customName, selectedName, cancelClearAnimation, isVioletLiveStyle]);

    useEffect(cancelClearAnimation, [clearThemeKey, cancelClearAnimation]);

    useEffect(() => () => {
        if (clearTimerRef.current !== null) window.clearTimeout(clearTimerRef.current);
    }, []);

    const selectItem = (item: HardwareItem) => {
        cancelClearAnimation();
        onUpdate(entry.id, { item, customPrice: undefined, customName: undefined });
        setQuery(rowItemName(item, isRadio));
        if (isVioletLiveStyle) setIsModelInputFocused(false);
        setShowSuggestions(false);
        // Stay on current row — don't call onEnter()
    };

    const handleCustomInput = (val: string) => {
        cancelClearAnimation();
        if (isVioletLiveStyle) setIsModelInputFocused(true);
        setQuery(val);
        onUpdate(entry.id, { customName: val, item: null });
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        const dropdownOpen = showSuggestions && query.trim().length > 0 && suggestions.length > 0;
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (dropdownOpen) {
                if (highlightIndex < suggestions.length - 1) {
                    setHighlightIndex(prev => prev + 1);
                } else {
                    setShowSuggestions(false);
                    onEnter();
                }
            }
            else { onEnter(); } // Move to next row
        }
        else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (dropdownOpen) {
                if (highlightIndex > 0) {
                    setHighlightIndex(prev => prev - 1);
                } else {
                    setShowSuggestions(false);
                    onPrev();
                }
            }
            else { onPrev(); } // Move to prev row
        }
        else if (e.key === 'Enter') {
            e.preventDefault();
            if (dropdownOpen) {
                selectItem(suggestions[highlightIndex]);
            } else {
                onEnter();
            }
        } else if (e.key === 'Tab') {
            e.preventDefault();
            if (qtyRef.current && !entry.isLockedQty) {
                qtyRef.current.focus();
                qtyRef.current.select();
            } else {
                priceRef.current?.focus();
                priceRef.current?.select();
            }
        } else if (e.key === 'ArrowRight') {
            const target = e.target as HTMLInputElement;
            if (target.selectionStart === target.value.length && target.selectionEnd === target.value.length) {
                e.preventDefault();
                if (qtyRef.current && !entry.isLockedQty) {
                    qtyRef.current.focus();
                    qtyRef.current.select();
                } else {
                    priceRef.current?.focus();
                    priceRef.current?.select();
                }
            }
        }
    };

    const handlePriceKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === 'Tab') {
            e.preventDefault();
            // From price field, move to next row
            onEnter();
        } else if (e.key === 'ArrowLeft') {
            const target = e.target as HTMLInputElement;
            if (target.selectionStart === 0 && target.selectionEnd === 0) {
                e.preventDefault();
                if (qtyRef.current && !entry.isLockedQty) {
                    qtyRef.current.focus();
                    qtyRef.current.select();
                } else {
                    inputRef.current?.focus();
                    setTimeout(() => {
                        if (inputRef.current) {
                            const len = inputRef.current.value.length;
                            inputRef.current.setSelectionRange(len, len);
                        }
                    }, 0);
                }
            }
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            onPrev();
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            onEnter();
        }
    };

    const handleQtyKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === 'Tab') {
            e.preventDefault();
            priceRef.current?.focus();
            priceRef.current?.select();
        } else if (e.key === 'ArrowRight') {
            const target = e.target as HTMLInputElement;
            if (target.selectionStart === target.value.length && target.selectionEnd === target.value.length) {
                e.preventDefault();
                priceRef.current?.focus();
                priceRef.current?.select();
            }
        } else if (e.key === 'ArrowLeft') {
            const target = e.target as HTMLInputElement;
            if (target.selectionStart === 0 && target.selectionEnd === 0) {
                e.preventDefault();
                inputRef.current?.focus();
                setTimeout(() => {
                    if (inputRef.current) {
                        const len = inputRef.current.value.length;
                        inputRef.current.setSelectionRange(len, len);
                    }
                }, 0);
            }
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            onUpdate(entry.id, { quantity: entry.quantity + 1 });
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            onUpdate(entry.id, { quantity: Math.max(1, entry.quantity - 1) });
        }
    };

    // Imperative Handle for AI Simulation
    React.useImperativeHandle(ref, () => ({
        focus: () => {
            inputRef.current?.focus();
            inputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        },
        setValue: (val: string) => {
            cancelClearAnimation();
            setQuery(val);
            setShowSuggestions(true);
        },
        simulateType: (text: string) => {
            cancelClearAnimation();
            setQuery(text);
            setShowSuggestions(true);
            setHighlightIndex(0);
        },
        simulateArrowDown: () => {
            setHighlightIndex(prev => {
                const next = Math.min(prev + 1, suggestions.length - 1);
                // Auto-scroll logic if needed could go here
                return next;
            });
        },
        simulateEnter: () => {
            if (suggestions.length > 0) {
                selectItem(suggestions[highlightIndex]);
            } else {
                onEnter();
            }
        },
        closeSuggestions: () => {
            setShowSuggestions(false);
        }
    }));

    const handlePriceChange = (newPrice: string) => {
        const num = parseInt(newPrice);
        if (!isNaN(num)) onUpdate(entry.id, { customPrice: num });
        else onUpdate(entry.id, { customPrice: 0 });
    };

    const displayPrice = entry.customPrice ?? entry.item?.price ?? 0;
    const radioBrand = isRadio && entry.item && !entry.customName && !isModelInputFocused && query === selectedName
        ? entry.item.brand?.trim() : '';
    // The previous name is purely visual: the actual build and search value are already empty.
    const clearingVisual = !selectedName && !query && !isModelInputFocused && clearingModel?.themeKey === clearThemeKey ? clearingModel : null;
    const visualItem = clearingVisual ? clearingVisual.item : entry.item;
    const visualQuery = clearingVisual?.query ?? query;
    const visualRadioBrand = clearingVisual ? clearingVisual.radioBrand : radioBrand;
    const visualVioletBrand = isVioletLiveStyle && visualItem && !entry.customName && !isModelInputFocused
        && visualQuery === rowItemName(visualItem, false) ? visualItem.brand?.trim() : '';
    const hasRowContent = Boolean(entry.item || entry.customName || entry.customPrice || entry.quantity > 1);
    const hasVisualContent = hasRowContent || Boolean(clearingVisual);

    const CATEGORY_STYLES: Record<string, { bg: string, text: string }> = {
        cpu: { bg: theme.bgLight, text: theme.primary },
        gpu: { bg: theme.bgLight, text: theme.primary },
        mainboard: { bg: theme.bgLight, text: theme.primary },
        ram: { bg: theme.bgLight, text: theme.primary },
        disk: { bg: theme.bgLight, text: theme.primary },
        power: { bg: theme.bgLight, text: theme.primary },
        cooling: { bg: theme.bgLight, text: theme.primary },
        case: { bg: theme.bgLight, text: theme.primary },
        monitor: { bg: theme.bgLight, text: theme.primary },
        mouse: { bg: theme.bgLight, text: theme.primary },
        keyboard: { bg: theme.bgLight, text: theme.primary },
        fan: { bg: theme.bgLight, text: theme.primary },
        accessory: { bg: theme.bgLight, text: theme.primary },
        default: { bg: theme.bgLight, text: theme.primary }
    };

    const style = CATEGORY_STYLES[entry.category] || CATEGORY_STYLES.default;
    const canEditQuantity = !entry.isLockedQty || ['ram', 'disk', 'fan'].includes(entry.category);
    const clearEntry = (e: React.MouseEvent<HTMLButtonElement>) => {
        e.preventDefault();
        e.stopPropagation();
        cancelClearAnimation();

        const animateClear = Boolean(query) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (animateClear) {
            const width = inputRef.current?.offsetWidth;
            const fontSize = isVioletLiveStyle ? 18 : isRadio ? 16 : isMarioLiveStyle || !isLiveMode ? 15 : 20;
            const reserved = isVioletLiveStyle ? 52 : isLiveMode ? 64 : 0;
            const brand = isVioletLiveStyle ? entry.item?.brand?.trim() || '' : '';
            setClearingModel({ query, item: entry.item, radioBrand, width, themeKey: clearThemeKey,
                particles: makeClearParticles(query, width, fontSize, reserved, brand) });
            clearTimerRef.current = window.setTimeout(() => {
                setClearingModel(null);
                clearTimerRef.current = null;
            }, 340);
        } else {
            setClearingModel(null);
        }

        setQuery('');
        setShowSuggestions(false);
        onUpdate(entry.id, { item: null, customPrice: undefined, customName: undefined, quantity: 1 });
        if (animateClear) playClearParticleSound();
    };
    const openPicker = (e: React.MouseEvent<HTMLButtonElement>) => {
        e.preventDefault();
        e.stopPropagation();
        if (!inputRef.current || !onOpenPicker) return;
        setShowSuggestions(false);
        onOpenPicker(entry, inputRef.current);
    };

    return (
        <div
            className={`grid ${isLiveMode ? `${isVioletLiveStyle ? 'grid-cols-[64px_minmax(0,1fr)_44px_76px] px-2' : 'grid-cols-[72px_minmax(0,1fr)_44px_76px] px-3'} h-full py-0` : 'grid-cols-[68px_minmax(0,1fr)_56px_64px_18px] px-3 py-2'}  ${isVioletLiveStyle ? 'gap-1' : 'gap-2'} items-center group transition-colors relative ${showSuggestions ? 'z-[100]' : ''} ${isMarioLiveStyle ? 'live-mario-hardware-row' : ''} ${isGundamLiveStyle ? 'live-gundam-hardware-row' : ''} ${isMessiLiveStyle ? 'live-messi-hardware-row' : ''} ${isRogLiveStyle ? 'live-rog-hardware-row' : ''} ${isLiveMode ? 'bg-transparent hover:bg-white/[0.04] transition-colors' : (entry.item ? `${theme.bgLight} dark:bg-opacity-20` : 'hover:bg-slate-50 dark:hover:bg-slate-800/50')}`}
            data-rog-index={isRogLiveStyle ? String(index + 1).padStart(2, '0') : undefined}
            data-rog-variant={isRogLiveStyle ? ['a', 'b', 'c'][index % 3] : undefined}
        >
            {isRogLiveStyle && <RogLabRowTrace />}
            {isRadio ? (
                <RadioPartImage key={entry.item?.id} category={entry.category} name={selectedName}
                    item={entry.customName ? null : entry.item} />
            ) : <div className={`flex items-center ${isVioletLiveStyle ? 'gap-1' : 'gap-1.5'} font-bold whitespace-nowrap ${isLiveMode ? 'text-[14px]' : 'text-[13px]'} transition-all ${isLiveMode ? liveStyleConfig.categoryText : theme.primary} ${isRogLiveStyle ? 'live-rog-category-module' : ''}`}>
                {!isGundamLiveStyle && <div
                    className={`live-hardware-category-icon ${isGundamLiveStyle ? 'live-gundam-category-icon' : ''} ${isMessiLiveStyle ? 'live-messi-category-icon' : ''} ${isRogLiveStyle ? 'live-rog-category-icon' : ''} ${isLiveMode ? `${isVioletLiveStyle ? 'w-7 h-7' : 'w-8 h-8'} ${isPixelLiveStyle ? `rounded-none border-2 ${liveStyleConfig.stampBorder} ${liveStyleConfig.panelBg} shadow-[2px_2px_0_#050505]` : 'rounded-lg'}` : 'w-7 h-7 rounded-lg'} flex items-center justify-center transition-all shadow-sm overflow-hidden relative group/icon ${entry.item?.image ? 'cursor-zoom-in hover:scale-110 hover:shadow-md' : ''} ${entry.item ? (isLiveMode ? liveStyleConfig.accentText + (isPixelLiveStyle ? '' : ' bg-white/[0.06] border border-white/10') : `bg-gradient-to-br ${theme.gradient} text-white shadow-md`) : (isLiveMode ? liveStyleConfig.mutedText + (isPixelLiveStyle ? '' : ' bg-white/[0.04]') : `${style.bg} ${style.text}`)} ${!entry.item && !isLiveMode && 'group-hover:bg-white dark:group-hover:bg-slate-800 group-hover:shadow-md'}`}
                    onClick={() => entry.item?.image && onPreview(entry.item.image)}
                >
                    {isLiveMode && liveStyle === 'pixel'
                        ? <MarioCategoryIcon category={entry.category} />
                        : isLiveMode && isPixelLiveStyle
                            ? <PixelCategoryIcon category={entry.category} />
                            : getIconByCategory(entry.category)}
                    {isRogLiveStyle && <span className="live-rog-icon-slash" aria-hidden="true" />}
                </div>
                }
                <span className={`${isMarioLiveStyle ? 'live-mario-category-label' : ''} ${isGundamLiveStyle ? 'live-gundam-category-label' : ''} ${isMessiLiveStyle ? 'live-messi-category-label' : ''} ${isRogLiveStyle ? 'live-rog-category-label' : ''}`}>
                    <span>{CATEGORY_MAP[entry.category]}</span>
                    {isRogLiveStyle && <small>{ROG_CATEGORY_CODES[entry.category] || 'ROG'}</small>}
                </span>
            </div>}

            <div className="min-w-0" data-live-model-with-market={onOpenMarket && !isVioletLiveStyle ? true : undefined}>
                <div data-model-clearing={clearingVisual ? true : undefined} className={`relative min-w-0 ${isVioletLiveStyle ? 'live-violet-model-field' : ''} ${isRadio ? 'live-radio-model-field' : ''} ${isMarioLiveStyle ? 'live-mario-model-field' : ''} ${isGundamLiveStyle ? 'live-gundam-model-field' : ''} ${isRogLiveStyle ? 'live-rog-model-chamber' : ''}`}>
                    <input ref={inputRef} type="text" data-radio-readout={visualRadioBrand ? true : undefined} data-violet-readout={visualVioletBrand ? true : undefined} style={{ maxWidth: clearingVisual?.width }} className={`w-full bg-transparent border-none p-0 ${isLiveMode ? liveStyleConfig.modelText + (isMarioLiveStyle ? ' text-[15px]' : isVioletLiveStyle ? ' text-[18px]' : ' text-[20px]') : 'text-slate-800 dark:text-slate-200 text-[15px]'} font-semibold tracking-wide ${isLiveMode ? 'placeholder-white/20' : 'placeholder-slate-300 dark:placeholder-slate-600'} focus:ring-0 focus:outline-none ${isLiveMode ? (hasVisualContent ? (isVioletLiveStyle ? 'pr-[52px]' : 'pr-16') : (isVioletLiveStyle ? 'pr-7' : 'pr-8')) : (visualItem ? 'pr-14' : '')} ${isMarioLiveStyle ? `live-mario-model-input ${visualItem && !isModelInputFocused ? 'is-visualized' : ''}` : ''}`} placeholder={isLiveMode ? `${CATEGORY_MAP[entry.category]}...` : (entry.category === 'accessory' ? "输入配件名称..." : `输入/搜索 ${CATEGORY_MAP[entry.category]}...`)} value={visualQuery} onChange={e => { handleCustomInput(e.target.value); setShowSuggestions(true); setHighlightIndex(0); }} onPointerDown={() => { if (isVioletLiveStyle && !isModelInputFocused && document.activeElement === inputRef.current) { cancelClearAnimation(); setIsModelInputFocused(true); setShowSuggestions(true); loadCategoryProducts(); } }} onFocus={() => { cancelClearAnimation(); setIsModelInputFocused(true); setShowSuggestions(true); loadCategoryProducts(); }} onBlur={() => { setIsModelInputFocused(false); setTimeout(() => setShowSuggestions(false), 200); }} onKeyDown={handleKeyDown} />
                    {visualVioletBrand && visualItem && (
                        <div className="live-violet-model-readout"
                            style={{ maxWidth: clearingVisual?.width == null ? undefined : Math.max(0, clearingVisual.width - 28) }} aria-hidden="true">
                            <span className="live-violet-model-brand">{visualVioletBrand}</span>{' '}
                            <span>{visualItem.model}</span>
                        </div>
                    )}
                    {visualRadioBrand && visualItem && (
                        <div className="live-radio-model-readout" style={{ maxWidth: clearingVisual?.width }} aria-hidden="true">
                            <span className="live-radio-brand">{visualRadioBrand}</span>{' '}
                            <span className="live-radio-model-name">{radioModelName(visualItem)}</span>
                        </div>
                    )}
                    {isMarioLiveStyle && visualItem && !isModelInputFocused && (
                        <div className={`live-mario-model-display ${hasVisualContent ? 'has-actions' : ''}`} style={{ maxWidth: clearingVisual?.width }} aria-hidden="true">
                            <span className="live-mario-model-brand">{visualItem.brand}</span>
                            <span className="live-mario-model-name">{visualItem.model}</span>
                        </div>
                    )}
                    {clearingVisual && (
                        <div className={`streamer-clear-particles ${isLiveMode ? liveStyleConfig.modelText : 'text-slate-700 dark:text-slate-200'}`} aria-hidden="true">
                            {clearingVisual.particles.map((particle, particleIndex) => (
                                <span key={particleIndex} className="streamer-clear-particle" style={{
                                    left: particle.x,
                                    top: particle.y + '%',
                                    width: particle.size,
                                    height: particle.size,
                                    color: particle.brand ? 'var(--violet-brand-ink)' : undefined,
                                    '--particle-dx': particle.dx + 'px',
                                    '--particle-dy': particle.dy + 'px',
                                    '--particle-delay': particle.delay + 'ms',
                                } as React.CSSProperties} />
                            ))}
                        </div>
                    )}
                    {isLiveMode && onOpenPicker && (
                        <button
                            type="button"
                            onClick={openPicker}
                            className={`absolute ${hasRowContent ? (isVioletLiveStyle ? 'right-6' : 'right-7') : 'right-0'} top-1/2 -translate-y-1/2 ${liveStyleConfig.accentText} ${isVioletLiveStyle ? 'w-6 h-6' : 'w-7 h-7'} rounded-md hover:bg-white/10 hover:brightness-125 flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all`}
                            title={`筛选${CATEGORY_MAP[entry.category]}`}
                        >
                            {isGundamLiveStyle ? '选' : <SlidersHorizontal size={16} />}
                        </button>
                    )}
                    {isLiveMode && hasRowContent && (
                        <button
                            type="button"
                            onClick={clearEntry}
                            className={`absolute right-0 top-1/2 -translate-y-1/2 ${liveStyleConfig.mutedText} hover:text-red-400 ${isVioletLiveStyle ? 'w-6 h-6' : 'w-7 h-7'} rounded-md hover:bg-white/10 flex items-center justify-center opacity-70 group-hover:opacity-100 focus:opacity-100 transition-all`}
                            title="清空这一行"
                        >
                            {isGundamLiveStyle ? '清' : <X size={18} />}
                        </button>
                    )}
                    {entry.item && !isLiveMode && (
                        <div className="absolute right-0 top-1/2 -translate-y-1/2 flex items-center gap-1 pointer-events-none">
                            {entry.item.isRecommended && <span className="bg-orange-50 dark:bg-orange-500/20 text-orange-500 dark:text-orange-400 text-[9px] px-1 py-0.5 rounded-md font-bold border border-orange-100 dark:border-orange-500/30 flex items-center gap-0.5 whitespace-nowrap"><Sparkles size={10} /> 推荐</span>}
                            {entry.item.isDiscount && <span className="bg-rose-50 dark:bg-rose-500/20 text-rose-500 dark:text-rose-400 text-[9px] px-1 py-0.5 rounded-md font-bold border border-rose-100 dark:border-rose-500/30 whitespace-nowrap">特惠</span>}
                        </div>
                    )}
                    {showSuggestions && query.trim().length > 0 && (
                        <div ref={suggestionsRef} className={`absolute ${index >= 6 ? 'bottom-full mb-2' : 'top-full mt-2'} left-0 right-0 ${isLiveMode ? `${isPixelLiveStyle ? `${liveStyleConfig.panelBg} ${liveStyleConfig.stampBorder} shadow-[5px_5px_0_#050505]` : isSoftLightLiveStyle ? `${liveStyleConfig.panelBg} ${liveStyleConfig.stampBorder} shadow-slate-900/15` : 'bg-gray-900 border-gray-700 shadow-black/50'}` : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700'} shadow-2xl ${isPixelLiveStyle && isLiveMode ? 'rounded-none border-2' : 'rounded-xl border'} z-[999] overflow-hidden max-h-[300px] overflow-y-auto`}>
                            {isLoading && <div className={`px-4 py-3 ${isLiveMode ? 'text-[14px] text-gray-400' : 'text-xs text-slate-400'} text-center flex items-center justify-center gap-2`}><RefreshCw size={12} className="animate-spin" /> 正在加载产品库...</div>}
                            {!isLoading && suggestions.map((item, idx) => (
                                <div key={item.id} className={`px-4 ${isLiveMode ? 'py-2.5 text-[15px]' : 'py-2 text-sm'} flex justify-between cursor-pointer ${idx === highlightIndex ? (isLiveMode ? (isPixelLiveStyle ? `${liveStyleConfig.glowBg} text-gray-950` : isSoftLightLiveStyle ? `${liveStyleConfig.glowBg} text-white` : 'bg-gray-800 text-white') : `${theme.bgLight} ${theme.primary} transition-colors`) : (isLiveMode ? (isPixelLiveStyle ? `${liveStyleConfig.modelText} hover:brightness-110` : isSoftLightLiveStyle ? `${liveStyleConfig.modelText} hover:bg-black/[0.04]` : 'text-gray-300 hover:bg-gray-800') : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50')}`} onMouseDown={() => selectItem(item)}>
                                    <span className="flex items-center">
                                        {rowItemName(item, isRadio)}
                                        {item.isRecommended && <span className={`ml-1.5 ${isLiveMode ? 'bg-orange-500/20 text-orange-400 border-orange-500/30' : 'bg-orange-50 dark:bg-orange-500/20 text-orange-500 dark:text-orange-400 border-orange-100 dark:border-orange-500/30'} text-[9px] px-1 py-0.5 rounded-md font-bold border shrink-0 scale-90 origin-left flex items-center gap-0.5`}><Sparkles size={10} /> 推荐</span>}
                                        {item.isDiscount && <span className={`ml-1.5 ${isLiveMode ? 'bg-rose-500/20 text-rose-400 border-rose-500/30' : 'bg-rose-50 dark:bg-rose-500/20 text-rose-500 dark:text-rose-400 border-rose-100 dark:border-rose-500/30'} text-[9px] px-1 py-0.5 rounded-md font-bold border shrink-0 scale-90 origin-left`}>特惠</span>}
                                    </span>
                                    <span className={`font-bold ${isLiveMode ? liveStyleConfig.priceText : ''}`}>¥{item.price}</span>
                                </div>
                            ))}
                            {!isLoading && suggestions.length === 0 && <div className={`px-4 py-3 ${isLiveMode ? 'text-[14px] text-gray-500' : 'text-xs text-slate-400'} text-center`}>未找到匹配项</div>}
                        </div>
                    )}
                </div>
                {onOpenMarket && !isVioletLiveStyle && (
                    <button type="button" className={`live-market-button ${isRadio ? 'live-radio-market-button' : liveStyleConfig.modelText}`} aria-haspopup="dialog" aria-label={`${marketTitle}的价格行情`}
                        onClick={event => { setShowSuggestions(false); onOpenMarket(marketTitle, event.currentTarget); }}>
                        <TrendingUp size={13} aria-hidden="true" />行情
                    </button>
                )}
            </div>

            <div className={`flex justify-center ${isRogLiveStyle ? 'live-rog-quantity-module' : ''}`}>
                {entry.category === 'accessory' ? null : (
                    !canEditQuantity ? <span className={`${isLiveMode ? liveStyleConfig.mutedText + ' text-sm' : 'text-slate-400 text-sm'}`}>×{entry.quantity}</span> : (
                        <div className={`flex items-center ${isPixelLiveStyle && isLiveMode ? `rounded-none border-2 ${liveStyleConfig.panelBg} ${liveStyleConfig.stampBorder} shadow-[2px_2px_0_#050505]` : 'rounded border'} ${isLiveMode ? `${isPixelLiveStyle ? '' : 'bg-white/5 border-white/10'}` : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'}`}>
                            <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); onUpdate(entry.id, { quantity: Math.max(1, entry.quantity - 1) }); }} className={`${isLiveMode ? liveStyleConfig.mutedText + (isVioletLiveStyle ? ' hover:text-white text-sm w-[11px] py-0 px-0 shrink-0' : ' hover:text-white text-sm px-1') : `text-slate-400 dark:text-slate-500 hover:${theme.primary} px-0.5`} transition-colors`}>-</button>
                            <input 
                                ref={qtyRef}
                                type="text"
                                inputMode="numeric"
                                className={`${isLiveMode ? (isVioletLiveStyle ? 'w-5 shrink-0 ' : 'w-7 ') + 'text-[16px] font-black ' + liveStyleConfig.modelText + ' focus:bg-white/10' : 'w-5 text-[13px] dark:text-slate-200 focus:bg-slate-100 dark:focus:bg-slate-700/50'} text-center bg-transparent border-none p-0 focus:ring-0 [-moz-appearance:_textfield] [&::-webkit-outer-spin-button]:m-0 [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:m-0 [&::-webkit-inner-spin-button]:appearance-none rounded`}
                                value={entry.quantity || ''} 
                                onChange={(e) => {
                                    const valStr = e.target.value.replace(/\D/g, '');
                                    if (valStr === '') {
                                        onUpdate(entry.id, { quantity: 1 });
                                        return;
                                    }
                                    const val = parseInt(valStr);
                                    if (!isNaN(val) && val > 0) onUpdate(entry.id, { quantity: val });
                                }} 
                                onKeyDown={handleQtyKeyDown}
                            />
                            <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); onUpdate(entry.id, { quantity: entry.quantity + 1 }); }} className={`${isLiveMode ? liveStyleConfig.mutedText + (isVioletLiveStyle ? ' hover:text-white text-sm w-[11px] py-0 px-0 shrink-0' : ' hover:text-white text-sm px-1') : `text-slate-400 dark:text-slate-500 hover:${theme.primary} px-0.5`} transition-colors`}>+</button>
                        </div>
                    )
                )}
            </div>

            <div className={`flex flex-col items-end justify-center leading-none ${isRogLiveStyle ? 'live-rog-price-module' : ''}`}>
                <div className={`flex items-center ${isVioletLiveStyle ? 'gap-0.5' : 'gap-1'} justify-end`}>
                    {isVioletLiveStyle && onOpenMarket ? (
                        <button type="button" className="live-violet-market-trigger" aria-haspopup="dialog"
                            aria-label={`${marketTitle}的价格行情`} title="查看行情"
                            onClick={event => { setShowSuggestions(false); onOpenMarket(marketTitle, event.currentTarget); }}>
                            <TrendingUp size={13} aria-hidden="true" />
                            <span aria-hidden="true">¥</span>
                        </button>
                    ) : <span className={`${isLiveMode ? liveStyleConfig.priceText + ' opacity-60' : 'text-slate-300 dark:text-slate-600'} text-sm`}>¥</span>}
                    <input ref={priceRef} type="text" className={`${isLiveMode ? 'w-[58px] text-[20px] font-black' : 'w-12 text-[14px]'} text-right bg-transparent border-b border-dashed border-transparent hover:border-slate-300 dark:hover:border-slate-600 focus:border-transparent ${theme.ring} focus:outline-none transition-colors ${isLiveMode ? liveStyleConfig.priceText : (entry.customPrice ? 'text-amber-600 font-bold' : 'text-slate-700 dark:text-slate-300')} ${isMarioLiveStyle ? 'live-mario-row-price' : ''}`} value={displayPrice} onChange={(e) => handlePriceChange(e.target.value)} onFocus={(e) => e.target.select()} onKeyDown={handlePriceKeyDown} />
                </div>
            </div>

            {!isLiveMode && (
            <div className="flex justify-end">
                {hasRowContent && (
                    <button
                        type="button"
                        onClick={clearEntry}
                        className="text-slate-300 dark:text-slate-600 hover:text-red-500 dark:hover:text-red-400 flex items-center justify-center transition-colors"
                        title="清空这一行"
                    >
                        <X size={14} />
                    </button>
                )}
            </div>
            )}
        </div>
    );
});
