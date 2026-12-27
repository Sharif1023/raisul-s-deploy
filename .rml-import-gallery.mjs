import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { createInterface } from "node:readline/promises";

const require = createRequire(
    path.join(process.env.RML_CAPTURE_TOOLS, "package.json")
);

const { chromium } = require("playwright");

const sourcePage =
    "https://raisulsmarketinglab.com/case-studies/";

const viewPath =
    "app/case-studies/case-studies-view.tsx";

const cssPath =
    "app/case-studies/case-studies.css";

let view = fs.readFileSync(viewPath, "utf8");
let css = fs.readFileSync(cssPath, "utf8");

const articlePattern =
    /function CaseArticle\([\s\S]*?(?=export function CaseStudiesView)/;

if (!articlePattern.test(view)) {
    throw new Error("Case study component not found.");
}

let browser;

try {
    browser = await chromium.launch({
        channel: "msedge",
        headless: false
    });
} catch {
    browser = await chromium.launch({
        channel: "chrome",
        headless: false
    });
}

const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 }
});

const page = await context.newPage();
const downloaded = [];

function imageKey(value) {
    try {
        return decodeURIComponent(
            new URL(value, sourcePage).pathname.split("/").pop()
        )
        .toLowerCase()
        .replace(/\.[a-z0-9]+$/i, "")
        .replace(/-scaled$/, "")
        .replace(/-\d+x\d+$/, "");
    } catch {
        return value;
    }
}

