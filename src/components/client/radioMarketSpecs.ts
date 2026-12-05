import type { HardwareItem } from '../../types/clientTypes';
import { getHardwareCompatibility, parseSpecs } from '../../utils/hardwareCompatibility';

export function radioMarketSpecs(item: HardwareItem): string[] {
    const specs = parseSpecs(item.specs);
    const field = (key: string) => {
        const value = specs[key];
        return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
    };
    const gb = (value: string, max = Infinity) => {
        const match = /^(\d+(?:\.\d+)?)\s*(?:GB|G)?$/i.exec(value);
        const size = Number(match?.[1]);
        return size > 0 && size <= max ? `${size} GB` : '';
    };
    const { sockets, memoryTypes, cores, threads } = getHardwareCompatibility(item);
    let parts: string[];
    switch (item.category) {
        case 'cpu': {
            const counts = [cores && `${cores} 核`, threads && `${threads} 线程`].filter(Boolean).join(' ');
            const boost = /^(\d+(?:\.\d+)?)\s*GHz$/i.exec(field('boostClock'));
            parts = [counts, sockets.join(' / '), boost && Number(boost[1]) > 0 ? `最高 ${boost[1]} GHz` : ''];
            break;
        }
        case 'ram': {
            const rate = /^(\d+)(?:\.0+)?\s*(?:MHz|MT\/s)?$/i.exec(field('frequency') || field('speed'))?.[1];
            const type = memoryTypes.join(' / ');
            const speed = rate && Number(rate) > 0 ? (type ? `${type}-${rate}` : `${rate} MT/s`) : type;
            parts = [gb(field('capacity')), speed, field('timing')];
            break;
        }
        case 'disk':
            parts = [field('capacity').replace(/(\d)\s*(TB|GB)$/i, '$1 $2'), field('interface'), field('protocol'), field('formFactor')];
            break;
        case 'gpu': {
            const capacity = gb(field('vramCapacity'), 256) || gb(field('memorySize'), 256);
            const watts = Number(field('power_draw'));
            const length = Number(field('length'));
            parts = [capacity && `${capacity} 显存`, field('vramType'), field('memoryBus'),
                length > 0 ? `卡长 ${length} mm` : '', watts > 0 ? `功耗 ${watts} W` : ''];
            break;
        }
        default: return [];
    }
    return [...new Set(parts.filter(Boolean))].slice(0, 3);
}
