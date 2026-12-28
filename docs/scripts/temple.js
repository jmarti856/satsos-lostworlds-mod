const movie = () => {
    const frame = document.createElement('iframe');
    frame.title = 'Shadow of Set trailer';
    frame.allowFullscreen = true;
    frame.allow = 'autoplay; encrypted-media; picture-in-picture';
    frame.src = 'https://www.youtube.com/embed/XH86_KtcudI?autoplay=1';
    return frame;
};
// Local files have no HTTP referrer for the YouTube player. Keep the direct link there.
if (/^https?:$/.test(location.protocol)) {
    const dialog = document.querySelector('#Introduction dialog');
    document.querySelector('#watch')?.addEventListener('click', e => {
        if (!dialog?.showModal) return;
        e.preventDefault();
        dialog.append(movie());
        dialog.showModal();
    });
    dialog?.addEventListener('close', () => dialog.querySelector('iframe')?.remove());
    document.querySelector('.poster')?.addEventListener('click', e => {
        e.preventDefault();
        e.currentTarget.replaceWith(movie());
    });
}

const viewer = document.querySelector('#viewer');
if (viewer?.showModal) {
    const shots = [...document.querySelectorAll('.shots a')];
    const image = viewer.querySelector('img');
    const counter = viewer.querySelector('output');
    const [previous, next] = viewer.querySelectorAll('button');
    let current = 0;

    function show(index) {
        current = (index + shots.length) % shots.length;
        image.src = shots[current].href;
        image.alt = shots[current].querySelector('img').alt;
        counter.textContent = (current + 1) + ' / ' + shots.length;
        if (!viewer.open) viewer.showModal();
    }

    shots.forEach((shot, i) => shot.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        show(i);
    }));
    previous.onclick = () => show(current - 1);
    next.onclick = () => show(current + 1);
    viewer.addEventListener('keydown', event => {
        if (event.key === 'ArrowLeft') previous.click();
        if (event.key === 'ArrowRight') next.click();
    });

    const match = location.hash.match(/^#shot-(\d+)$/);
    if (match && shots[match[1] - 1]) show(match[1] - 1);
}

document.querySelector('.copy')?.addEventListener('click', async () => {
    const path = document.querySelector('#ModPath');
    const message = document.querySelector('#MessageAlert');
    try {
        await navigator.clipboard.writeText(path.textContent);
        message.style.display = 'block';
        setTimeout(() => message.style.display = 'none', 2500);
    } catch {
        window.getSelection().selectAllChildren(path);
        document.querySelector('.copy').textContent = 'Copy the selected text';
    }
});

const years = document.querySelectorAll('.year-section');
for (const button of document.querySelectorAll('.year-header, .update-entry')) {
    button.addEventListener('click', () => {
        const expanded = button.getAttribute('aria-expanded') === 'true';
        button.setAttribute('aria-expanded', String(!expanded));
        button.nextElementSibling.hidden = expanded;
    });
}

document.querySelector('.search-bar')?.addEventListener('input', event => {
    const query = event.target.value.trim().toLowerCase();
    for (const year of years) {
        let found = false;
        for (const entry of year.querySelectorAll('.update-entry')) {
            const details = entry.nextElementSibling;
            const text = entry.textContent + ' ' + details.textContent;
            entry.hidden = !text.toLowerCase().includes(query);
            details.hidden = entry.hidden || !query;
            entry.setAttribute('aria-expanded', String(!details.hidden));
            if (!entry.hidden) found = true;
        }
        year.hidden = !found;
        const heading = year.querySelector('.year-header');
        heading.nextElementSibling.hidden = !query;
        heading.setAttribute('aria-expanded', String(Boolean(query)));
    }
});

// The changelog is the only place where releases are maintained.
function latestRelease(root) {
    let newest;
    for (const button of root.querySelectorAll('.update-entry')) {
        const match = button.textContent.match(/\b(\d{4})\.(\d{2})\.(\d{2})\b/);
        if (!match) continue;
        const date = match.slice(1).join('-');
        if (newest && date <= newest.date) continue;

        const headings = button.nextElementSibling.querySelectorAll(':scope > p');
        const areas = Array.from(headings, p => p.textContent.trim()).filter(Boolean);
        newest = { date, areas, button };
    }
    return newest;
}

function showRelease({ date, areas }) {
    const section = document.querySelector('.latest');
    const time = section.querySelector('time');
    time.dateTime = date;
    time.hidden = false;
    time.textContent = new Date(date + 'T00:00:00Z').toLocaleDateString('en-US', {
        dateStyle: 'long', timeZone: 'UTC'
    });
    const text = section.querySelector('p');
    const labels = areas.slice(0, 5);
    if (areas.length > 5) labels.push('+' + (areas.length - 5) + ' more');
    text.textContent = labels.join(' \u00B7 ');
    text.hidden = !areas.length;
    section.querySelector('a').href = 'changelogs.html#latest';
}

// Browsers block fetch between local files. The local preview reads its own
// changelog in a frame and receives only the date and section names.
function readLocalRelease() {
    const frame = document.createElement('iframe');
    frame.hidden = true;
    frame.src = 'changelogs.html?summary';
    function receive(event) {
        if (event.source !== frame.contentWindow || event.data?.type !== 'release') return;
        window.removeEventListener('message', receive);
        frame.remove();
        if (event.data.date) showRelease(event.data);
    }
    window.addEventListener('message', receive);
    document.body.append(frame);
}

if (document.querySelector('.latest')) {
    if (location.protocol === 'file:') {
        readLocalRelease();
    } else {
        fetch('changelogs.html', { cache: 'no-cache' })
            .then(response => response.ok ? response.text() : '')
            .then(html => {
                const template = document.createElement('template');
                template.innerHTML = html;
                const release = latestRelease(template.content);
                if (release) showRelease(release);
            })
            .catch(() => { /* Keep the direct link available offline. */ });
    }
}

if (years.length) {
    const release = latestRelease(document);
    if (location.protocol === 'file:' && location.search === '?summary' && parent !== window) {
        parent.postMessage({ type: 'release', date: release?.date, areas: release?.areas }, '*');
    }
    if (release && location.hash === '#latest') {
        const button = release.button;
        button.closest('.year-section').querySelector('.year-header').click();
        button.click();
        button.focus({ preventScroll: true });
        button.scrollIntoView({ block: 'start' });
    }
}
