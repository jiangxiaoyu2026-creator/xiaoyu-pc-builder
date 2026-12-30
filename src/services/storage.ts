import { HardwareItem, ConfigItem, PricingStrategy, UserItem, UsedItem, RecycleRequest, SMSSettings, SystemStats, DailyStat, AboutUsConfig, VisitStatsSummary } from '../types/adminTypes';
import { DEFAULT_AI_CONTENT } from '../data/adminData';
import { CONFIG_SQUARE_DB, HARDWARE_DB } from '../data/clientData';
import { ApiService } from './api';

// ... (existing imports)

// --- AI Settings ---


const KEYS = {
    PRODUCTS: 'xiaoyu_products',
    CONFIGS: 'xiaoyu_configs',
    SETTINGS: 'xiaoyu_settings',
    USERS: 'xiaoyu_users',
    USED_ITEMS: 'xiaoyu_used_items',
    RECYCLE_REQUESTS: 'xiaoyu_recycle_requests',
    CURRENT_USER: 'xiaoyu_current_user',
    SYSTEM_STATS: 'xiaoyu_system_stats',
    ABOUT_US_CONFIG: 'xiaoyu_about_us_config',
    INIT_FLAG: 'xiaoyu_init_done_v15',
};

// Safe storage wrapper to prevent crashes
const safeSetItem = (key: string, value: string) => {
    try {
        localStorage.setItem(key, value);
    } catch (e: any) {
        if (e.name === 'QuotaExceededError' || e.code === 22) {
            console.error('LocalStorage Quota Exceeded! Failed to save:', key);
            alert('本地存储空间已满，无法保存更多数据。请尝试清理浏览器缓存或删除部分已保存的配置。');
        } else {
            console.error('LocalStorage Error:', e);
        }
    }
};

const DEFAULT_STRATEGY: PricingStrategy = {
    serviceFeeRate: 0.06,
    discountTiers: [
        { id: 'd1', name: '标准售价', multiplier: 1.0, description: '普通用户购买价格', sortOrder: 1 },
        { id: 'd2', name: '粉丝专享', multiplier: 0.99, description: '关注直播间粉丝', sortOrder: 2 },
        { id: 'd3', name: '老铁特惠', multiplier: 0.98, description: '回头客/老客户', sortOrder: 3 },
        { id: 'd4', name: '老板骨折', multiplier: 0.95, description: '特殊活动或亲友价', sortOrder: 4 },
    ]
};

const DEFAULT_SMS_SETTINGS: SMSSettings = {
    provider: 'mock',
    accessKeyId: '',
    accessKeySecret: '',
    signName: '蒋小鱼装机平台',
    templateCode: 'SMS_123456789',
    enabled: false
};

type ProductListResult = { items: HardwareItem[], total: number };

const PRODUCT_LIST_CACHE_TTL = 60 * 1000;
const productListCache = new Map<string, { expiresAt: number, request: Promise<ProductListResult> }>();

const getProductListCacheKey = (page: number, pageSize: number, category: string, brand: string, search: string) =>
    [page, pageSize, category || 'all', brand || 'all', search.trim()].join('|');

const clearProductListCache = () => productListCache.clear();

// Only signal invalidation across tabs. Never share private drafts or login data.
export function notifyCatalogChange(kind: 'products' | 'configs') {
    window.dispatchEvent(new Event('xiaoyu-storage-update'));
    try { localStorage.setItem('diyxx-' + kind + '-changed', String(Date.now())); } catch { /* optional */ }
}

const canUseLocalDemoFallback = () => {
    if (typeof window === 'undefined') return false;
    return ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
};

const demoProducts = (): HardwareItem[] => HARDWARE_DB.map((item, index) => ({
    ...item,
    specs: item.specs || {},
    sortOrder: index + 1,
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
})) as HardwareItem[];

const getDemoProducts = (
    page: number,
    pageSize: number,
    category: string = 'all',
    brand: string = 'all',
    search: string = ''
): ProductListResult => {
    const normalizedSearch = search.trim().toLowerCase();
    const filtered = demoProducts().filter((item) => {
        if (category && category !== 'all' && item.category !== category) return false;
        if (brand && brand !== 'all' && item.brand !== brand) return false;
        if (normalizedSearch) {
            const searchable = `${item.brand} ${item.model} ${item.category}`.toLowerCase();
            if (!searchable.includes(normalizedSearch)) return false;
        }
        return true;
    });
    const start = Math.max(0, (page - 1) * pageSize);
    return {
        items: filtered.slice(start, start + pageSize),
        total: filtered.length
    };
};

const getDemoConfigs = (params: {
    page?: number,
    pageSize?: number,
    tag?: string,
    search?: string,
    status?: string
} = {}): { items: ConfigItem[], total: number } => {
    const { page = 1, pageSize = 20, tag, search, status } = params;
    const normalizedSearch = (search || '').trim().toLowerCase();
    const source = (!status || status === 'published' || status === 'active') ? CONFIG_SQUARE_DB : [];
    const filtered = source
        .filter((config) => !tag || tag === 'all' || config.tags.some((item) => item.label === tag))
        .filter((config) => {
            if (!normalizedSearch) return true;
            const searchable = `${config.title} ${config.author} ${config.tags.map((item) => item.label).join(' ')}`.toLowerCase();
            return searchable.includes(normalizedSearch);
        })
        .map((config, index) => ({
            id: config.id,
            userId: config.userId || 'demo',
            userName: config.author,
            authorName: config.author,
            title: config.title,
            totalPrice: config.price,
            items: config.items as ConfigItem['items'],
            tags: config.tags.map((item) => item.label),
            status: 'published' as const,
            isRecommended: config.type === 'official',
            views: config.views,
            likes: config.likes,
            createdAt: `${config.date || '2026-01-01'}T00:00:00.000Z`,
            serialNumber: config.serialNumber,
            description: config.description,
            authorRole: config.type === 'streamer' ? 'streamer' : undefined,
            sortOrder: index + 1
        }));
    const start = Math.max(0, (page - 1) * pageSize);
    return {
        items: filtered.slice(start, start + pageSize),
        total: filtered.length
    };
};

class StorageService {
    constructor() {
        // Migration will be called externally or via a specific trigger
        if (typeof window !== 'undefined') {
            window.addEventListener('xiaoyu-storage-update', clearProductListCache);
            window.addEventListener('storage', event => {
                if (event.key === 'diyxx-products-changed' || event.key === 'diyxx-configs-changed') {
                    window.dispatchEvent(new Event('xiaoyu-storage-update'));
                }
            });
        }
    }

