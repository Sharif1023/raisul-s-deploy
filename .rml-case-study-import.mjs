import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import sharp from "sharp";
import ts from "typescript";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { createInterface } from "node:readline/promises";

const require = createRequire(
    path.join(process.env.RML_CAPTURE_TOOLS, "package.json")
);

const { chromium } = require("playwright");

const source = "https://raisulsmarketinglab.com/case-studies/";
const assetDir = "public/assets/case-studies";

const viewPath = "app/case-studies/case-studies-view.tsx";
const cssPath = "app/case-studies/case-studies.css";
const modelPath = "lib/case-studies.ts";

const originals = Object.fromEntries(
    [viewPath,cssPath,modelPath].map(file =>
        [file,fs.readFileSync(file,"utf8")]
    )
);

const keyOf = value => {
    try {
        return decodeURIComponent(
            new URL(value,source).pathname.split("/").pop()
        ).toLowerCase()
        .replace(/\.[a-z0-9]+$/i,"")
        .replace(/(?:-scaled|-\d+x\d+)+$/g,"");
    } catch {
        return "";
    }
};

const known = [
    ["10x-roas-facebook-instagram-ads-for-ecommerce-health-beauty","meta-ads","meta"],
    ["facebook-and-instagram-ads-campaign-for-clothing-store","meta-clothing-store"],
    ["facebook-ads-campaign-result-b2b","meta-law-firm"],
    ["b2b-google-ads-ppc","google-ads","google"],
    ["google-ads-sales-campaign-for-e-commerce-clothing","google-clothing"],
    ["google-ads-ppc-traffice-leads-for-saas","google-saas"],
    ["ga4-and-facebook-pixel-setup-by-gtm","web-analytics","analytics"],
    ["google-ads-conversion-tracking-setup","analytics-google-tracking"],
    ["google-analytics-4-setup-for-ecommerce","analytics-ecommerce"]
];

let browser;

try {
    browser = await chromium.launch({
        channel:"msedge",
        headless:false
    });
} catch {
    browser = await chromium.launch({
        channel:"chrome",
        headless:false
    });
}

const projects = [];

