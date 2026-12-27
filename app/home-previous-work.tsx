'use client';

import { useState, useEffect, useRef } from 'react';
import { MousePointerClick, X } from 'lucide-react';
import type { ServicePage, ServiceSlug } from '../lib/service-model';
import { ServiceWorkCarousel } from './service-work-carousel';
import './home-previous-work.css';

import imported from '../lib/previous-work-data.json';
const importedProjects: Partial<Record<ServiceSlug, ServicePage['examples']>> = imported;

const categories = [
    {
        slug: 'facebook-ads-2',
        title: 'Facebook ads works',
        logo: '/assets/images/meta-ads-ecommerce.png',
        fallback: '/assets/service/meta-case-960.webp',
        meta: true
    },
    {
        slug: 'google-ads',
        title: 'Google ads works',
        logo: '/assets/service-logos/google-ads.png',
        fallback: '/assets/service/google-case-960.webp',
        meta: false
    },
    {
        slug: 'web-analytics',
        title: 'Web Analytics works',
        logo: '/assets/service-logos/web-analytics.png',
        fallback: '/assets/service/analytics-case-960.webp',
        meta: false
    }
] as const;

export function HomePreviousWork({
    projects,
    editing = false,
    autoplay = false
}: {
    projects: Record<ServiceSlug, ServicePage['examples']>;
    editing?: boolean;
    autoplay?: boolean;
}) {

    const [selected, setSelected] =
        useState<ServiceSlug | null>(null);

    const dialog = useRef<HTMLDialogElement>(null);
    const trigger = useRef<HTMLButtonElement | null>(null);

    const active = categories.find(
        item => item.slug === selected
    );

    const work = active
        ? [...projects[active.slug]]
        : [];

    if (active) {
        for (const item of importedProjects[active.slug] || []) {

            const exists = work.some(project =>
                project.title.trim().toLowerCase() ===
                    item.title.trim().toLowerCase() ||
                (project.href && project.href === item.href)
            );

            if (!exists) work.push(item);
        }
    }

    useEffect(() => {
        if (selected && dialog.current && !dialog.current.open) {
            dialog.current.showModal();
        }
    }, [selected]);

    return (
        <section
            id="work"
            className="rml-home-previous-work"
            aria-labelledby="rml-prev-title"
            data-editor-area={editing ? 'home:work' : undefined}
        >
            <div className="rml-page-container">

                <h2 id="rml-prev-title">
                    Explore My Previous Work
                </h2>

                <div className="rml-prev-grid">

                    {categories.map(item => (
                        <button
                            key={item.slug}
                            type="button"
                            className="rml-prev-choice"
                            aria-haspopup="dialog"
                            aria-controls="rml-prev-dialog"
                            onClick={event => {
                                trigger.current = event.currentTarget;
                                setSelected(item.slug);
                            }}
                        >

                            <span className={
                                'rml-prev-logo ' +
                                (item.meta ? 'rml-prev-meta' : '')
                            }>
                                <img
                                    src={item.logo}
                                    alt=""
                                    loading="lazy"
                                    decoding="async"
                                />
                            </span>

                            <span className="rml-prev-label">
                                {item.title}
                            </span>

                            <span className="rml-prev-click">
                                CLICK <MousePointerClick size={15}/>
                            </span>

                        </button>
                    ))}

                </div>

                <dialog
                    id="rml-prev-dialog"
                    ref={dialog}
                    className="rml-prev-dialog"
                    aria-labelledby="rml-prev-dialog-title"
                    onClose={() => {
                        setSelected(null);
                        trigger.current?.focus({
                            preventScroll: true
                        });
                    }}
                    onClick={event => {
                        if (event.target === event.currentTarget) {
                            dialog.current?.close();
                        }
                    }}
                >
                    <div className="rml-prev-dialog-inner">

                        <header className="rml-prev-dialog-header">

                            <h2 id="rml-prev-dialog-title">
                                {active?.title || 'Previous Work'}
                            </h2>

                            <button
                                type="button"
                                className="rml-prev-close"
                                aria-label="Close previous work"
                                onClick={() => dialog.current?.close()}
                            >
                                <X size={23}/>
                            </button>

                        </header>

                        {active && (
                            work.length > 0
                                ? <ServiceWorkCarousel
                                    key={active.slug}
                                    label={active.title}
                                    projects={work}
                                    fallbackImage={active.fallback}
                                    autoplay={autoplay}
                                />
                                : <p className="rml-prev-empty">
                                    No work samples available.
                                </p>
                        )}

                    </div>
                </dialog>

            </div>
        </section>
    );
}
