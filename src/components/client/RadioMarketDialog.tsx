import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { CATEGORY_MAP } from '../../data/clientData';
import type { HardwareItem } from '../../types/clientTypes';
import { RadioProductHistory } from './RadioProductHistory';
import { radioMarketSpecs } from './radioMarketSpecs';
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
        if (document.activeElement !== trigger) trigger.focus({ preventScroll: true });
        dialog.showModal();
        return () => {
            dialog.close();
            root.style.overflowY = overflowY;
            root.style.scrollbarGutter = gutter;
            if (trigger.isConnected) trigger.focus({ preventScroll: true });
        };
    }, [trigger]);

    return createPortal(
        <dialog id={id} ref={dialogRef} className="radio-market-dialog" aria-labelledby={`${id}-type ${id}-title`}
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