try {
    const context = await browser.newContext({
        viewport:{width:1440,height:1000}
    });

    const page = await context.newPage();

    const loadedImages = new Map();

    page.on("response",response=>{

        if(
            response.ok() &&
            response.request().resourceType()==="image"
        ){
            loadedImages.set(
                response.url(),
                response.body().catch(()=>null)
            );
        }
    });
    

    await page.goto(source,{
        waitUntil:"domcontentloaded",
        timeout:60000
    }).catch(()=>{});


    /* BEGIN RML Popup Gallery Import */

    const terminal = createInterface({
        input: process.stdin,
        output: process.stdout
    });

    const items = [];

    const categories = [
        "Facebook & Meta Ads",
        "Google Ads",
        "Web Analytics"
    ];

    async function readImages() {

        const output = [];

        for (const frame of page.frames()) {

            if (frame !== page.mainFrame()) {

                const handle = await frame.frameElement()
                    .catch(() => null);

                if (!handle) continue;

                const visible = await handle.isVisible();
                await handle.dispose();

                if (!visible) continue;
            }

            const records = await frame.evaluate(() => {

                const clean = text => (text || "")
                    .replace(/\s+/g, " ").trim();

                const visible = el => {

                    const r = el.getBoundingClientRect();

                    if (r.width < 100 || r.height < 15)
                        return false;

                    for (let p = el; p; p = p.parentElement) {

                        const style = getComputedStyle(p);

                        if (
                            style.display === "none" ||
                            style.visibility === "hidden" ||
                            Number(style.opacity) === 0
                        ) return false;
                    }

                    return true;
                };

                function imageUrl(value) {

                    if (!value) return "";

                    try {

                        const url = new URL(
                            value, document.baseURI
                        );

                        if (
                            url.protocol !== "https:" ||
                            !/\.(jpg|jpeg|png|webp|avif)$/i
                                .test(url.pathname)
                        ) return "";

                        if (
                            /logo|favicon|avatar|placeholder|spacer/i
                                .test(url.pathname.split("/").pop())
                        ) return "";

                        return url.href;

                    } catch {
                        return "";
                    }
                }

                return [...document.querySelectorAll(
                    "img,.e-gallery-image,[data-thumbnail]"
                )].flatMap(el => {

                    if (!visible(el)) return [];

                    if (
                        !el.matches("img") &&
                        el.querySelector("img")
                    ) return [];

                    const link = el.closest("a[href]");

                    const srcsets = [
                        el.getAttribute("data-srcset"),
                        el.getAttribute("srcset")
                    ].filter(Boolean);

                    const largest = srcsets.flatMap(set =>
                        set.split(",").map(item => {

                            const [url,size] =
                                item.trim().split(/\s+/);

                            return {
                                url,
                                size: parseInt(size) || 0
                            };

                        })
                    ).sort((a,b) => b.size-a.size)
                     .map(item => item.url);

                    const bg = getComputedStyle(el)
                        .backgroundImage
                        .match(/url\(["']?(.*?)["']?\)/)?.[1];

                    const urls = [
                        link?.querySelectorAll("img").length <= 1
                            ? link?.href : "",
                        el.getAttribute("data-full"),
                        el.getAttribute("data-large_image"),
                        ...largest,
                        el.getAttribute("data-original"),
                        el.getAttribute("data-src"),
                        el.getAttribute("data-lazy-src"),
                        el.getAttribute("data-thumbnail"),
                        el.currentSrc,
                        el.src,
                        bg
                    ].map(imageUrl).filter(Boolean);

                    if (!urls.length) return [];

                    const widget = el.closest(
                        "figure,.gallery-item,.e-gallery-item,.wp-caption,.elementor-widget-image"
                    );

                    const labels = [
                        widget?.querySelector(
                            "figcaption,.gallery-caption,.elementor-image-caption,.wp-caption-text"
                        )?.textContent
                    ];

                    for (
                        let p = el, i = 0;
                        p && p !== document.body && i < 6;
                        p = p.parentElement, i++
                    ) {

                        if (
                            p.querySelectorAll(
                                "img,.e-gallery-image"
                            ).length > 1
                        ) break;

                        labels.push(p.innerText);

                        const next = p.nextElementSibling;

                        if (
                            next &&
                            !next.querySelector("img") &&
                            visible(next)
                        ) {
                            labels.push(next.innerText);
                        }
                    }

                    labels.push(
                        el.getAttribute("alt"),
                        el.getAttribute("title"),
                        link?.getAttribute(
                            "data-elementor-lightbox-title"
                        )
                    );

                    const caption = labels.map(clean).find(
                        text =>
                            text.length > 4 &&
                            text.length <= 500 &&
                            !/^(click|view image|click here|image)$/i
                                .test(text)
                    ) || "";

                    return [{
                        urls: [...new Set(urls)],
                        caption
                    }];
                });
            }).catch(() => []);

            output.push(...records);
        }

        return output;
    }

    async function loadPopup() {

        for (const frame of page.frames()) {

            await frame.evaluate(async () => {

                const pause = ms =>
                    new Promise(resolve =>
                        setTimeout(resolve, ms)
                    );

                for (const img of document.images) {
                    img.loading = "eager";
                }

                const scrollables = [
                    ...document.querySelectorAll("*")
                ].filter(el => {

                    const style = getComputedStyle(el);
                    const rect = el.getBoundingClientRect();

                    return (
                        rect.width > 200 &&
                        rect.height > 100 &&
                        style.visibility !== "hidden" &&
                        /auto|scroll/.test(style.overflowY) &&
                        el.scrollHeight > el.clientHeight + 30
                    );
                });

                for (const el of scrollables) {

                    const old = el.scrollTop;

                    for (
                        let y = 0, n = 0;
                        y < el.scrollHeight && n < 80;
                        y += 400, n++
                    ) {
                        el.scrollTop = y;
                        await pause(120);
                    }

                    el.scrollTop = old;
                }

            }).catch(() => {});
        }

        await page.waitForTimeout(1200);
    }

    try {

        await terminal.question(
            "When all 3 category cards are visible, press ENTER: "
        );

        for (let index = 0; index < categories.length; index++) {

            const category = categories[index];

            if (index > 0) {

                await page.goto(source, {
                    waitUntil: "domcontentloaded",
                    timeout: 60000
                });

                await page.waitForTimeout(1800);
            }

            await page.waitForTimeout(700);

            const before = new Set(
                (await readImages()).flatMap(item =>
                    item.urls.map(keyOf)
                )
            );

            const covers = await page.evaluate(() => {

                const headings = [
                    ...document.querySelectorAll("h1,h2,h3,h4")
                ];

                const heading = headings.find(el =>
                    /have a look at some of my previous projects/i
                        .test(el.textContent)
                );

                if (!heading) return [];

                const end = [...document.querySelectorAll(
                    "p,h2,h3,h4"
                )].find(el =>
                    /grow your business through facebook ads and google ads/i
                        .test(el.textContent) &&
                    (heading.compareDocumentPosition(el) & 4)
                );

                return [...document.images].map((img,i) => ({
                    i,
                    img,
                    rect: img.getBoundingClientRect()
                })).filter(({img,rect}) =>
                    rect.width > 100 &&
                    rect.height > 50 &&
                    (heading.compareDocumentPosition(img) & 4) &&
                    (!end || (img.compareDocumentPosition(end) & 4))
                ).map(({i}) => i);
            });

            console.log("\nOpening:", category);

            if (covers.length === 3) {

                await page.locator("img")
                    .nth(covers[index])
                    .click({timeout:5000})
                    .catch(() => {});
            }

            await page.waitForTimeout(1400);
            await loadPopup();

            let found = (await readImages()).filter(item =>
                !item.urls.some(url => before.has(keyOf(url)))
            );

            if (!found.length) {

                await terminal.question(
                    "Manually open " + category +
                    " popup, scroll through it, then press ENTER: "
                );

                await loadPopup();

                found = (await readImages()).filter(item =>
                    !item.urls.some(url => before.has(keyOf(url)))
                );
            }

            const distinct = new Map();

            for (const item of found) {

                const key = keyOf(item.urls[0]);

                if (!key || distinct.has(key)) continue;

                distinct.set(key, {
                    ...item,
                    category
                });
            }

            if (!distinct.size) {
                throw new Error(
                    "No project images found in " + category
                );
            }

            items.push(...distinct.values());

            console.log(
                category + ": " +
                distinct.size + " project images found."
            );

        }

    } finally {
        terminal.close();
    }

    /* END RML Popup Gallery Import */

    const unique = new Map();

    for(const item of items){
        const key=keyOf(item.urls[0]);
        if(!key)continue;

        if(!unique.has(key)){
            unique.set(key,item);
        }else{
            const old=unique.get(key);
            old.urls=[...new Set([...old.urls,...item.urls])];
            old.caption ||= item.caption;
        }
    }



    /* RML review gallery */

    for(const [key,item] of unique){

        if(!item.caption){
            item.caption=key.replace(/-/g," ");
            item.fallbackTitle=true;
        }
    }

    console.table(
        [...unique].map(([key,item],i)=>({
            number:i+1,
            title:item.caption,
            file:key,
            caption:item.fallbackTitle?"filename":"page/alt"
        }))
    );

        if(unique.size<9){
        throw new Error(
            "Incomplete gallery: "+unique.size+
            " images found. No database changes made."
        );
    }

    console.log("Original gallery images found:",unique.size);

    const review=createInterface({
        input:process.stdin,
        output:process.stdout
    });

    const approve=await review.question(
        "Check the image list and count. Type YES to import: "
    );

    review.close();

    if(approve.trim().toUpperCase()!=="YES"){
        throw new Error(
            "Import cancelled. Database unchanged."
        );
    }
    

    fs.mkdirSync(assetDir,{recursive:true});

    /* Download and validate original images */

    for(const [key,item] of unique){

        if(!item.caption){
            throw new Error("Original caption missing: "+key);
        }

        const hash=createHash("sha256")
            .update(key).digest("hex").slice(0,16);

        const id="gallery-"+hash;
        const filename=id+".webp";
        const destination=path.join(assetDir,filename);

        const previous=known.find(([prefix])=>
            key.startsWith(prefix)
        );

        const localCandidates=[
            destination,
            ...item.urls.map(url=>
                decodeURIComponent(new URL(url).pathname.split("/").pop())
            ),
            previous
                ?path.join(assetDir,previous[1]+".webp")
                :"",
            previous?.[2]
                ?"public/assets/service/"+previous[2]+"-case-full.webp"
                :""
        ].filter(Boolean);

        let bytes;

        for(const url of item.urls){
            try {
                

        const cached=await loadedImages.get(url);

        if(cached){
            try{
                const meta=await sharp(cached).metadata();

                if(meta.width&&meta.height){
                    bytes=cached;
                    break;
                }
            }catch{}
        }

        const response=await context.request.get(url,{
                    timeout:15000,
                    headers:{referer:source}
                });

                if(!response.ok())continue;

                const buffer=await response.body();
                const meta=await sharp(buffer).metadata();

                if(meta.width&&meta.height){
                    bytes=buffer;
                    break;
                }
            }catch{}
        }

        if(!bytes){
            for(const local of localCandidates){
                try {
                    if(!fs.existsSync(local))continue;
                    const buffer=fs.readFileSync(local);
                    const meta=await sharp(buffer).metadata();

                    if(meta.width&&meta.height){
                        bytes=buffer;
                        break;
                    }
                }catch{}
            }
        }

        if(!bytes){
            throw new Error(
                "Image unavailable: "+item.urls[0]+
                ". No database changes made."
            );
        }

        const image=await sharp(bytes)
            .rotate()
            .webp({lossless:true})
            .toBuffer();

        fs.writeFileSync(destination,image);

        projects.push({
            id,
            key,
            oldId:previous?.[1],
            title:item.caption,
            category:item.category,
            image:"/assets/case-studies/"+filename,
            source:item.urls[0]
        });

        console.log(projects.length+"/"+unique.size,item.caption);
    }

} finally {
    await browser.close();
}

/* Restore the description-left, image-right design */

let view=originals[viewPath];
let css=originals[cssPath];

const articlePattern=
    /function CaseArticle\([\s\S]*?(?=export function CaseStudiesView)/;

if(!articlePattern.test(view)){
    throw new Error("Case study component not found.");
}

view=view.replace(articlePattern,()=>`
function CaseArticle({study,editing}:{
    study:CaseStudy;
    editing:boolean;
}) {
    const titleId=useId();

    const images=study.images.filter(({image})=>
        image&&editableImage.safeParse(image).success
    );

    const metrics=study.metrics.filter(({value,label})=>
        value.trim()&&label.trim()
    );

    const paragraphs=[
        {label:study.challengeLabel,body:study.challenge},
        {label:study.approachLabel,body:study.approach},
        {label:study.outcomeLabel,body:study.outcome}
    ];

    return <article
        id={study.slug}
        className="rml-case-study"
        aria-labelledby={titleId}
        data-case-study
        data-with-proof={images.length>0||undefined}
        data-editor-area={editing?caseStudiesKey+':cases':undefined}
        data-editor-fields={editing?'study.'+study.id:undefined}
    >

        <header className="rml-case-heading">

            {study.category&&
                <p className="rml-case-category">{study.category}</p>
            }

            <h2 id={titleId}>{study.title}</h2>

        </header>

        <div className="rml-case-copy">

            {paragraphs.map(({label,body},index)=>
                body&&<div key={index}>
                    {label&&<h3>{label}</h3>}
                    <p>{body}</p>
                </div>
            )}

            {metrics.length>0&&
                <dl className="rml-case-metrics">
                    {metrics.map(({value,label},index)=>
                        <div key={index}>
                            <dt>{label}</dt>
                            <dd>{value}</dd>
                        </div>
                    )}
                </dl>
            }

        </div>

        {images.length>0&&
            <div className="rml-case-proof">
                <CaseStudyGallery
                    images={images}
                    title={study.title}
                    editing={editing}
                />
            </div>
        }

    </article>;
}

`);

for(const marker of [
    "RML Minimal Case Studies",
    "RML Original Gallery",
    "RML Single Case Collection",
    "RML Side By Side Case Studies"
]){
    css=css.replace(
        new RegExp(
            "/\\* BEGIN "+marker+
            " \\*/[\\s\\S]*?/\\* END "+marker+" \\*/","g"
        ),""
    );
}

css+=`

/* BEGIN RML Side By Side Case Studies */

#case-studies-main .rml-case-list {
    display:block !important;
}

#case-studies-main .rml-case-study[data-with-proof] {
    display:grid;
    grid-template-columns:minmax(0,.85fr) minmax(0,1.4fr);
    grid-template-areas:"heading proof" "copy proof";
    grid-template-rows:auto 1fr;

    column-gap:clamp(24px,4vw,60px);
    row-gap:14px;

    align-items:start;
    padding-block:clamp(30px,4vw,52px);
}

#case-studies-main .rml-case-heading {
    grid-area:heading;
    text-align:left;
    min-width:0;
}

#case-studies-main .rml-case-heading h2 {
    font-size:clamp(23px,2.6vw,36px);
    line-height:1.25;
}

#case-studies-main .rml-case-copy {
    grid-area:copy;
    min-width:0;
    gap:12px;
}

#case-studies-main .rml-case-copy p {
    line-height:1.75;
}

#case-studies-main .rml-case-proof {
    grid-area:proof;
    width:100%;
    min-width:0;
}

#case-studies-main .rml-case-gallery {
    padding:8px;
    border-radius:12px;
    background:rgb(var(--surface-rgb));
    border:1px solid rgb(var(--line-rgb));
}

#case-studies-main .rml-case-gallery-image img {
    width:100%;
    height:auto;
    object-fit:contain;
}

#case-studies-main .rml-case-metrics {
    margin-top:10px;
    margin-bottom:0;
}

@media (max-width:880px) {

    #case-studies-main .rml-case-study[data-with-proof] {
        grid-template-columns:minmax(0,1fr);
        grid-template-areas:"heading" "copy" "proof";
        grid-template-rows:auto;
        gap:16px;
    }

    #case-studies-main .rml-case-copy:empty {
        display:none;
    }
}

/* END RML Side By Side Case Studies */

`;

const check=ts.transpileModule(view,{
    fileName:viewPath,
    compilerOptions:{jsx:ts.JsxEmit.Preserve},
    reportDiagnostics:true
});

if(check.diagnostics?.some(d=>
    d.category===ts.DiagnosticCategory.Error
)){
    throw new Error("Invalid Case Studies TSX.");
}

/* Update existing CMS data without deleting saved projects */

const {pool,rows,execute,transaction,jsonFromDb}=
    await import("./server/db.ts");

const backupDir=path.join(
    os.homedir(),"RML-Backups","case-studies-"+Date.now()
);

fs.mkdirSync(backupDir,{recursive:true});

for(const [file,content] of Object.entries(originals)){
    fs.writeFileSync(
        path.join(backupDir,path.basename(file)),content
    );
}

let committed=false;

try {
    await transaction(async db=>{

        const [state]=await rows(
            "SELECT draft,published FROM site_state WHERE id=1 FOR UPDATE",
            [],db
        );

        if(!state)throw new Error("Site database not found.");

        const draft=jsonFromDb(state.draft);
        const published=jsonFromDb(state.published);

        const oldPublished=JSON.stringify(published);

        fs.writeFileSync(
            path.join(backupDir,"case-studies-data.json"),
            JSON.stringify({
                draft:draft.caseStudiesPage,
                published:published.caseStudiesPage
            },null,2)
        );

        const required=projects.length+Math.max(
            draft.caseStudiesPage?.studies?.length||3,
            published.caseStudiesPage?.studies?.length||3
        );

        const model=originals[modelPath].replace(
            /export const caseStudyLimit\s*=\s*(\d+);/,
            (_,limit)=>
                "export const caseStudyLimit = "+
                Math.max(Number(limit),required)+";"
        );

        fs.writeFileSync(modelPath,model,"utf8");

        const {
            newCaseStudy,
            withCaseStudiesDefaults,
            caseStudiesPageSchema
        }=await import("./lib/case-studies.ts");

        function update(site){

            const page=caseStudiesPageSchema.parse(
                withCaseStudiesDefaults(site.caseStudiesPage)
            );

            const used=new Set();

            const imported=projects.map(project=>{

                const existing=page.studies.find(study=>
                    !used.has(study.id)&&(
                        study.id===project.id||
                        study.id===project.oldId||
                        study.images.some(image=>
                            keyOf(image.image)===project.key||
                            keyOf(image.fullImage)===project.key||
                            image.image===project.image
                        )
                    )
                );

                if(existing)used.add(existing.id);

                const study=existing||{
                    ...newCaseStudy(),
                    id:project.id,
                    slug:project.id
                };

                const text=project.title.toLowerCase();

                const category=
                    /analytics|gtm|ga4|tracking|pixel/.test(text)
                    ?"Web Analytics":
                    /google ads|ppc|pmax/.test(text)
                    ?"Google Ads":
                    /facebook|instagram|meta ads/.test(text)
                    ?"Facebook & Meta Ads":"";

                const image={
                    id:project.id,
                    image:project.image,
                    fullImage:project.image,
                    alt:project.title.slice(0,240),
                    caption:"",
                    viewLabel:"View full image"
                };

                return {
                    ...study,
                    visible:true,
                    category:project.category||study.category||category,
                    title:project.title.slice(0,180),
                    outcome:project.title.length>180
                        ?project.title:study.outcome,
                    images:[image,...study.images.filter(old=>
        old.id!==image.id &&
        old.image!==image.image &&
        keyOf(old.image)!==project.key &&
        keyOf(old.fullImage)!==project.key &&
        !(
            project.oldId===study.id &&
            ["original","rml-source"].includes(old.id)
        )
    )]
                };
            });

            page.studies=[
                ...imported,
                ...page.studies.filter(study=>
                    !used.has(study.id)&&
                    !imported.some(item=>item.id===study.id)
                )
            ];

            page.sectionOrder=page.sectionOrder.map(section=>
                section.id==="cases"
                    ?{...section,enabled:true}:section
            );

            page.showJumpLinks=false;

            site.caseStudiesPage=caseStudiesPageSchema.parse(page);

            return site;
        }

        const nextDraft=JSON.stringify(update(draft));
        const nextPublished=JSON.stringify(update(published));

        if(oldPublished!==nextPublished){
            await execute(
                "INSERT INTO site_revisions (snapshot,user_id) VALUES (?,NULL)",
                [oldPublished],db
            );
        }

        await execute(
            "UPDATE site_state SET draft=?,published=?,version=version+1,published_at=UTC_TIMESTAMP() WHERE id=1",
            [nextDraft,nextPublished],db
        );

        fs.writeFileSync(viewPath,view,"utf8");
        fs.writeFileSync(cssPath,css,"utf8");

    });

    committed=true;

    console.log("Case Studies updated successfully.");
    console.log("Original projects imported:",projects.length);
    console.log("Backup:",backupDir);

} catch(error){

    if(!committed){
        for(const [file,content] of Object.entries(originals)){
            fs.writeFileSync(file,content,"utf8");
        }
    }

    throw error;

} finally {
    await pool.end();
}