    async init() {
        try {
            const initDone = localStorage.getItem('xiaoyu_db_migration_done_v1');
            if (initDone) return;

            console.log('UseStorage: Migrating data to MongoDB...');

            // 1. Migrate Products
            const localProductsData = localStorage.getItem(KEYS.PRODUCTS);
            if (localProductsData) {
                const products = JSON.parse(localProductsData);
                for (const p of products) await ApiService.post('/products', p);
            }

            // 2. Migrate Configs
            const localConfigsData = localStorage.getItem(KEYS.CONFIGS);
            if (localConfigsData) {
                const configs = JSON.parse(localConfigsData);
                for (const c of configs) await ApiService.post('/configs', c);
            }

            // 3. Migrate Settings
            const localSettingsData = localStorage.getItem(KEYS.SETTINGS);
            if (localSettingsData) {
                const settings = JSON.parse(localSettingsData);
                await ApiService.post('/settings', { pricingStrategy: settings });
            }

            // 4. Migrate Used Items
            const localUsedData = localStorage.getItem(KEYS.USED_ITEMS);
            if (localUsedData) {
                const items = JSON.parse(localUsedData);
                for (const i of items) await ApiService.post('/used', i);
            }

            // 5. Migrate Users
            const localUsersData = localStorage.getItem(KEYS.USERS);
            if (localUsersData) {
                const users = JSON.parse(localUsersData);
                for (const u of users) await ApiService.post('/auth/register', u);
            }

            localStorage.removeItem(KEYS.PRODUCTS);
            localStorage.removeItem(KEYS.CONFIGS);
            localStorage.removeItem(KEYS.SETTINGS);
            localStorage.removeItem(KEYS.USED_ITEMS);
            localStorage.removeItem(KEYS.USERS);

            localStorage.setItem('xiaoyu_db_migration_done_v1', 'true');
            console.log('UseStorage: Migration complete and local data cleared.');
        } catch (err: any) {
            // If localStorage itself is unavailable, just skip migration
            if (err?.name === 'SecurityError' || err?.code === 18) {
                console.warn('localStorage not available, skipping migration');
                return;
            }
            console.error('Migration failed:', err);
        }

        // Cleanup V2: Ensure all legacy data is removed even if migrated previously
        try {
            const cleanupDone = localStorage.getItem('xiaoyu_cleanup_done_v2');
            if (!cleanupDone) {
                console.log('UseStorage: Cleaning up legacy local data (V2)...');
                localStorage.removeItem(KEYS.PRODUCTS);
                localStorage.removeItem(KEYS.CONFIGS);
                localStorage.removeItem(KEYS.SETTINGS);
                localStorage.removeItem(KEYS.USED_ITEMS);
                localStorage.removeItem(KEYS.USERS);
                localStorage.setItem('xiaoyu_cleanup_done_v2', 'true');
            }
        } catch {
            // localStorage unavailable, skip cleanup
        }
    }

    // --- Products ---
    async getProducts(page: number = 1, pageSize: number = 20, category: string = 'all', brand: string = 'all', search: string = ''): Promise<ProductListResult> {
        const cacheable = page === 1 && !search.trim();
        const cacheKey = getProductListCacheKey(page, pageSize, category, brand, search);
        const cached = cacheable ? productListCache.get(cacheKey) : undefined;
        if (cached && cached.expiresAt > Date.now()) {
            return cached.request;
        }
        if (cached) productListCache.delete(cacheKey);

        const request = (async (): Promise<ProductListResult> => {
            try {
                const params = new URLSearchParams({
                    page: page.toString(),
                    page_size: pageSize.toString()
                });
                if (category && category !== 'all') params.append('category', category);
                if (brand && brand !== 'all') params.append('brand', brand);
                if (search) params.append('search', search);

                const result = await ApiService.get(`/products?${params.toString()}`);
                if ((!Array.isArray(result.items) || result.items.length === 0) && canUseLocalDemoFallback()) {
                    return getDemoProducts(page, pageSize, category, brand, search);
                }
                return {
                    items: result.items || [],
                    total: result.total || 0
                };
            } catch (e) {
                productListCache.delete(cacheKey);
                console.error('Failed to load products', e);
                return canUseLocalDemoFallback() ? getDemoProducts(page, pageSize, category, brand, search) : { items: [], total: 0 };
            }
        })();

        if (cacheable) {
            productListCache.set(cacheKey, {
                expiresAt: Date.now() + PRODUCT_LIST_CACHE_TTL,
                request
            });
        }

        return request;
    }

    // Configuration lookups must cover the entire catalog, not just the first page.
    async getCatalog(admin = false, category = 'all'): Promise<ProductListResult> {
        const size = 2000;
        const read = (page: number) => admin ? this.getAdminProducts(page, size, category) : this.getProducts(page, size, category);
        const first = await read(1);
        if (first.items.length === first.total && new Set(first.items.map(p => p.id)).size === first.total) return first;
        const items = [...first.items];
        for (let page = 2; items.length < first.total; page++) {
            const next = await read(page);
            if (!next.items.length || next.total !== first.total ||
                next.items[0].taxIncluded !== first.items[0]?.taxIncluded) break;
            items.push(...next.items);
        }
        if (items.length !== first.total || new Set(items.map(p => p.id)).size !== first.total) {
            clearProductListCache();
            throw new Error('商品目录变动，请重新同步');
        }
        return { items, total: first.total };
    }

    async getProductsByIds(ids: string[]): Promise<HardwareItem[]> {
        if (!ids || ids.length === 0) return [];
        try {
            // Join IDs with comma to support GET request query param
            const idString = ids.join(',');
            const response = await ApiService.get(`/products/batch?ids=${encodeURIComponent(idString)}`);
            const items = Array.isArray(response) ? response : [];
            const missingIds = ids.filter((id) => !items.some((item: HardwareItem) => item.id === id));
            if (!missingIds.length) return items;
            if (!canUseLocalDemoFallback()) return items;
            const fallbackItems = demoProducts().filter((item) => missingIds.includes(item.id));
            return [...items, ...fallbackItems];
        } catch (e) {
            console.error('Failed to load batch products', e);
            return canUseLocalDemoFallback() ? demoProducts().filter((item) => ids.includes(item.id)) : [];
        }
    }

    async getAdminProducts(page: number = 1, pageSize: number = 20, category: string = 'all', brand: string = 'all', search: string = '', sortKey: string = '', sortDir: string = '', filterAi: boolean = false): Promise<{ items: HardwareItem[], total: number }> {
        try {
            const params = new URLSearchParams({
                page: page.toString(),
                page_size: pageSize.toString()
            });
            if (category && category !== 'all') params.append('category', category);
            if (brand && brand !== 'all') params.append('brand', brand);
            if (search) params.append('search', search);
            if (filterAi) params.append('filter_ai', 'true');

            if (sortKey) {
                params.append('sort_key', sortKey);
                params.append('sort_dir', sortDir || 'asc');
            }

            const result = await ApiService.get(`/products/admin?${params.toString()}`);
            return {
                items: Array.isArray(result.items) ? result.items : [],
                total: result.total || 0
            };
        } catch (e) {
            console.error('Failed to load admin products', e);
            return { items: [], total: 0 };
        }
    }

    async getCategoryCounts(): Promise<Record<string, number>> {
        try {
            const result = await ApiService.get('/products/counts/admin');
            return result || {};
        } catch (e) {
            console.error('Failed to get category counts', e);
            return {};
        }
    }

    async getBrands(category: string = 'all'): Promise<string[]> {
        try {
            const params = new URLSearchParams();
            if (category && category !== 'all') params.append('category', category);

            const result = await ApiService.get(`/products/brands?${params.toString()}`);
            return Array.isArray(result) ? result : [];
        } catch (e) {
            console.error('Failed to load brands', e);
            return [];
        }
    }

    async getSpecValues(category: string, key: string): Promise<string[]> {
        try {
            const result = await ApiService.get(`/products/specs/values?category=${category}&key=${key}`);
            return Array.isArray(result) ? result : [];
        } catch (e) {
            console.error('Failed to load spec values', e);
            return [];
        }
    }

