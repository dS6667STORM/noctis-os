const form = document.querySelector('form');
const input = document.querySelector('input');

function normalizeDestination(value = '') {
    const raw = value.trim();
    if (!raw) return null;
    try {
        const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw)
            ? new URL(raw)
            : new URL(raw.includes('.') && !/\s/.test(raw)
                ? `https://${raw}`
                : `https://www.google.com/search?q=${encodeURIComponent(raw)}`);
        if (!['http:', 'https:'].includes(candidate.protocol) || !candidate.hostname) return null;
        return candidate.href;
    } catch {
        return null;
    }
}

if (form && input) {
    form.addEventListener('submit', async event => {
        event.preventDefault();
        const destination = normalizeDestination(input.value);
        if (!destination) {
            input.setCustomValidity('Enter a valid website or search phrase.');
            input.reportValidity();
            input.addEventListener('input', () => input.setCustomValidity(''), { once: true });
            return;
        }
        try {
            if (!('serviceWorker' in navigator) || !window.__uv$config) {
                throw new Error('This browser does not support the required service worker.');
            }
            await navigator.serviceWorker.register('./sw.js', { scope: __uv$config.prefix });
            window.location.assign(__uv$config.prefix + __uv$config.encodeUrl(destination));
        } catch (error) {
            console.error('[ZC] UV startup failed:', error);
            const status = document.querySelector('#status, [role="status"]');
            if (status) status.textContent = 'Browser startup failed. Check HTTPS and service-worker permissions.';
        }
    });
}
