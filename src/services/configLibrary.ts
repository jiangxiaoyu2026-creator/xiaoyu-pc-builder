import type { ConfigTemplate } from '../types/clientTypes';
import type { ConfigItem } from '../types/adminTypes';
import { ApiService } from './api';

type LibraryRow = Omit<ConfigItem, 'status'> & { status: ConfigItem['status'] | 'draft' };

// Some older records carry a second JSON encoding around items or tags.
function parsed(value: unknown) {
    if (typeof value !== 'string') return value;
    try { return JSON.parse(value); } catch { return null; }
}

export function libraryEntry(c: LibraryRow): ConfigTemplate {
    const author = c.userName || c.authorName || '匿名';
    const role = c.authorRole || 'user';
    const labels = parsed(c.tags);
    const tags: ConfigTemplate['tags'] = Array.isArray(labels)
        ? labels.map(tag => typeof tag === 'string' ? { type: 'usage', label: tag } : tag).filter(tag => typeof tag?.label === 'string')
        : [];
    const streamer = role === 'streamer' || author.includes('主播') || (!author.includes('分享者') && c.title?.includes('主播'));
    return {
        id: c.id, userId: c.userId, title: c.title || '未命名配置', author,
        type: c.isRecommended ? 'official' : tags.some(t => t.label === '求助') ? 'help' : streamer ? 'streamer' : 'user',
        avatarColor: c.userId === 'admin' ? 'bg-zinc-900' : 'bg-blue-500',
        savedQuote: c.buildMeta?.catalogQuote ?? c.buildMeta?.liveDesk,
        tags, price: c.totalPrice, items: parsed(c.items) || {}, likes: c.likes || 0, views: c.views || 0,
        comments: 0, date: c.createdAt, serialNumber: c.serialNumber, isDraft: c.status === 'draft',
        description: c.description, isVip: ['admin', 'streamer', 'sub_admin'].includes(role),
        showcaseStatus: c.showcaseStatus, showcaseImages: c.showcaseImages || []
    };
}

// The API caps pages at 100. Only the authenticated mine endpoint includes drafts.
export async function* configPages(ownerId?: string) {
    const scope = ownerId ? 'mine=true' : 'status=published';
    const seen = new Set<string>();
    let total = 0;
    for (let page = 1; page === 1 || (page - 1) * 100 < total; page++) {
        const response = await ApiService.get(`/configs?${scope}&sort_by=new&page_size=100&page=${page}`);
        if (!Array.isArray(response.items) || !Number.isSafeInteger(response.total) || response.total < 0)
            throw new Error('配置列表格式异常');
        if (page === 1) total = response.total;
        const rows: LibraryRow[] = response.items;
        yield rows.filter(c => {
            if (ownerId && c.userId !== ownerId) return false;
            if (c.status !== 'published' && !(ownerId && c.status === 'draft')) return false;
            if (!c.id || seen.has(c.id)) return false;
            seen.add(c.id);
            return true;
        }).map(libraryEntry);
        if (response.total !== total || rows.length !== Math.min(100, total - (page - 1) * 100))
            throw new Error('配单有变动，请刷新');
    }
}
