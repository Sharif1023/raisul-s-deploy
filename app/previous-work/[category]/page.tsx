
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SiteView } from '../../site-view';
import { ServiceWorkCarousel } from '../../service-work-carousel';
import { publicSite } from '../../../lib/server-api';
import { defaultServicePages } from '../../../lib/service-content';
import type { ServiceSlug } from '../../../lib/service-model';
import imported from '../../../lib/previous-work-data.json';
import '../../service.css';
import './previous-work.css';

export const dynamic = 'force-dynamic';

const categories = {
    'facebook-ads': {
        service: 'facebook-ads-2',
        title: 'Facebook Ads Works'
    },
    'google-ads': {
        service: 'google-ads',
        title: 'Google Ads Works'
    },
    'web-analytics': {
        service: 'web-analytics',
        title: 'Web Analytics Works'
    }
} as const;

type Props = {
    params: Promise<{ category: string }>;
};

function categoryFor(value: string) {
    if (!Object.prototype.hasOwnProperty.call(categories, value)) {
        notFound();
    }
    return categories[value as keyof typeof categories];
}

export async function generateMetadata({
    params
}: Props): Promise<Metadata> {

    const { category } = await params;
    const selected = categoryFor(category);

    return {
        title: selected.title + " | Raisul's Marketing Lab",
        description: 'Explore previous projects and campaign work samples.'
    };
}

export default async function PreviousWorkPage({
    params
}: Props) {

    const { category } = await params;
    const selected = categoryFor(category);

    const site = await publicSite();
    const slug: ServiceSlug = selected.service;

    const saved = site.servicePages[slug].examples;

    const projects = [
        ...(saved.length
            ? saved
            : defaultServicePages[slug].examples)
    ];

    for (const item of imported[slug]) {

        const exists = projects.some(project =>
            project.title.trim().toLowerCase() ===
                item.title.trim().toLowerCase() ||
            (project.href && project.href === item.href)
        );

        if (!exists) projects.push(item);
    }

    return (
        <SiteView
            site={site}
            previousWorkPage
            routeVariant={'previous-work/' + category}
        >
            <main
                id="previous-work-main"
                className="rml-previous-work-page"
            >
                <div className="rml-page-container">

                    <h1 className="rml-previous-work-title">
                        {selected.title}
                    </h1>

                    <ServiceWorkCarousel
                        label={selected.title}
                        projects={projects}
                        fallbackImage="/assets/previous-work/unavailable.svg"
                        autoplay={true}
                    />

                </div>
            </main>
        </SiteView>
    );
}
