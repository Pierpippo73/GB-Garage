((settings) => {
    'use strict';

    const fetch = window.fetch.bind(window);
    const administrator = new URL(settings.url);
    const administratorPath = new URL('.', administrator).pathname;

    const hasDraftLayout = (encoded) => {
        try {
            const draft = JSON.parse(atob(encoded));
            return Boolean(draft?.page?.content || draft?.template?.layout);
        } catch {
            return false;
        }
    };

    window.fetch = async (resource, options) => {
        const body = options?.body;

        if (options?.method?.toUpperCase() !== 'POST'
            || (typeof body !== 'string' && !(body instanceof URLSearchParams))) {
            return fetch(resource, options);
        }

        const draft = new URLSearchParams(body);

        if (!draft.get('customizer_session') || !hasDraftLayout(draft.get('customizer'))) {
            return fetch(resource, options);
        }

        const target = new URL(resource instanceof Request ? resource.url : resource, location.href);
        const path = target.searchParams.get('p')?.replace(/^\/+|\/+$/g, '') ?? '';

        if (target.origin !== administrator.origin
            || target.pathname.startsWith(administratorPath)
            || path === 'customizer' || path === 'page' || path.startsWith('builder/')) {
            return fetch(resource, options);
        }

        const data = new URLSearchParams({
            customizer_session: draft.get('customizer_session'),
            customizer: draft.get('customizer'),
            [settings.token]: '1',
        });
        let proof;

        try {
            const response = await fetch(administrator, {
                method: 'POST',
                body: data,
                signal: options.signal,
                cache: 'no-store',
                credentials: 'same-origin',
                redirect: 'error',
            });
            const result = response.ok ? await response.json() : null;
            proof = result?.success ? result.data?.[0] : null;
        } catch {
            return fetch(resource, options);
        }

        if (typeof proof !== 'string') {
            return fetch(resource, options);
        }

        const headers = new Headers(options.headers);
        headers.set('X-Sourcerer-Preview', proof);

        const response = await fetch(resource, {...options, headers, redirect: 'manual'});

        return response.type === 'opaqueredirect' ? fetch(resource, options) : response;
    };
})(document.currentScript.dataset);
