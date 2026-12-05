/**
 * Cloudflare Workers Static Assets 公開存取入口（已解除密碼限制）
 * - 任何擁有網址的人皆可直接免密碼開啟完整 4K 3D 互動辦公室與北歐示範園區實景導覽
 * - 靜態資源與 GLB 模型全程串流回傳（env.ASSETS.fetch），絕不緩衝大型回應本體
 * - 保留基本安全標頭（X-Content-Type-Options / Referrer-Policy）與正確快取策略
 */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    try {
      // 向下相容舊版網址參數或舊登入路徑，自動導回乾淨首頁
      if (url.pathname === '/__auth/login') {
        return new Response(null, {
          status: 302,
          headers: {
            Location: '/',
            'Cache-Control': 'no-store',
          },
        });
      }

      if (url.searchParams.has('key')) {
        const cleanUrl = new URL(url.toString());
        cleanUrl.searchParams.delete('key');
        const target = `${cleanUrl.pathname}${cleanUrl.search}` || '/';
        return new Response(null, {
          status: 302,
          headers: {
            Location: target,
            'Cache-Control': 'no-store',
          },
        });
      }

      const assetResponse = await env.ASSETS.fetch(request);
      const headers = new Headers(assetResponse.headers);
      headers.set('X-Content-Type-Options', 'nosniff');
      headers.set('Referrer-Policy', 'same-origin');

      const pathname = url.pathname;
      const contentType = (headers.get('Content-Type') || '').toLowerCase();

      if (pathname === '/' || pathname.endsWith('.html') || contentType.includes('text/html') || pathname === '/models/scene_manifest.json') {
        headers.set('Cache-Control', 'no-cache, must-revalidate');
      } else if (
        pathname.startsWith('/assets/') ||
        pathname.startsWith('/draco/')
      ) {
        headers.set('Cache-Control', 'public, max-age=86400');
      } else if (
        pathname.startsWith('/models/') ||
        pathname.startsWith('/textures/') ||
        pathname.startsWith('/gallery/') ||
        pathname.startsWith('/audio/')
      ) {
        headers.set('Cache-Control', 'public, max-age=3600');
      }

      return new Response(assetResponse.body, {
        status: assetResponse.status,
        statusText: assetResponse.statusText,
        headers,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(JSON.stringify({ event: 'worker_error', path: url.pathname, error: message }));
      return Response.json({ error: '伺服器暫時發生異常，請稍後再試。' }, { status: 500 });
    }
  },
};