    async saveProducts(products: HardwareItem[]) {
        for (const p of products) {
            await ApiService.post('/products', p);
        }
        notifyCatalogChange('products');
    }

    async saveProduct(product: HardwareItem, options?: { forcePriceUpdate?: boolean }) {
        await ApiService.post('/products', {
            ...product,
            ...(options?.forcePriceUpdate ? { force_price_update: true } : {})
        });
        notifyCatalogChange('products');
    }

    /**
     * 增量更新产品：只发送修改的字段，避免覆盖其他管理员的修改
     * 用于 toggleRecommended/toggleDiscount/toggleStatus 等非价格操作
     */
    async patchProduct(id: string, fields: Partial<HardwareItem> & { force_price_update?: boolean }) {
        await ApiService.put(`/products/${id}`, fields);
        notifyCatalogChange('products');
    }

    async deleteProduct(id: string) {
        await ApiService.delete(`/products/${id}`);
        notifyCatalogChange('products');
    }

    // --- Configs ---
    async getConfigs(params: {
        page?: number,
        pageSize?: number,
        tag?: string,
        search?: string,
        sortBy?: string,
        minPrice?: number,
        maxPrice?: number,
        isRecommended?: boolean,
        status?: string
    } = {}): Promise<{ items: ConfigItem[], total: number }> {
        const { page = 1, pageSize = 20, tag, search, sortBy, minPrice, maxPrice, isRecommended, status } = params;
        try {
            let url = `/configs?page=${page}&page_size=${pageSize}`;
            if (tag && tag !== 'all') url += `&tag=${encodeURIComponent(tag)}`;
            if (search) url += `&search=${encodeURIComponent(search)}`;
            if (sortBy) url += `&sort_by=${sortBy}`;
            if (minPrice !== undefined) url += `&min_price=${minPrice}`;
            if (maxPrice !== undefined) url += `&max_price=${maxPrice}`;
            if (isRecommended !== undefined) url += `&is_recommended=${isRecommended}`;
            if (status) url += `&status=${status}`;

            const result = await ApiService.get(url);
            if ((!Array.isArray(result.items) || result.items.length === 0) && canUseLocalDemoFallback()) {
                return getDemoConfigs({ page, pageSize, tag, search, status });
            }
            return {
                items: Array.isArray(result.items) ? result.items : [],
                total: result.total || 0
            };
        } catch (e) {
            console.error('Failed to load configs', e);
            return canUseLocalDemoFallback() ? getDemoConfigs({ page, pageSize, tag, search, status }) : { items: [], total: 0 };
        }
    }

    async getConfig(id: string): Promise<ConfigItem | null> {
        try {
            return await ApiService.get(`/configs/${id}`);
        } catch (e) {
            console.error('Failed to load config ' + id, e);
            return null;
        }
    }

    async getAdminConfigs(_page: number = 1, _pageSize: number = 20, _status: string = 'all'): Promise<{ items: ConfigItem[], total: number }> {
        try {
            const result = await ApiService.get('/configs/admin');
            const items = Array.isArray(result) ? result : (Array.isArray(result.items) ? result.items : []);
            return {
                items,
                total: items.length
            };
        } catch (e) {
            console.error('Failed to load admin configs', e);
            return { items: [], total: 0 };
        }
    }

    async saveConfigs(configs: ConfigItem[]) {
        for (const c of configs) {
            await ApiService.post('/configs', c);
        }
        this.logNewConfig();
        notifyCatalogChange('configs');
    }

    // --- Settings ---
    async getPricingStrategy(): Promise<PricingStrategy> {
        try {
            const data = await ApiService.get('/settings');
            return data.pricingStrategy || DEFAULT_STRATEGY;
        } catch (e) {
            return DEFAULT_STRATEGY;
        }
    }

    async savePricingStrategy(settings: PricingStrategy) {
        await ApiService.post('/settings', { pricingStrategy: settings });
    }

    // --- AI Settings ---
    // --- Auth Settings ---
    async getAuthSettings(): Promise<import('../types/adminTypes').AuthSettings> {
        try {
            const data = await ApiService.get('/settings');
            return data.authSettings || { inviteCodeEnabled: true };
        } catch (e) {
            return { inviteCodeEnabled: true };
        }
    }

    async saveAuthSettings(settings: import('../types/adminTypes').AuthSettings) {
        await ApiService.post('/settings', { authSettings: settings });
    }

    // --- AI Settings ---
    async getAISettings(): Promise<import('../types/adminTypes').AISettings> {
        try {
            const data = await ApiService.get('/settings');
            return data.aiSettings || DEFAULT_AI_CONTENT as any;
        } catch (e) {
            return DEFAULT_AI_CONTENT as any;
        }
    }

    async submitShowcase(configId: string, images: string[], message?: string): Promise<ConfigItem | null> {
        try {
            const res = await ApiService.put(`/configs/${configId}/showcase`, { images, message });
            notifyCatalogChange('configs');
            return res as ConfigItem;
        } catch (e) {
            console.error('Failed to submit showcase', e);
            throw e;
        }
    }

    async auditShowcase(configId: string, status: 'approved' | 'rejected'): Promise<ConfigItem | null> {
        try {
            const res = await ApiService.put(`/configs/admin/${configId}/showcase/audit`, { status });
            notifyCatalogChange('configs');
            return res as ConfigItem;
        } catch (e) {
            console.error('Failed to audit showcase', e);
            throw e;
        }
    }

    async saveAISettings(settings: import('../types/adminTypes').AISettings) {
        await ApiService.post('/settings', { aiSettings: settings });
    }

    // --- SMS Settings ---
    async getSMSSettings(): Promise<import('../types/adminTypes').SMSSettings> {
        try {
            const data = await ApiService.get('/sms/config');
            if (data.success) {
                return {
                    provider: 'aliyun',
                    accessKeyId: data.config.accessKeyId,
                    accessKeySecret: '', // Don't return secret
                    signName: data.config.signName,
                    templateCode: data.config.templateCode,
                    enabled: data.config.isConfigured
                };
            }
            return DEFAULT_SMS_SETTINGS;
        } catch (e) {
            return DEFAULT_SMS_SETTINGS;
        }
    }

    async saveSMSSettings(settings: import('../types/adminTypes').SMSSettings) {
        await ApiService.post('/sms/config', {
            accessKeyId: settings.accessKeyId,
            accessKeySecret: settings.accessKeySecret,
            signName: settings.signName,
            templateCode: settings.templateCode
        });
    }

    // --- Users ---
    async getUsers(): Promise<UserItem[]> {
        try {
            return await ApiService.get('/auth/users');
        } catch (e) {
            return [];
        }
    }

    async saveUser(user: UserItem) {
        if (user.id || (user as any)._id) {
            await ApiService.post('/auth/user', user);
        } else {
            await ApiService.post('/auth/users', user);
        }

        // Update current user if it matches
        const currentUser = this.getCurrentUser();
        if (currentUser && (currentUser.id === user.id || currentUser.id === (user as any)._id)) {
            localStorage.setItem(KEYS.CURRENT_USER, JSON.stringify(user));
            window.dispatchEvent(new Event('xiaoyu-login'));
        }
        window.dispatchEvent(new Event('xiaoyu-user-update'));
    }

    async saveUsers(users: UserItem[]) {
        for (const u of users) {
            await ApiService.post('/auth/user', u);
        }
        window.dispatchEvent(new Event('xiaoyu-user-update'));
    }

