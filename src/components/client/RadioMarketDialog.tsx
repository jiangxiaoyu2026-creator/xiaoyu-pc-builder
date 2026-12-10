import { useContext, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { CATEGORY_MAP } from '../../data/clientData';
import type { HardwareItem } from '../../types/clientTypes';
import { RadioProductHistory } from './RadioProductHistory';
import { radioMarketSpecs } from './radioMarketSpecs';
import { ThemeContext } from './StreamerThemeContext';
import './radioMarketDialog.css';

export interface RadioMarketSelection {
    item: HardwareItem;
    title: string;
    trigger: HTMLButtonElement;
    quotedPrice?: number;
}

export function RadioMarketDialog({ selection, id, onClose }: {
    selection: RadioMarketSelection;
    id: string;
    onClose: () => void;
}) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const { liveStyle } = useContext(ThemeContext);
    const { item, title, trigger } = selection;
    const specs = radioMarketSpecs(item);

    useLayoutEffect(() => {
        const dialog = dialogRef.current!;
        const root = document.documentElement;
        const overflowY = root.style.overflowY;
        const gutter = root.style.scrollbarGutter;
        // Keep the same usable page width when locking a desktop scrollbar.
        if (window.innerWidth > root.clientWidth && !getComputedStyle(root).getPropertyValue('scrollbar-gutter').includes('stable')) {
            root.style.scrollbarGutter = 'stable';
        }
        root.style.overflowY = 'hidden';

        // Align to the actual configuration sheet, not the viewport center or bottom.
        const boundary = trigger.closest<HTMLElement>('[data-hardware-picker-boundary]');
        const footer = boundary?.querySelector<HTMLElement>('[data-market-footer-anchor]');
        const syncPosition = () => {
            const viewportWidth = root.clientWidth || window.innerWidth;
            const viewportHeight = window.innerHeight;
            const rect = boundary?.getBoundingClientRect();
            const visibleLeft = Math.max(0, rect?.left ?? 0);
            const visibleRight = Math.min(viewportWidth, rect?.right ?? viewportWidth);
            const useBoundary = visibleRight - visibleLeft >= 380;
            const left = useBoundary ? visibleLeft : 0;
            const right = useBoundary ? visibleRight : viewportWidth;
            const width = Math.min(660, Math.max(0, right - left - 28));
            dialog.style.setProperty('--radio-market-width', width + 'px');
            dialog.style.setProperty('--radio-market-left', Math.round(left + (right - left - width) / 2) + 'px');

            const topEdge = Math.max(12, rect?.top ?? 12);
            const footerTop = footer?.getBoundingClientRect().top;
            const sheetBottom = footerTop != null && footerTop > topEdge
                ? footerTop - 8 : (rect?.bottom ?? viewportHeight) - 12;
            const desiredBottom = Math.min(viewportHeight - 12, sheetBottom);
            const fitsSheet = useBoundary && desiredBottom - topEdge >= 230;
            const bottomEdge = fitsSheet ? desiredBottom : viewportHeight - 12;
            const upperLimit = fitsSheet ? topEdge : 12;
            dialog.style.setProperty('--radio-market-bottom', Math.max(12, Math.round(viewportHeight - bottomEdge)) + 'px');
            dialog.style.setProperty('--radio-market-max-height', Math.max(0, Math.floor(bottomEdge - upperLimit)) + 'px');
        };
        syncPosition();
        window.addEventListener('resize', syncPosition);
        if (document.activeElement !== trigger) trigger.focus({ preventScroll: true });
        dialog.showModal();
        return () => {
            window.removeEventListener('resize', syncPosition);
            dialog.close();
            root.style.overflowY = overflowY;
            root.style.scrollbarGutter = gutter;
            if (trigger.isConnected) trigger.focus({ preventScroll: true });
        };
    }, [trigger]);

    return createPortal(
        <dialog id={id} ref={dialogRef} className="radio-market-dialog" data-market-theme={liveStyle} aria-labelledby={`${id}-type ${id}-title`}
            onCancel={event => { event.preventDefault(); onClose(); }}
            onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
            <div className="radio-market-sheet">
                <header className="radio-market-heading">
                    <div>
                        <p id={`${id}-type`}>{CATEGORY_MAP[item.category]}行情</p>
                        <h2 id={`${id}-title`}>{title}</h2>
                        {specs.length > 0 && (
                            <ul className="radio-market-specs" aria-label="产品参数">
                                {specs.map(spec => <li key={spec}>{spec}</li>)}
                            </ul>
                        )}
                    </div>
                    <button type="button" className="radio-market-close" aria-label="关闭行情" onClick={onClose}>
                        <X size={18} aria-hidden="true" />
                    </button>
                </header>
                <RadioProductHistory key={item.id} item={item} quotedPrice={selection.quotedPrice} id={`${id}-history`} />
            </div>
        </dialog>, document.body
    );
}
