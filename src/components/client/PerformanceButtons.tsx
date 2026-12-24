import { ArrowUpRight, Cpu, Gamepad2, CircuitBoard } from 'lucide-react';
import './builderTools.css';

export const performanceTools = [
    { mode: 'cpu', name: 'CPU 对比', icon: Cpu, caption: '价格、跑分与游戏性能' },
    { mode: 'gpu', name: '显卡对比', icon: CircuitBoard, caption: '比较不同分辨率下的表现' },
    { mode: 'mix', name: '游戏帧率', icon: Gamepad2, caption: '查看整机实测与预估' },
] as const;
export type PerformanceRequest = { mode: typeof performanceTools[number]['mode'], game?: string };

export function ChipArt({ name = 'CPU' }: { name?: string }) {
    return <span className="xy-chip" aria-hidden="true">
        <span><b>{name.startsWith('R') ? 'RYZEN' : /^(i[3579]|Ultra)/.test(name) ? 'CORE' : 'CPU'}</b>
            {name !== 'CPU' && <i>{name.replace(/^(R[3579] |i[3579]-|Ultra [3579] )/, '')}</i>}
        </span>
    </span>;
}

export function PerformanceButtons({ open }: { open: (view: PerformanceRequest) => void }) {
    return <nav className="xy-tools lg:col-span-2" aria-label="性能工具">
        {performanceTools.map(({ mode, name, caption }) =>
            <button key={mode} type="button" aria-label={name} onClick={() => open({ mode })} className={'xy-tool xy-' + mode}>
                {mode === 'cpu' ? <ChipArt/> : <img alt="" src={mode === 'gpu' ? '/live/p/734660c1.webp' : '/live/game0.webp'} />}
                <strong>{name}<ArrowUpRight size={16}/></strong><small>{caption}</small>
            </button>)}
    </nav>;
}
