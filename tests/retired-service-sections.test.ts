
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { initialSite } from '../lib/site';

import {
    serviceSlugs,
    serviceSectionIds,
    activeServiceSectionIds,
    servicePageSchema
} from '../lib/service-model';

import {
    initialPageSections
} from '../lib/page-sections';

register('./ignore-css.mjs',import.meta.url);

const { ServiceView } =
    await import('../app/service-view');

test('Retired service sections never render',()=>{

    assert.deepEqual(
        [...activeServiceSectionIds],
        [
            'hero',
            'offerings',
            'process',
            'examples',
            'faqs',
            'contact'
        ]
    );

    for (const slug of serviceSlugs) {

        const site = structuredClone(initialSite);

        site.servicePages[slug] =
            servicePageSchema.parse({
                ...site.servicePages[slug],
                sectionOrder:
                    initialPageSections(serviceSectionIds)
            });

        for (const preview of [false,true]) {

            const html = renderToStaticMarkup(
                createElement(ServiceView,{
                    site,
                    slug,
                    base:'https://example.com',
                    preview
                })
            );

            assert.doesNotMatch(
                html,
                /data-page-section="(?:overview|deliverables|approach|related)"/
            );

            assert.match(
                html,
                /data-page-section="hero"/
            );

            assert.match(
                html,
                /data-page-section="offerings"/
            );

            assert.match(
                html,
                /data-page-section="contact"/
            );
        }
    }
});
