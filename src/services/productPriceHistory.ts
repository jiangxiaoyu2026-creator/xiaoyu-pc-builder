export interface ProductPricePoint {
    date: string;
    price: number;
}

export async function fetchProductPriceHistory(productId: string, signal: AbortSignal, days = 30): Promise<ProductPricePoint[]> {
    const params = new URLSearchParams({ hardware_id: String(productId), days: String(days) });
    const response = await fetch(`/api/stats/product-price-history?${params}`, { signal });
    if (!response.ok) throw new Error('无法读取单品行情');

    const { productTrends } = await response.json() as {
        productTrends: { hardwareId: string | number; points: ProductPricePoint[] }[];
    };
    if (!Array.isArray(productTrends)) throw new Error('行情数据格式异常');
    const trend = productTrends.find(series => String(series.hardwareId) === String(productId));
    if (!trend) return [];
    const byDate = new Map<string, ProductPricePoint>();
    for (const point of trend.points) {
        if (Number.isFinite(point.price) && point.price > 0 && Number.isFinite(Date.parse(point.date))) {
            byDate.set(point.date, { date: point.date, price: point.price });
        }
    }
    return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}
