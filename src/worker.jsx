import { createApp } from './app/createApp.jsx';
import { createCloudflareRuntime } from './runtime/cloudflare.js';

let honoApp;

function getApp(env) {
    if (!honoApp) {
        const runtime = createCloudflareRuntime(env);
        honoApp = createApp(runtime);
    }
    return honoApp;
}

export default {
    async fetch(request, env, ctx) {
        const app = getApp(env);
        const response = await app.fetch(request, env, ctx);
        // Short-link redirects and generated configs can contain subscription credentials.
        const result = new Response(response.body, response);
        result.headers.set('Cache-Control', 'private, no-store');
        result.headers.set('Referrer-Policy', 'no-referrer');
        result.headers.set('X-Content-Type-Options', 'nosniff');
        return result;
    }
};