    async updateUserVIP(userId: string, durationDays: number) {
        const users = await this.getUsers();
        const user = users.find(u => u.id === userId || (u as any)._id === userId);
        if (user) {
            const now = Date.now();
            const currentExpire = user.vipExpireAt ? new Date(user.vipExpireAt).getTime() : 0;
            // If already VIP and not expired, extend. Otherwise start from now.
            const startTime = currentExpire > now ? currentExpire : now;
            user.vipExpireAt = startTime + durationDays * 24 * 60 * 60 * 1000;
            await this.saveUser(user);
        }
    }

    async updateStreamerPermission(userId: string, durationDays: number) {
        const users = await this.getUsers();
        const user = users.find(u => u.id === userId || (u as any)._id === userId);
        if (user) {
            const now = Date.now();
            const currentExpire = user.streamerExpireAt ? new Date(user.streamerExpireAt).getTime() : 0;
            const startTime = currentExpire > now ? currentExpire : now;
            user.streamerExpireAt = startTime + durationDays * 24 * 60 * 60 * 1000;
            // Ensure role is set to streamer
            if (user.role !== 'admin') {
                user.role = 'streamer';
            }
            await this.saveUser(user);
        }
    }

    async removeStreamerPermission(userId: string) {
        const users = await this.getUsers();
        const user = users.find(u => u.id === userId || (u as any)._id === userId);
        if (user) {
            (user as any).streamerExpireAt = null;
            await this.saveUser(user);
        }
    }