try {

    await page.goto(sourcePage, {
        waitUntil: "domcontentloaded",
        timeout: 60000
    }).catch(() => {});

    const terminal = createInterface({
        input: process.stdin,
        output: process.stdout
    });

    await terminal.question(
        "\nWhen the original gallery is visible in the browser, press ENTER here: "
    );

    terminal.close();

    if (!page.url().startsWith(sourcePage)) {
        throw new Error("Open the original Case Studies page first.");
    }

    /* Load all lazy-loaded images */

    await page.evaluate(async () => {
        for (let y = 0; y < document.documentElement.scrollHeight; y += 650) {
            window.scrollTo(0, y);
            await new Promise(resolve => setTimeout(resolve, 180));
        }
    });

    await page.waitForTimeout(1500);

    /* Extract original gallery images and captions */

    const projects = await page.evaluate(() => {

        const clean = value =>
            (value || "").replace(/\s+/g, " ").trim();

        const headings = [...document.querySelectorAll(
            "h1,h2,h3,h4,h5,h6"
        )];

        const start = headings.find(el =>
            /have a look at some of my previous projects/i.test(
                el.textContent
            )
        );

        if (!start) {
            throw new Error("Original gallery heading not found.");
        }

        const end = [...document.querySelectorAll("p,h2,h3,h4")].find(el =>
            /grow your business through facebook ads and google ads/i.test(
                el.textContent
            ) &&
            (start.compareDocumentPosition(el) & 4)
        );

        const result = [];
        const seen = new Set();

        for (const el of document.querySelectorAll(
            "img, .e-gallery-image, [data-thumbnail]"
        )) {

            if (!(start.compareDocumentPosition(el) & 4)) {
                continue;
            }

            if (end && !(el.compareDocumentPosition(end) & 4)) {
                continue;
            }

            const rect = el.getBoundingClientRect();

            if (rect.width < 130 || rect.height < 20) {
                continue;
            }

            const link = el.closest("a");

            const figure = el.closest(
                "figure, .gallery-item, .e-gallery-item, .elementor-widget-image, .wp-caption"
            );

            const srcsets = [
                el.getAttribute("data-srcset"),
                el.getAttribute("srcset")
            ].filter(Boolean);

            const largest = srcsets.flatMap(set =>
                set.split(",").map(item => {
                    const [url, size] = item.trim().split(/\s+/);
                    return {
                        url,
                        size: parseInt(size) || 0
                    };
                })
            ).sort((a,b) => b.size - a.size)
             .map(item => item.url);

            const background =
                getComputedStyle(el).backgroundImage
                .match(/url\(["']?(.*?)["']?\)/)?.[1];

            const urls = [
                link?.href,
                el.getAttribute("data-full"),
                el.getAttribute("data-large_image"),
                ...largest,
                el.getAttribute("data-original"),
                el.getAttribute("data-lazy-src"),
                el.getAttribute("data-src"),
                el.getAttribute("data-thumbnail"),
                el.currentSrc,
                el.src,
                background
            ].filter(Boolean).flatMap(value => {
                try {
                    const url = new URL(value, location.href);

                    return /^https?:$/.test(url.protocol) &&
                        /\.(jpg|jpeg|png|webp|avif)(?:$)/i.test(url.pathname)
                        ? [url.href] : [];
                } catch {
                    return [];
                }
            });

            if (!urls.length) continue;

            const key = new URL(urls[0]).pathname
                .replace(/-\d+x\d+(?=\.)/, "")
                .replace(/-scaled(?=\.)/, "");

            if (seen.has(key)) continue;

            const captionNode = figure?.querySelector(
                "figcaption, .gallery-caption, .wp-caption-text, .elementor-image-caption, .elementor-gallery-item__title"
            );

            const next = figure?.nextElementSibling;

            const caption = [
                captionNode?.textContent,
                figure?.innerText,
                next && !next.querySelector("img")
                    ? next.innerText : "",
                link?.getAttribute("data-elementor-lightbox-title"),
                el.getAttribute("alt"),
                el.getAttribute("title")
            ].map(clean).find(text =>
                text.length > 3 && text.length <= 240
            ) || "";

            seen.add(key);

            result.push({
                urls: [...new Set(urls)],
                caption
            });
        }

        return result;
    });

    if (projects.length < 9) {
        throw new Error(
            "Incomplete gallery detected: " +
            projects.length +
            " images. Database was not changed."
        );
    }

    console.log("\nGallery images found:", projects.length);

    const assetDir = "public/assets/case-studies";

    fs.mkdirSync(assetDir, { recursive: true });

    /* Download and validate each image */

    for (const [index, project] of projects.entries()) {

        let saved;

        for (const url of project.urls) {

            try {

                let bytes;

                try {
                    const response = await context.request.get(url, {
                        timeout: 20000,
                        headers: { referer: sourcePage }
                    });

                    if (!response.ok()) throw new Error("Download failed");

                    bytes = await response.body();

                } catch {

                    const data = await page.evaluate(async src => {

                        const response = await fetch(src);

                        if (!response.ok) {
                            throw new Error("Image unavailable");
                        }

                        const blob = await response.blob();

                        return await new Promise((resolve, reject) => {
                            const reader = new FileReader();
                            reader.onload = () => resolve(reader.result);
                            reader.onerror = reject;
                            reader.readAsDataURL(blob);
                        });

                    }, url);

                    bytes = Buffer.from(data.split(",")[1], "base64");
                }

                const meta = await sharp(bytes).metadata();

                if (!meta.width || !meta.height) continue;

                const hash = createHash("sha256")
                    .update(imageKey(project.urls[0]))
                    .digest("hex")
                    .slice(0, 16);

                const filename = "gallery-" + hash + ".webp";

                const buffer = await sharp(bytes)
                    .rotate()
                    .webp({ lossless: true })
                    .toBuffer();

                fs.writeFileSync(
                    path.join(assetDir, filename),
                    buffer
                );

                saved = {
                    id: "gallery-" + hash,
                    source: project.urls[0],
                    title: (
                        project.caption ||
                        imageKey(project.urls[0]).replace(/-/g, " ")
                    ).slice(0, 180),
                    image: "/assets/case-studies/" + filename
                };

                break;

            } catch {
                // Try the next available image source.
            }
        }

        if (!saved) {
            throw new Error(
                "Unable to download image " +
                (index + 1) +
                ": " + project.urls[0] +
                ". Database was not changed."
            );
        }

        downloaded.push(saved);

        console.log(
            `${index + 1}/${projects.length}: ${saved.title}`
        );
    }

} finally {
    await browser.close();
}

/* Minimal image gallery component */

view = view.replace(articlePattern, () => `
function CaseArticle({ study, editing }: {
    study: CaseStudy;
    editing: boolean;
}) {
    const titleId = useId();

    const images = study.images.filter(
        ({ image }) =>
            image && editableImage.safeParse(image).success
    );

    return <article
        id={study.slug}
        className="rml-case-study"
        aria-labelledby={titleId}
        tabIndex={-1}
        data-case-study
        data-editor-area={
            editing ? caseStudiesKey + ':cases' : undefined
        }
        data-editor-fields={
            editing ? 'study.' + study.id : undefined
        }
    >

        {images.length > 0 &&
            <div className="rml-case-proof">
                <CaseStudyGallery
                    images={images}
                    title={study.title}
                    editing={editing}
                />
            </div>
        }

        <header className="rml-case-heading">
            <h2 id={titleId}>{study.title}</h2>
        </header>

    </article>;
}

`);

/* Responsive three-column gallery */

css = css.replace(
    /\/\* BEGIN RML Original Gallery \*\/[\s\S]*?\/\* END RML Original Gallery \*\//g,
    ""
);

css += `

/* BEGIN RML Original Gallery */

#case-studies-main .rml-case-list {
    display: grid !important;
    grid-template-columns: repeat(3,minmax(0,1fr));
    gap: clamp(20px,3vw,38px);
    align-items: start;
    padding-block: clamp(24px,4vw,52px);
}

#case-studies-main .rml-case-list > .rml-case-study {
    display: flex !important;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
    margin: 0;
    padding: 0 !important;
    border: 0;
    background: transparent;
    box-shadow: none;
}

#case-studies-main .rml-case-proof {
    width: 100%;
    min-width: 0;
}

#case-studies-main .rml-case-gallery {
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: 0;
    background: transparent;
    box-shadow: none;
}

#case-studies-main .rml-case-gallery-image {
    border: 1px solid rgb(var(--line-rgb));
    border-radius: 8px;
    box-shadow: none;
}

#case-studies-main .rml-case-gallery-image img {
    width: 100%;
    height: auto;
    object-fit: contain;
    display: block;
}

#case-studies-main .rml-case-heading {
    width: 100%;
    text-align: center;
}

#case-studies-main .rml-case-heading h2 {
    font-size: clamp(14px,1.15vw,17px) !important;
    font-weight: 600;
    line-height: 1.55;
    letter-spacing: 0;
    color: rgb(var(--ink-rgb));
    margin: 0;
}

#case-studies-main .rml-case-category,
#case-studies-main .rml-case-copy,
#case-studies-main .rml-case-jump {
    display: none !important;
}

#case-studies-main .rml-case-hero-inner {
    grid-template-columns: minmax(0,1fr);
}

#case-studies-main .rml-case-gallery-zoom {
    opacity: 0;
    transition: opacity .2s ease;
}

#case-studies-main .rml-case-gallery-image:hover
.rml-case-gallery-zoom,
#case-studies-main .rml-case-gallery-image:focus-visible
.rml-case-gallery-zoom {
    opacity: 1;
}

@media (max-width: 1000px) {
    #case-studies-main .rml-case-list {
        grid-template-columns: repeat(2,minmax(0,1fr));
    }
}

@media (max-width: 600px) {
    #case-studies-main .rml-case-list {
        grid-template-columns: minmax(0,1fr);
        gap: 26px;
    }
}

/* END RML Original Gallery */

`;

/* Match previously imported projects to avoid duplicates */

const oldProjects = [
    ["10x-roas-facebook-instagram-ads-for-ecommerce-health-beauty", "meta-ads"],
    ["facebook-and-instagram-ads-campaign-for-clothing-store", "meta-clothing-store"],
    ["facebook-ads-campaign-result-b2b", "meta-law-firm"],
    ["b2b-google-ads-ppc", "google-ads"],
    ["google-ads-sales-campaign-for-e-commerce-clothing", "google-clothing"],
    ["google-ads-ppc-traffice-leads-for-saas", "google-saas"],
    ["ga4-and-facebook-pixel-setup-by-gtm", "web-analytics"],
    ["google-ads-conversion-tracking-setup", "analytics-google-tracking"],
    ["google-analytics-4-setup-for-ecommerce", "analytics-ecommerce"]
];

const {
    pool, rows, execute, transaction, jsonFromDb
} = await import("./server/db.ts");

const modelPath = "lib/case-studies.ts";
const originalModel = fs.readFileSync(modelPath, "utf8");

let modelChanged = false;
let committed = false;

try {

    await transaction(async db => {

        const [state] = await rows(
            "SELECT draft,published FROM site_state WHERE id=1 FOR UPDATE",
            [],
            db
        );

        if (!state) {
            throw new Error("Site database not found.");
        }

        const draft = jsonFromDb(state.draft);
        const published = jsonFromDb(state.published);

        const oldDraft = JSON.stringify(draft);
        const oldPublished = JSON.stringify(published);

        /* Increase the CMS limit only if needed */

        const required = downloaded.length + Math.max(
            draft.caseStudiesPage?.studies?.length || 3,
            published.caseStudiesPage?.studies?.length || 3
        );

        const model = originalModel.replace(
            /export const caseStudyLimit\s*=\s*(\d+);/,
            (_, limit) =>
                `export const caseStudyLimit = ${Math.max(
                    Number(limit), required
                )};`
        );

        if (model !== originalModel) {
            fs.writeFileSync(modelPath, model, "utf8");
            modelChanged = true;
        }

        const {
            caseStudiesPageSchema,
            withCaseStudiesDefaults,
            newCaseStudy
        } = await import("./lib/case-studies.ts");

        function update(site) {

            const content = caseStudiesPageSchema.parse(
                withCaseStudiesDefaults(site.caseStudiesPage)
            );

            const used = new Set();

            const imported = downloaded.map(project => {

                const key = imageKey(project.source);

                const oldId = oldProjects.find(
                    ([prefix]) => key.startsWith(prefix)
                )?.[1];

                const existing = content.studies.find(study =>
                    !used.has(study.id) &&
                    (
                        study.id === project.id ||
                        study.id === oldId ||
                        study.images.some(image =>
                            imageKey(image.image) === key ||
                            imageKey(image.fullImage) === key
                        )
                    )
                );

                if (existing) used.add(existing.id);

                const study = existing || {
                    ...newCaseStudy(),
                    id: project.id,
                    slug: project.id
                };

                const image = {
                    id: project.id,
                    image: project.image,
                    fullImage: project.image,
                    caption: "",
                    alt: project.title,
                    viewLabel: "View full image"
                };

                const extras = study.images.filter(item =>
                    item.id !== "original" &&
                    item.id !== "rml-source" &&
                    item.id !== project.id &&
                    item.image !== project.image &&
                    imageKey(item.image) !== key &&
                    imageKey(item.fullImage) !== key
                );

                return {
                    ...study,
                    title: project.title,
                    visible: true,
                    images: [image, ...extras]
                };
            });

            content.studies = [
                ...imported,
                ...content.studies.filter(
                    study => !used.has(study.id)
                )
            ];

            content.showJumpLinks = false;

            content.sectionOrder = content.sectionOrder.map(section =>
                section.id === "cases"
                    ? { ...section, enabled: true }
                    : section
            );

            site.caseStudiesPage =
                caseStudiesPageSchema.parse(content);

            return site;
        }

        const nextDraft = JSON.stringify(update(draft));
        const nextPublished = JSON.stringify(update(published));

        if (
            nextDraft === oldDraft &&
            nextPublished === oldPublished
        ) return;

        if (oldPublished !== nextPublished) {
            await execute(
                "INSERT INTO site_revisions (snapshot,user_id) VALUES (?,NULL)",
                [oldPublished],
                db
            );
        }

        await execute(
            "UPDATE site_state SET draft=?,published=?,version=version+1,published_at=UTC_TIMESTAMP() WHERE id=1",
            [nextDraft, nextPublished],
            db
        );

        if (oldPublished !== nextPublished) {
            await execute(
                "INSERT INTO site_revisions (snapshot,user_id) VALUES (?,NULL)",
                [nextPublished],
                db
            );
        }
    });

    committed = true;

    fs.writeFileSync(viewPath, view, "utf8");
    fs.writeFileSync(cssPath, css, "utf8");

    console.log("\nSUCCESS");
    console.log("Original gallery images imported:", downloaded.length);
    console.log("Minimal responsive gallery installed.");

} catch (error) {

    if (modelChanged && !committed) {
        fs.writeFileSync(modelPath, originalModel, "utf8");
    }

    throw error;

} finally {
    await pool.end();
}
