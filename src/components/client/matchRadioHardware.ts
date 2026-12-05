import type { HardwareItem } from '../../types/clientTypes';

function cpuSku(label: string) {
    // Retail names may join the family and SKU, e.g. R75800X3D or i514600KF.
    const model = label
        .replace(/(?:RYZEN|CORE\s*ULTRA|ULTRA|[RIU])\s*[3579][\s-]*(?=\d{3})/g, ' ')
        .replace(/(\d)\s+(X3D|XT|X|GT|G|KF|KS|F|K|T)(?![A-Z0-9])/g, '$1$2');
    return model.match(/(?:^|[^A-Z0-9])(\d{3,5}[A-Z0-9]*)/)?.[1];
}

function gpuSku(label: string) {
    const model = label.replace(/GEFORCE|RADEON/g, ' ').replace(/[-_]/g, ' ');
    const match = model.match(/(?:^|[^A-Z0-9])(?:(RTX|GTX|RX)\s*)?(\d{3,4})\s*(TI\s*SUPER|SUPER|TI|XTX|XT|GRE|D(?:\s*V2)?|TIS|S)?(?![A-Z0-9])/);
    if (!match) return null;
    const suffix = (match[3] || '').replace(/\s/g, '').replace(/^TIS$/, 'TISUPER').replace(/^S$/, 'SUPER');
    return { family: match[1], sku: match[2] + suffix };
}

export function matchRadioHardware(
    item: Pick<HardwareItem, 'model'> | null | undefined,
    type: 'cpu' | 'gpu',
    keys: readonly string[],
): string | null {
    const label = item?.model?.normalize('NFKC').trim().toUpperCase();
    if (!label || /LAPTOP|MOBILE|笔记本/.test(label)) return null;
    if (type === 'cpu') {
        const sku = cpuSku(label);
        return (sku && keys.find(key => cpuSku(key.toUpperCase()) === sku)) || null;
    }

    const target = gpuSku(label);
    if (!target) return null;
    const candidates = keys.filter(key => {
        const candidate = gpuSku(key.toUpperCase());
        return candidate?.sku === target.sku && (!target.family || candidate.family === target.family);
    });
    // Some GPU SKUs have separate benchmarks for a memory capacity or memory type.
    const capacityPattern = /(?:^|\D)(\d{1,2})\s*G(?:B)?(?![A-Z])/i;
    const memoryPattern = /GDDR\dX?/i;
    const capacity = label.match(capacityPattern)?.[1];
    const memoryType = label.match(memoryPattern)?.[0];
    return candidates.find(key => capacity && key.match(capacityPattern)?.[1] === capacity)
        || candidates.find(key => memoryType && key.toUpperCase().match(memoryPattern)?.[0] === memoryType)
        || candidates.find(key => !/\d\s*GB\b|GDDR/i.test(key))
        || null;
}