    // --- Invite System ---
    generateInviteCode(): string {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 排除容易混淆的字符
        let code = '';
        for (let i = 0; i < 6; i++) {
            code += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return code;
    }

    async ensureUserInviteCode(userId: string): Promise<string> {
        // 1. Try to get from local current user first
        let currentUser = this.getCurrentUser();
        if (currentUser && (currentUser.id === userId || (currentUser as any)._id === userId)) {
            if (currentUser.inviteCode) return currentUser.inviteCode;
        }

        // 2. Try to fetch from /auth/me (if it is the current user)
        try {
            const remoteUser = await ApiService.get('/auth/me');
            if (remoteUser && (remoteUser.id === userId || remoteUser._id === userId)) {
                // Update local storage if needed
                if (currentUser && (currentUser.id === userId || (currentUser as any)._id === userId)) {
                    localStorage.setItem(KEYS.CURRENT_USER, JSON.stringify(remoteUser));
                }
                return remoteUser.inviteCode || '';
            }
        } catch (e) {
            console.error('Failed to fetch user profile for invite code', e);
        }

        return '';
    }

    async findUserByInviteCode(code: string): Promise<UserItem | null> {
        if (!code || code.length !== 6) return null;
        const users = await this.getUsers();
        return users.find(u => u.inviteCode?.toUpperCase() === code.toUpperCase()) || null;
    }

    async processReferral(inviterUserId: string): Promise<{ success: boolean; message: string }> {
        const MAX_INVITE_VIP_DAYS = 30;
        const DAYS_PER_INVITE = 7; // 每邀请一人获得7天VIP

        const users = await this.getUsers();
        const inviter = users.find(u => u.id === inviterUserId || (u as any)._id === inviterUserId);

        if (!inviter) {
            return { success: false, message: '邀请人不存在' };
        }

        const currentVipDays = inviter.inviteVipDays || 0;

        if (currentVipDays >= MAX_INVITE_VIP_DAYS) {
            return { success: false, message: '邀请人已达 VIP 上限' };
        }

        // 计算实际奖励天数（不超过上限）
        const actualDays = Math.min(DAYS_PER_INVITE, MAX_INVITE_VIP_DAYS - currentVipDays);

        // 更新邀请人的 VIP 和统计
        inviter.inviteCount = (inviter.inviteCount || 0) + 1;
        inviter.inviteVipDays = currentVipDays + actualDays;

        // 更新 VIP 到期时间
        const now = Date.now();
        const currentExpire = inviter.vipExpireAt && (inviter.vipExpireAt as any) > now ? (inviter.vipExpireAt as any) : now;
        inviter.vipExpireAt = currentExpire + actualDays * 24 * 60 * 60 * 1000;

        await this.saveUser(inviter);

        return {
            success: true,
            message: `邀请成功！获得 ${actualDays} 天 VIP${currentVipDays + actualDays >= MAX_INVITE_VIP_DAYS ? '（已达上限）' : ''}`
        };
    }

    // --- Used Items ---
    async getUsedItems(params: {
        page?: number,
        pageSize?: number,
        type?: string,
        category?: string,
        condition?: string,
        status?: string
    } = {}): Promise<{ items: UsedItem[], total: number }> {
        const { page = 1, pageSize = 20, type, category, condition, status } = params;
        try {
            let url = `/used?page=${page}&page_size=${pageSize}`;
            if (type && type !== 'all') url += `&type=${type}`;
            if (category && category !== 'all') url += `&category=${encodeURIComponent(category)}`;
            if (condition && condition !== 'all') url += `&condition=${encodeURIComponent(condition)}`;
            if (status) url += `&status=${status}`;

            const result = await ApiService.get(url);
            if (result && Array.isArray(result.items)) {
                return {
                    items: result.items.map((item: any) => ({
                        ...item,
                        images: typeof item.images === 'string' ? JSON.parse(item.images) : (item.images || []),
                        inspectionReport: typeof item.inspectionReport === 'string' ? JSON.parse(item.inspectionReport) : item.inspectionReport
                    })),
                    total: result.total || 0
                };
            }
            return { items: [], total: 0 };
        } catch (e) {
            return { items: [], total: 0 };
        }
    }

    async getAdminUsedItems(page: number = 1, pageSize: number = 20, status: string = 'all'): Promise<{ items: UsedItem[], total: number }> {
        try {
            const result = await ApiService.get(`/used?page=${page}&page_size=${pageSize}&status=${status}`);
            if (result && Array.isArray(result.items)) {
                return {
                    items: result.items.map((item: any) => ({
                        ...item,
                        images: typeof item.images === 'string' ? JSON.parse(item.images) : (item.images || []),
                        inspectionReport: typeof item.inspectionReport === 'string' ? JSON.parse(item.inspectionReport) : item.inspectionReport
                    })),
                    total: result.total || 0
                };
            }
            return { items: [], total: 0 };
        } catch (e) {
            return { items: [], total: 0 };
        }
    }

    async updateUsedItem(item: UsedItem) {
        // Use PUT for updates. Ensure item.id is present.
        const id = item.id || (item as any)._id;
        if (!id) return;
        await ApiService.put(`/used/${id}`, item);
        window.dispatchEvent(new Event('xiaoyu-used-items-update'));
    }

    async deleteUsedItem(id: string) {
        await ApiService.delete(`/used/${id}`); // Standard REST
        window.dispatchEvent(new Event('xiaoyu-used-items-update'));
    }

    async addUsedItem(item: UsedItem) {
        await ApiService.post('/used', item);
        window.dispatchEvent(new Event('xiaoyu-used-items-update'));
    }

    async markUsedItemAsSold(id: string) {
        // First get the item
        try {
            // We might need to fetch via API if not local, but here we assume storage sync.
            // Better to just call an API endpoint if available, but let's stick to PUT update pattern
            // Since we don't have a direct "get one" in storage cleanly without fetching all, 
            // let's rely on the backend router's specific endpoint if it exists, or update via PUT.
            // The router has @router.post("/{item_id}/mark-sold"), let's use that.
            await ApiService.post(`/used/${id}/mark-sold`, {});
            window.dispatchEvent(new Event('xiaoyu-used-items-update'));
        } catch (e) {
            console.error("Failed to mark as sold", e);
        }
    }


    async getRecycleRequests(page: number = 1, pageSize: number = 20): Promise<{ items: RecycleRequest[], total: number }> {
        try {
            const result = await ApiService.get(`/recycle?page=${page}&page_size=${pageSize}`);
            const items = Array.isArray(result) ? result : (Array.isArray(result.items) ? result.items : []);
            return {
                items,
                total: items.length
            };
        } catch (e) {
            return { items: [], total: 0 };
        }
    }

    async addRecycleRequest(request: RecycleRequest) {
        await ApiService.post('/recycle', request);
        window.dispatchEvent(new Event('xiaoyu-recycle-requests-update'));
    }

    async updateRecycleRequest(request: RecycleRequest) {
        await ApiService.post('/recycle', request);
        window.dispatchEvent(new Event('xiaoyu-recycle-requests-update'));
    }

    async markRecycleRequestAsRead(id: string) {
        try {
            await ApiService.post(`/recycle/${id}/read`, {});
            window.dispatchEvent(new Event('xiaoyu-recycle-requests-update'));
        } catch (error) {
            console.error('Failed to mark recycle request as read:', error);
        }
    }

    async deleteRecycleRequest(id: string) {
        await ApiService.delete(`/recycle/${id}`);
        window.dispatchEvent(new Event('xiaoyu-recycle-requests-update'));
    }

    // --- User Likes ---
    async getUserLikes(userId: string): Promise<string[]> {
        // Try localStorage first as cache, but this will be supplemented by server state
        try {
            const data = localStorage.getItem(`xiaoyu_likes_${userId}`);
            return data ? JSON.parse(data) : [];
        } catch (e) { return []; }
    }

    async saveUserLikes(userId: string, likes: string[]) {
        safeSetItem(`xiaoyu_likes_${userId}`, JSON.stringify(likes));
    }

    async toggleUserLike(userId: string, configId: string): Promise<boolean> {
        try {
            // Call backend API to toggle like
            const result = await ApiService.post(`/configs/${configId}/like`, {});
            const isLiked = result.liked;

            // Update local cache
            const likes = await this.getUserLikes(userId);
            const idx = likes.indexOf(configId);
            if (isLiked && idx < 0) {
                likes.push(configId);
            } else if (!isLiked && idx >= 0) {
                likes.splice(idx, 1);
            }
            await this.saveUserLikes(userId, likes);

            return isLiked;
        } catch (e) {
            console.error('Failed to toggle like via API, falling back to local:', e);
            // Fallback to local-only behavior
            const likes = await this.getUserLikes(userId);
            const idx = likes.indexOf(configId);
            let isLiked = false;
            if (idx >= 0) {
                likes.splice(idx, 1);
            } else {
                likes.push(configId);
                isLiked = true;
            }
            await this.saveUserLikes(userId, likes);
            return isLiked;
        }
    }

    // --- Auth ---
    async changePassword(oldPassword: string, newPassword: string) {
        return await ApiService.post('/auth/change-password', { oldPassword, newPassword });
    }

    getCurrentUser(): UserItem | null {
        try {
            if (!localStorage.getItem('xiaoyu_token')) return null;
            const data = localStorage.getItem(KEYS.CURRENT_USER);
            return data ? JSON.parse(data) : null;
        } catch (e) {
            return null;
        }
    }

    async refreshCurrentUser(): Promise<UserItem | null> {
        const currentUser = this.getCurrentUser();
        if (!currentUser) return null;

        try {
            const remoteUser = await ApiService.get('/auth/me');
            if (remoteUser) {
                localStorage.setItem(KEYS.CURRENT_USER, JSON.stringify(remoteUser));
                return remoteUser;
            }
        } catch {
            // Keep the locally cached user when the profile refresh is unavailable.
        }

        return this.getCurrentUser();
    }

    async login(username: string, password?: string): Promise<UserItem | null> {
        try {
            const res = await ApiService.login({ username, password: password || '' });
            localStorage.setItem(KEYS.CURRENT_USER, JSON.stringify(res.user));
            if (res.access_token) localStorage.setItem('xiaoyu_token', res.access_token);
            window.dispatchEvent(new Event('xiaoyu-login'));
            return res.user;
        } catch (e) {
            return null;
        }
    }

    async loginEmail(email: string, code: string): Promise<UserItem | null> {
        try {
            const res = await ApiService.post('/auth/login-email', { email, code });
            localStorage.setItem(KEYS.CURRENT_USER, JSON.stringify(res.user));
            if (res.access_token) localStorage.setItem('xiaoyu_token', res.access_token);
            window.dispatchEvent(new Event('xiaoyu-login'));
            return res.user;
        } catch (e) {
            return null;
        }
    }

    logout() {
        localStorage.removeItem(KEYS.CURRENT_USER);
        localStorage.removeItem('xiaoyu_token');
        localStorage.removeItem('xiaoyu_user');
    }

    // --- Utils ---
    resetData() {
        localStorage.clear();
        window.location.reload();
    }

    // --- Comments (API-backed) ---
    async getComments(configId?: string): Promise<import('../types/adminTypes').CommentItem[]> {
        if (!configId) {
            // Admin: get all comments - fallback to localStorage for now
            try {
                const data = localStorage.getItem('xiaoyu_comments');
                return data ? JSON.parse(data) : [];
            } catch (e) { return []; }
        }
        try {
            const comments = await ApiService.get(`/configs/${configId}/comments`);
            return Array.isArray(comments) ? comments : [];
        } catch (e) {
            console.error('Failed to fetch comments from API:', e);
            return [];
        }
    }

    async saveComment(comment: import('../types/adminTypes').CommentItem) {
        try {
            // Post to backend API
            const result = await ApiService.post(`/configs/${comment.configId}/comments`, {
                content: comment.content
            });
            window.dispatchEvent(new Event('xiaoyu-comment-update'));
            return result;
        } catch (e) {
            console.error('Failed to save comment via API:', e);
            // Fallback to localStorage
            let all: import('../types/adminTypes').CommentItem[] = [];
            try {
                const data = localStorage.getItem('xiaoyu_comments');
                all = data ? JSON.parse(data) : [];
            } catch (err) { }
            const idx = all.findIndex(c => c.id === comment.id);
            if (idx >= 0) all[idx] = comment;
            else all.unshift(comment);
            localStorage.setItem('xiaoyu_comments', JSON.stringify(all));
            window.dispatchEvent(new Event('xiaoyu-comment-update'));
        }
    }

    async deleteComment(id: string) {
        try {
            await ApiService.delete(`/configs/comments/${id}`);
            window.dispatchEvent(new Event('xiaoyu-comment-update'));
        } catch (e) {
            console.error('Failed to delete comment via API, falling back to local:', e);
            // Fallback to localStorage
            try {
                const data = localStorage.getItem('xiaoyu_comments');
                let all: import('../types/adminTypes').CommentItem[] = data ? JSON.parse(data) : [];
                all = all.filter(c => c.id !== id);
                localStorage.setItem('xiaoyu_comments', JSON.stringify(all));
                window.dispatchEvent(new Event('xiaoyu-comment-update'));
            } catch (err) { }
        }
    }

    // --- SMS Rate Limiting ---
    checkSMSLimit(phone: string): { canSend: boolean, reason?: string } {
        try {
            const logsData = localStorage.getItem('xiaoyu_sms_logs');
            const logs: Record<string, { dailyCount: number, lastDate: string, lastTimestamp: number }> = logsData ? JSON.parse(logsData) : {};

            const log = logs[phone];
            const today = new Date().toISOString().split('T')[0];

            if (!log) return { canSend: true };

            // 60s cooldown check
            const now = Date.now();
            if (now - log.lastTimestamp < 60000) {
                return { canSend: false, reason: '请求过于频繁，请 60 秒后再试' };
            }

            // Daily limit check (5 attempts)
            if (log.lastDate === today && log.dailyCount >= 5) {
                return { canSend: false, reason: '该手机号今日验证码发送次数已达上限 (5次)' };
            }

            return { canSend: true };
        } catch (e) {
            return { canSend: true };
        }
    }


    logSMSAttempt(phone: string) {
        try {
            const logsData = localStorage.getItem('xiaoyu_sms_logs');
            const logs: Record<string, { dailyCount: number, lastDate: string, lastTimestamp: number }> = logsData ? JSON.parse(logsData) : {};

            const today = new Date().toISOString().split('T')[0];
            const log = logs[phone] || { dailyCount: 0, lastDate: today, lastTimestamp: 0 };

            if (log.lastDate !== today) {
                log.dailyCount = 1;
                log.lastDate = today;
            } else {
                log.dailyCount += 1;
            }
            log.lastTimestamp = Date.now();

            logs[phone] = log;
            localStorage.setItem('xiaoyu_sms_logs', JSON.stringify(logs));
        } catch (e) { }
    }

    // --- Email Rate Limiting ---
    checkEmailLimit(email: string): { canSend: boolean, reason?: string } {
        try {
            const logsData = localStorage.getItem('xiaoyu_email_logs');
            const logs: Record<string, { dailyCount: number, lastDate: string, lastTimestamp: number }> = logsData ? JSON.parse(logsData) : {};

            const log = logs[email];
            const today = new Date().toISOString().split('T')[0];

            if (!log) return { canSend: true };

            const now = Date.now();
            if (now - log.lastTimestamp < 60000) {
                return { canSend: false, reason: '请求过于频繁，请 60 秒后再试' };
            }

            if (log.lastDate === today && log.dailyCount >= 10) { // Email allows more than SMS
                return { canSend: false, reason: '该邮箱今日验证码发送次数已达上限 (10次)' };
            }

            return { canSend: true };
        } catch (e) {
            return { canSend: true };
        }
    }

    logEmailAttempt(email: string) {
        try {
            const logsData = localStorage.getItem('xiaoyu_email_logs');
            const logs: Record<string, { dailyCount: number, lastDate: string, lastTimestamp: number }> = logsData ? JSON.parse(logsData) : {};

            const today = new Date().toISOString().split('T')[0];
            const log = logs[email] || { dailyCount: 0, lastDate: today, lastTimestamp: 0 };

            if (log.lastDate !== today) {
                log.dailyCount = 1;
                log.lastDate = today;
            } else {
                log.dailyCount += 1;
            }
            log.lastTimestamp = Date.now();

            logs[email] = log;
            localStorage.setItem('xiaoyu_email_logs', JSON.stringify(logs));
        } catch (e) { }
    }

    async saveConfig(config: ConfigItem) {
        const saved = await ApiService.post('/configs', config);
        notifyCatalogChange('configs');
        return saved;
    }

    async updateConfig(config: ConfigItem) {
        if (!config.id) return;
        await ApiService.put(`/configs/${config.id}`, config);
        notifyCatalogChange('configs');
    }

    // --- Settings ---
    // --- Articles ---
    async getArticles(page: number = 1, pageSize: number = 20): Promise<{ items: import('../types/clientTypes').Article[], total: number }> {
        try {
            const result = await ApiService.get(`/articles/?page=${page}&page_size=${pageSize}`);
            return {
                items: Array.isArray(result.items) ? result.items : [],
                total: result.total || 0
            };
        } catch (e) {
            console.error('Failed to get articles', e);
            return { items: [], total: 0 };
        }
    }

    async getArticle(id: string): Promise<import('../types/clientTypes').Article | null> {
        try {
            return await ApiService.get(`/articles/${id}`);
        } catch (e) {
            console.error('Failed to get article', e);
            return null;
        }
    }

    async saveArticle(article: Partial<import('../types/clientTypes').Article>) {
        if (article.id) {
            await ApiService.put(`/articles/${article.id}`, article);
        } else {
            await ApiService.post('/articles/', article);
        }
        window.dispatchEvent(new Event('xiaoyu-article-update'));
    }

    async deleteArticle(id: string) {
        await ApiService.delete(`/articles/${id}`);
        window.dispatchEvent(new Event('xiaoyu-article-update'));
    }

    // --- Enhanced Chat System ---

    async getChatSettings(): Promise<import('../types/adminTypes').ChatSettings> {
        try {
            const result = await ApiService.get('/chat/configurations');
            if (result) return result;
            return {
                welcomeMessage: '您好！有什么可以帮您？',
                quickReplies: [],
                workingHours: '9:00 - 18:00',
                autoReply: '',
                enabled: true
            };
        } catch (e) {
            console.error('Failed to get chat settings', e);
            return {
                welcomeMessage: '您好！(离线)',
                quickReplies: [],
                workingHours: '9:00 - 18:00',
                autoReply: '',
                enabled: true
            };
        }
    }

    async saveChatSettings(settings: import('../types/adminTypes').ChatSettings) {
        try {
            await ApiService.post('/chat/configurations', settings);
            window.dispatchEvent(new Event('xiaoyu-chat-settings-update'));
        } catch (e) {
            console.error('Failed to save chat settings', e);
            throw e;
        }
    }

    // Sessions
    async getChatSessions(): Promise<import('../types/adminTypes').ChatSession[]> {
        try {
            const sessions = await ApiService.get('/chat/admin/sessions');
            return sessions || [];
        } catch (e) {
            console.error('Failed to get chat sessions', e);
            return [];
        }
    }

    async getChatSession(sessionId: string): Promise<import('../types/adminTypes').ChatSession | undefined> {
        // For admin usage mostly
        const sessions = await this.getChatSessions();
        return sessions.find(s => s.id === sessionId);
    }

    async saveChatSession(_session: import('../types/adminTypes').ChatSession) {
        // No-op: Backend handles session updates via message/init
    }

    async markChatSessionRead(sessionId: string) {
        try {
            await ApiService.post(`/chat/admin/sessions/${sessionId}/read`, {});
            window.dispatchEvent(new Event('xiaoyu-chat-session-update'));
        } catch (e) {
            console.error('Failed to mark session read', e);
        }
    }

    // Messages
    async getChatMessages(sessionId: string): Promise<import('../types/adminTypes').ChatMessage[]> {
        try {
            const msgs = await ApiService.get(`/chat/messages?sessionId=${sessionId}`);
            return msgs || [];
        } catch (e) {
            console.error('Failed to get messages', e);
            return [];
        }
    }

    async addChatMessage(sessionId: string, message: Omit<import('../types/adminTypes').ChatMessage, 'id' | 'sessionId' | 'timestamp' | 'isRead'>) {
        try {
            const payload = {
                sessionId,
                content: message.content,
                type: message.type || 'text',
                sender: message.sender
            };
            const newMsg = await ApiService.post('/chat/messages', payload);

            // Dispatch events for UI update
            window.dispatchEvent(new CustomEvent('xiaoyu-chat-message-update', { detail: { sessionId } }));
            window.dispatchEvent(new Event('xiaoyu-chat-session-update'));

            return newMsg;
        } catch (e) {
            console.error('Failed to send message', e);
            throw e;
        }
    }

    async handleAutoReply(_sessionId: string) {
        // Backend handles auto-reply if configured, or admin manually replies.
    }

    // Helper to start/get session for current user
    async getOrCreateCurrentUserSession(_user: { id?: string, username?: string, avatar?: string } | null): Promise<import('../types/adminTypes').ChatSession> {
        let parserId = localStorage.getItem('xiaoyu_chat_parser_id');
        if (!parserId) {
            parserId = 'guest_' + Math.random().toString(36).substring(2, 9);
            localStorage.setItem('xiaoyu_chat_parser_id', parserId);
        }

        const payload = {
            userParserId: parserId
        };

        try {
            const session = await ApiService.post('/chat/session/init', payload);
            return session;
        } catch (e) {
            console.error('Failed to init session', e);
            throw e;
        }
    }

    // --- System Statistics ---
    async getSystemStats(): Promise<SystemStats> {
        try {
            const result = await ApiService.get('/stats');
            return result;
        } catch (e) {
            console.error('Failed to fetch stats from API, falling back to local storage:', e);
            const data = localStorage.getItem(KEYS.SYSTEM_STATS);
            return data ? JSON.parse(data) : { totalAiGenerations: 0, dailyStats: [] };
        }
    }

    async saveSystemStats(stats: SystemStats) {
        localStorage.setItem(KEYS.SYSTEM_STATS, JSON.stringify(stats));
        window.dispatchEvent(new Event('xiaoyu-stats-update'));
    }

    async logVisit(data: {
        visitorId: string;
        sessionId: string;
        path: string;
        referrer?: string;
        device?: string;
        userAgent?: string;
    }) {
        return ApiService.post('/stats/visit', data);
    }

    async getVisitSummary(days = 7): Promise<VisitStatsSummary> {
        return ApiService.get(`/stats/visits/summary?days=${days}`);
    }

    private getOrCreateDailyStat(date: string, stats: SystemStats): DailyStat {
        let daily = stats.dailyStats.find(d => d.date === date);
        if (!daily) {
            daily = { date, aiGenerations: 0, newConfigs: 0, newUsers: 0 };
            stats.dailyStats.push(daily);
            // Keep only last 30 days
            if (stats.dailyStats.length > 30) {
                stats.dailyStats.shift();
            }
        }
        return daily;
    }

    async logAiGeneration() {
        try {
            await ApiService.post('/stats/log', { type: 'ai_generation' });
        } catch (e) {
            console.error('Failed to log AI generation to API:', e);
        }

        const today = new Date().toISOString().split('T')[0];
        const stats = await this.getSystemStats();
        stats.totalAiGenerations += 1;
        const daily = this.getOrCreateDailyStat(today, stats);
        daily.aiGenerations += 1;
        await this.saveSystemStats(stats);
    }

    // --- Popup Settings ---
    async getPopupSettings(): Promise<import('../types/adminTypes').PopupSettings> {
        try {
            // Try fetching from API first
            const result = await ApiService.get('/settings/xiaoyu_popup_settings');
            if (result && result.value) {
                return {
                    enabled: false,
                    title: '欢迎回来',
                    content: '这里是您的每日公告内容。',
                    imageUrl: '',
                    linkUrl: '',
                    buttonText: '',
                    frequency: 'daily',
                    theme: 'default',
                    ...result.value
                };
            }
            // Fallback to local storage (migration or offline)
            const data = localStorage.getItem('xiaoyu_popup_settings');
            const parsed = data ? JSON.parse(data) : null;
            return {
                enabled: false,
                title: '欢迎回来',
                content: '这里是您的每日公告内容。',
                imageUrl: '',
                linkUrl: '',
                buttonText: '',
                frequency: 'daily',
                theme: 'default',
                ...parsed
            };
        } catch (e) {
            return {
                enabled: false,
                title: '欢迎回来',
                content: '这里是您的每日公告内容。',
                frequency: 'daily',
                theme: 'default'
            };
        }
    }

    async savePopupSettings(settings: import('../types/adminTypes').PopupSettings) {
        try {
            await ApiService.post('/settings/xiaoyu_popup_settings', settings);
        } catch (e) {
            console.error('Failed to save popup settings to API', e);
        }
        safeSetItem('xiaoyu_popup_settings', JSON.stringify(settings));
        window.dispatchEvent(new Event('xiaoyu-popup-settings-update'));
    }

    async getSystemAnnouncement(): Promise<import('../types/adminTypes').SystemAnnouncementSettings> {
        try {
            // Try fetching from API first
            const result = await ApiService.get('/settings/xiaoyu_system_announcement');
            if (result && result.value) {
                return { enabled: true, items: [], ...result.value };
            }

            // Fallback
            const data = localStorage.getItem('xiaoyu_system_announcement');
            if (!data) return { enabled: true, items: [] };
            const parsed = JSON.parse(data);
            // Migrate old format: { content, enabled } → { enabled, items }
            if (parsed.content && !parsed.items) {
                return {
                    enabled: parsed.enabled ?? true,
                    items: [{ id: 'migrated-1', content: parsed.content, type: 'info' as const }]
                };
            }
            return { enabled: true, items: [], ...parsed };
        } catch (e) {
            return { enabled: true, items: [] };
        }
    }

    async saveSystemAnnouncement(settings: import('../types/adminTypes').SystemAnnouncementSettings) {
        try {
            await ApiService.post('/settings/xiaoyu_system_announcement', settings);
        } catch (e) {
            console.error('Failed to save announcement settings to API', e);
        }
        safeSetItem('xiaoyu_system_announcement', JSON.stringify(settings));
        window.dispatchEvent(new Event('xiaoyu-announcement-update'));
    }


    async logNewConfig() {
        try {
            await ApiService.post('/stats/log', { type: 'new_config' });
        } catch (e) {
            console.error('Failed to log new config to API:', e);
        }

        const stats = await this.getSystemStats();
        const today = new Date().toISOString().split('T')[0];
        const daily = this.getOrCreateDailyStat(today, stats);

        daily.newConfigs += 1;
        await this.saveSystemStats(stats);
    }

    async logNewUser() {
        try {
            await ApiService.post('/stats/log', { type: 'new_user' });
        } catch (e) {
            console.error('Failed to log new user to API:', e);
        }

        const stats = await this.getSystemStats();
        const today = new Date().toISOString().split('T')[0];
        const daily = this.getOrCreateDailyStat(today, stats);

        daily.newUsers += 1;
        await this.saveSystemStats(stats);
    }

    // --- About Us Configuration ---
    async getAboutUsConfig(): Promise<AboutUsConfig> {
        try {
            const data = localStorage.getItem(KEYS.ABOUT_US_CONFIG);
            if (data) return JSON.parse(data);
        } catch (e) { }

        // Default initial config
        return {
            topCards: [
                { title: 'AI 智选算法', description: '我们构建了超 10,000 条硬件知识图谱，通过毫秒级计算，在海量组合中为您锁定最优的性能平衡点。', icon: 'Zap' },
                { title: '极致美学', description: '跑分不是全部，美学才是永恒。我们严格把控硬件外观与配色方案，确保您的电脑桌上不仅是工具，更是一件艺术品。', icon: 'Heart' },
                { title: '上门装机', description: '告别繁琐教程与折腾过程，专业装机团队全城预约上门，从安装到走线，为您提供极致的一站式省心体验。', icon: 'Sparkles' }
            ],
            brandImages: [
                { url: '', title: '行业领先算法奖', desc: '连续三年蝉联' },
                { url: '', title: '全网级影响力', desc: '覆盖千万 DIY 爱好者' }
            ]
        };
    }

    async saveAboutUsConfig(config: AboutUsConfig) {
        localStorage.setItem(KEYS.ABOUT_US_CONFIG, JSON.stringify(config));
        window.dispatchEvent(new Event('xiaoyu-aboutus-update'));
    }

    // --- Data Export/Import ---
    exportData() {
        const data: Record<string, any> = {};
        Object.keys(localStorage).forEach(key => {
            if (key.startsWith('xiaoyu_')) {
                try {
                    const val = localStorage.getItem(key);
                    data[key] = val ? JSON.parse(val) : null;
                } catch (e) {
                    data[key] = localStorage.getItem(key);
                }
            }
        });

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const date = new Date().toISOString().split('T')[0];
        link.href = url;
        link.download = `xiaoyu_backup_${date}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }

    importData(file: File): Promise<boolean> {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const data = JSON.parse(e.target?.result as string);
                    Object.keys(data).forEach(key => {
                        if (key.startsWith('xiaoyu_')) {
                            const val = typeof data[key] === 'string' ? data[key] : JSON.stringify(data[key]);
                            localStorage.setItem(key, val);
                        }
                    });
                    window.location.reload(); // Reload to apply all imported data
                    resolve(true);
                } catch (error) {
                    console.error('Import failed', error);
                    resolve(false);
                }
            };
            reader.readAsText(file);
        });
    }

    async getEmailVerifications(page: number = 1, pageSize: number = 20, email: string = ''): Promise<{ items: any[], total: number }> {
        try {
            const params = new URLSearchParams({
                page: page.toString(),
                page_size: pageSize.toString()
            });
            if (email) params.append('email', email);
            const result = await ApiService.get(`/email/verifications?${params.toString()}`);
            return {
                items: result.items || [],
                total: result.total || 0
            };
        } catch (e) {
            console.error('Failed to load email verifications', e);
            return { items: [], total: 0 };
        }
    }

    async deleteEmailVerification(id: number): Promise<boolean> {
        try {
            await ApiService.delete(`/email/verifications/${id}`);
            return true;
        } catch (e) {
            console.error('Failed to delete email verification', e);
            return false;
        }
    }

    async getEmailConfig(): Promise<any> {
        try {
            return await ApiService.get('/email/config');
        } catch (e) {
            console.error('Failed to load email config', e);
            return null;
        }
    }

    async saveEmailConfig(config: any): Promise<boolean> {
        try {
            await ApiService.post('/email/config', config);
            return true;
        } catch (e) {
            console.error('Failed to save email config', e);
            return false;
        }
    }

    private async compressImage(file: File): Promise<File> {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = (event) => {
                const img = new Image();
                img.src = event.target?.result as string;
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    const MAX_WIDTH = 1920;
                    const MAX_HEIGHT = 1920;
                    let width = img.width;
                    let height = img.height;

                    if (width > height) {
                        if (width > MAX_WIDTH) {
                            height = Math.round(height * (MAX_WIDTH / width));
                            width = MAX_WIDTH;
                        }
                    } else {
                        if (height > MAX_HEIGHT) {
                            width = Math.round(width * (MAX_HEIGHT / height));
                            height = MAX_HEIGHT;
                        }
                    }

                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    if (ctx) {
                        ctx.drawImage(img, 0, 0, width, height);
                        canvas.toBlob((blob) => {
                            if (blob) {
                                // JPEG format with 0.8 quality handles photos efficiently
                                const newFile = new File([blob], file.name.replace(/\.[^/.]+$/, "") + ".jpg", {
                                    type: 'image/jpeg',
                                    lastModified: Date.now()
                                });
                                resolve(newFile);
                            } else {
                                resolve(file); // fallback
                            }
                        }, 'image/jpeg', 0.8);
                    } else {
                        resolve(file); // fallback
                    }
                };
                img.onerror = () => resolve(file); // fallback
            };
            reader.onerror = () => resolve(file); // fallback
        });
    }

    async uploadImage(file: File): Promise<{ url: string, filename: string } | null> {
        try {
            let fileToUpload = file;

            // Handle iOS HEIC/HEIF format
            const filenameLower = file.name.toLowerCase();
            if (filenameLower.endsWith('.heic') || filenameLower.endsWith('.heif') || file.type === 'image/heic' || file.type === 'image/heif') {
                try {
                    // Dynamically import to reduce main bundle size
                    const heic2any = (await import('heic2any')).default;
                    const convertedBlob = await heic2any({
                        blob: file,
                        toType: 'image/jpeg',
                        quality: 0.8
                    });

                    const blob = Array.isArray(convertedBlob) ? convertedBlob[0] : convertedBlob;
                    fileToUpload = new File([blob], file.name.replace(/\.(heic|heif)$/i, '.jpg'), {
                        type: 'image/jpeg',
                        lastModified: Date.now()
                    });
                } catch (heicError) {
                    console.error('Failed to convert HEIC image:', heicError);
                    alert('苹果 HEIC 图片格式转换失败，请尝试在手机相册中重新保存或截图后上传。');
                    return null;
                }
            }

            // 判断是否为图片 (兼容有些系统返回空 type 的情况)
            const isImage = fileToUpload.type.startsWith('image/') ||
                /\.(jpg|jpeg|png|webp|heic|heif|gif)$/i.test(fileToUpload.name);
            const isGif = fileToUpload.type.includes('gif') || /\.gif$/i.test(fileToUpload.name);

            // 自动压缩超大图片 ( > 1MB )，跳过 GIF 避免丢失动图效果
            if (isImage && fileToUpload.size > 1024 * 1024 && !isGif) {
                fileToUpload = await this.compressImage(fileToUpload);
            }

            // 最终大小检查：如果经过转换和压缩后，文件依然大于 3MB，才拦截
            if (fileToUpload.size > 3 * 1024 * 1024) {
                alert('图片太大，压缩后仍超过 3MB。请截图或选择更小的图片上传。');
                return null;
            }

            const formData = new FormData();
            formData.append('file', fileToUpload);
            return await ApiService.postFile('/upload/image', formData);
        } catch (e) {
            console.error('Failed to upload image', e);
            return null;
        }
    }

    async uploadImageUrl(url: string): Promise<{ url: string } | null> {
        try {
            return await ApiService.post('/upload/url', { url });
        } catch (e) {
            console.error('Failed to upload image from URL', e);
            return null;
        }
    }



    async autofillSpecs(): Promise<{ count: number, message: string } | null> {
        try {
            return await ApiService.post('/products/admin/autofill-specs', {});
        } catch (e) {
            console.error('Autofill specs failed', e);
            return null;
        }
    }
}

export const storage = new StorageService();
