import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { CATEGORY_MAP } from '../../data/clientData';
import type { Category, HardwareItem } from '../../types/clientTypes';
import { getIconByCategory } from './Shared';
import './radioPartImage.css';

function ProductPhoto({ src, name }: { src: string; name: string }) {
    const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
    if (state === 'error') {
        return (
            <div className="radio-part-image-message">
                <p role="status">图片加载失败</p>
                <button type="button" onClick={() => setState('loading')}>重新加载</button>
            </div>
        );
    }
    return (
        <>
            {state === 'loading' && <p className="radio-part-image-message" role="status">正在加载图片…</p>}
            <img src={src} alt={name + '的产品图'} data-ready={state === 'ready'}
                onLoad={() => setState('ready')} onError={() => setState('error')} />
        </>
    );
}

function PartImageDialog({ item, name, trigger, close }: {
    item: HardwareItem; name: string; trigger: HTMLButtonElement; close: () => void;
}) {
    const titleId = useId();
    const dialogRef = useRef<HTMLDialogElement>(null);
    const image = item.image?.trim();
    useLayoutEffect(() => {
        const dialog = dialogRef.current!;
        dialog.showModal();
        return () => {
            dialog.close();
            if (trigger.isConnected) trigger.focus({ preventScroll: true });
        };
    }, [trigger]);

    return createPortal(
        <dialog ref={dialogRef} className="radio-part-image-dialog" aria-labelledby={titleId}
            onCancel={event => { event.preventDefault(); close(); }}
            onClick={event => { if (event.target === event.currentTarget) close(); }}>
            <div className="radio-part-image-sheet">
                <header>
                    <div>
                        <p>{CATEGORY_MAP[item.category]}图片</p>
                        <h2 id={titleId}>{name}</h2>
                    </div>
                    <button className="radio-part-image-close" type="button" aria-label="关闭配件图片" onClick={close}>
                        <X size={18} aria-hidden="true" />
                    </button>
                </header>
                <div className="radio-part-image-stage" data-has-image={Boolean(image)}>
                    {image ? <ProductPhoto key={image} src={image} name={name} />
                        : <p className="radio-part-image-message">该型号暂无产品图片</p>}
                </div>
            </div>
        </dialog>, document.body
    );
}

export function RadioPartImage({ category, item, name }: { category: Category; item: HardwareItem | null; name: string }) {
    const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
    const label = CATEGORY_MAP[category];
    const previewLabel = item ? `查看${name}的配件图片` : `${label}尚未选择目录配件`;
    return (
        <>
            <button type="button" className="live-radio-image-trigger" disabled={!item}
                aria-haspopup={item ? 'dialog' : undefined} aria-label={previewLabel} title={previewLabel}
                onClick={event => setTrigger(event.currentTarget)}>
                <span className="live-hardware-category-icon" aria-hidden="true">{getIconByCategory(category)}</span>
                <span>{label}</span>
            </button>
            {item && trigger && <PartImageDialog item={item} name={name} trigger={trigger} close={() => setTrigger(null)} />}
        </>
    );
}
