import { escapeHtml } from "./terms-data.js";

export function icon(name, extraClass = "") {
    return `<i data-lucide="${name}" class="icon ${extraClass}" aria-hidden="true"></i>`;
}

export function renderIcons(root = document) {
    if (window.lucide) window.lucide.createIcons({ root });
}

export function emptyStateHtml(message) {
    return `
        <div class="empty-state">
            <svg class="empty-state__art" viewBox="0 0 160 110" aria-hidden="true">
                <rect x="30" y="22" width="64" height="78" rx="6" fill="var(--color-surface)" stroke="var(--color-line-strong)" stroke-width="2"/>
                <rect x="54" y="10" width="64" height="78" rx="6" fill="var(--color-lac-tint)" stroke="var(--color-lac)" stroke-width="2"/>
                <rect x="64" y="26" width="40" height="5" rx="2.5" fill="var(--color-lac)" opacity=".35"/>
                <rect x="64" y="38" width="30" height="5" rx="2.5" fill="var(--color-lac)" opacity=".35"/>
                <rect x="64" y="50" width="36" height="5" rx="2.5" fill="var(--color-lac)" opacity=".35"/>
                <circle cx="118" cy="82" r="14" fill="var(--color-gold)"/>
                <path d="M112 82h12M118 76v12" stroke="var(--color-surface)" stroke-width="3" stroke-linecap="round"/>
            </svg>
            <p class="empty-state__text">${escapeHtml(message)}</p>
        </div>`;
}
