import type { ClientReview } from '../../lib/reviews';

const clean = (value: string | null) =>
    (value || '').replace(/\s+/g,' ').trim();

const specs = [
    [
        'Jack Welch',
        'CEO at Mondel?z International',
        'With a small budget',
        'Fantastic work'
    ],
    [
        'Jeffn Garzik',
        'Co-Founder at Bloq',
        'Thanks to Raisul',
        'Truly exceptional'
    ],
    [
        'Jim Anderson',
        'CEO at Beacon Software | Technology Expert',
        'I highly recommend',
        'highly effective'
    ],
    [
        'Alicia Stump',
        'Head of Marketing at Kepler',
        'Raisul is an absolute pro',
        'is remarkable'
    ]
] as const;

export function parseOriginalReviews(html: string): ClientReview[] {

    const doc = new DOMParser()
        .parseFromString(html,'text/html');

    const elements = Array.from(
        doc.querySelectorAll(
            'h1,h2,h3,h4,h5,h6,p,blockquote,div,span'
        )
    );

    return specs.map<ClientReview>(
        ([name,role,start,end],index) => {

        const heading = elements.find(el =>
            /^H[1-6]$/.test(el.tagName) &&
            clean(el.textContent)===name
        ) ?? elements.find(el =>
            clean(el.textContent)===name
        );

        const candidates = elements.filter(el => {

            const value = clean(el.textContent);

            return value.length <= 1800 &&
                value.startsWith(start) &&
                value.replace(/[.!?]+$/,'').endsWith(end);

        }).sort((a,b) =>
            clean(a.textContent).length -
            clean(b.textContent).length
        );

        const quoteNode = candidates[0];

        if (!heading || !quoteNode) {
            throw new Error(
                'Original review not found: ' + name
            );
        }

        let photo = '';
        let parent: Element | null = heading.parentElement;

        while (parent) {

            const container = parent;

            if (specs.some(([other]) =>
                other!==name &&
                clean(container.textContent).includes(other)
            )) break;

            if (container.contains(quoteNode)) {

                const urls = Array.from(
                    container.querySelectorAll('img')
                ).map(img => {

                    const src =
                        img.getAttribute('data-lazy-src') ||
                        img.getAttribute('data-src') ||
                        img.getAttribute('src') || '';

                    if (!/^(https:\/\/|\/\/|\/?wp-content\/)/i.test(src)) {
                        return '';
                    }

                    try {

                        const url = new URL(
                            src,
                            'https://raisulsmarketinglab.com/'
                        );

                        return url.protocol==='https:' &&
                            /\.(png|jpe?g|webp|avif)(?:$|[?#])/i.test(url.href) &&
                            !/placeholder/i.test(url.href)
                            ? url.href : '';

                    } catch {
                        return '';
                    }

                }).filter(Boolean);

                const unique = [...new Set(urls)];

                if (unique.length===1) {
                    photo=unique[0];
                    break;
                }
            }

            parent=container.parentElement;
        }

        return {
            id:'c8c32c41-bf08-4c52-9b16-421d0e7e120'+(index+1),
            name,
            role,
            quote:clean(quoteNode.textContent),
            kind:'text',
            sample:false,
            visible:true,
            ...(photo?{photo}:{})
        };
    });
}
