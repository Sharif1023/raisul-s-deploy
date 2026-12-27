'use client';

import { useState, useEffect, useRef } from 'react';
import { MousePointerClick, X } from 'lucide-react';
import { previousWorkCategories, type PreviousWork, type PreviousWorkCategory } from '../lib/previous-work';
import { ServiceWorkCarousel } from './service-work-carousel';
import './home-previous-work.css';

export function HomePreviousWork({
    settings,
    editing = false,
    autoplay = false,
    autoplaySeconds = 2
}: {
    settings: PreviousWork;
    editing?: boolean;
    autoplay?: boolean;
    autoplaySeconds?: number;
}) {

    const [selected, setSelected] =
        useState<PreviousWorkCategory | null>(null);

    const dialog = useRef<HTMLDialogElement>(null);
    const trigger = useRef<HTMLButtonElement | null>(null);

    const categories = previousWorkCategories
        .filter(category => settings.categories[category].enabled && settings.categories[category].homeVisible)
        .map(category => ({...settings.categories[category], slug:category, meta:category==='facebook-ads'}));
    const active = categories.find(item => item.slug === selected);
    const work = active?.projects.filter(project => project.visible) || [];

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

                <h2 id="rml-prev-title" data-editor-fields={editing?'heading':undefined}>
                    {settings.heading}
                </h2>

                <div className="rml-prev-grid">

                    {categories.map(item => (
                        <button
                            key={item.slug}
                            type="button"
                            className="rml-prev-choice"
                            data-editor-fields={editing?'previous-work.'+item.slug:undefined}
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
                                {item.homeTitle}
                            </span>

                            <span className="rml-prev-click">
                                {settings.actionLabel} <MousePointerClick size={15}/>
                            </span>

                        </button>
                    ))}

                </div>

                <dialog
                    id="rml-prev-dialog"
                    ref={dialog}
                    className="rml-prev-dialog"
                    data-editor-fields={editing&&active?'previous-work.'+active.slug:undefined}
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
                                {active?.homeTitle || settings.heading}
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
                                    label={active.homeTitle}
                                    projects={work}
                                    fallbackImage={active.fallbackImage}
                                    autoplay={autoplay}
                                    autoplaySeconds={autoplaySeconds}
                                />
                                : <p className="rml-prev-empty">
                                    {settings.emptyMessage}
                                </p>
                        )}

                    </div>
                </dialog>

            </div>
        </section>
    );
}
