import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { pool, rows, execute, transaction, jsonFromDb, audit } from '../server/db';
import { siteSchema, withSiteDefaults, type Site } from '../lib/site';
import { blogPostLive, publishBlogState, type BlogPost } from '../lib/blog';
import { reviewBlogSeo } from '../lib/blog-seo-audit';

const slug = 'facebook-ads-strategies-ecommerce-sales';
const filename = 'facebook-ads-strategies-ecommerce-sales.webp';
const alt = 'Meta Ads logo and digital advertising illustration showing an online campaign dashboard.';

type State = {
  draft: Site | string;
  published: Site | string;
  version: number;
};

if (!process.env.DB_HOST || !process.env.DB_USER ||
    !process.env.DB_NAME || !process.env.DB_PASSWORD) {
  console.error('Database settings missing. No changes made.');
  process.exitCode = 1;
} else {
  try {
    const result = await transaction(async db => {
      const [row] = await rows<State>(
        'SELECT draft,published,version FROM site_state WHERE id=1 FOR UPDATE',
        [], db
      );

      if (!row) throw new Error('Database site_state missing.');

      const draft = withSiteDefaults(jsonFromDb<Site>(row.draft));
      const live = withSiteDefaults(jsonFromDb<Site>(row.published));

      const article = draft.blog.posts.find(p => p.slug === slug);

      if (!article) {
        throw new Error('Client article not found in CMS Draft.');
      }

      const existing = live.blog.posts.find(
        p => p.slug === slug || p.id === article.id
      );

      if (existing &&
          (existing.slug !== slug || existing.id !== article.id)) {
        throw new Error('Conflicting blog article already exists.');
      }

      if (existing && blogPostLive(existing)) {
        return { skipped: true };
      }

      if (live.blog.posts.length >= 50 && !existing) {
        throw new Error('Blog post limit reached.');
      }

      const mediaId = article.image ? '' : randomUUID();

      const image = article.image ||
        `/api/media/${mediaId}/${filename}`;

      const today = new Date().toISOString().slice(0,10);

      const publishedPost: BlogPost = {
        ...article,
        image,
        imageAlt: article.image ? article.imageAlt : alt,
        imageWidth: article.image ? article.imageWidth : 1200,
        imageHeight: article.image ? article.imageHeight : 675,
        status: 'published',
        published: true,
        scheduledAt: '',
        publishedAt: article.publishedAt || today,
        updatedAt: article.updatedAt || today
      };

      const liveBlog = {
        ...live.blog,
        posts: existing
          ? live.blog.posts.map(p =>
              p.id === existing.id ? publishedPost : p
            )
          : [...live.blog.posts, publishedPost],
        sectionOrder: live.blog.sectionOrder.map(s =>
          s.id === 'posts' ? {...s, enabled: true} : s
        )
      };

      const updatedBlog = publishBlogState(
        liveBlog, live.blog
      );

      const updatedPost = updatedBlog.posts.find(
        p => p.id === article.id
      );

      if (!updatedPost) {
        throw new Error('Published article validation failed.');
      }

      const seo = reviewBlogSeo(updatedPost, updatedBlog);

      if (seo.critical.length) {
        throw new Error(
          'Missing SEO requirements: ' +
          seo.critical.map(c => c.label).join(', ')
        );
      }

      const draftBlog = {
        ...draft.blog,
        posts: draft.blog.posts.map(p =>
          p.id === article.id ? updatedPost : p
        ),
        sectionOrder: draft.blog.sectionOrder.map(s =>
          s.id === 'posts' ? {...s, enabled: true} : s
        )
      };

      const nextDraft = siteSchema.parse({
        ...draft, blog: draftBlog
      });

      const nextLive = siteSchema.parse({
        ...live, blog: updatedBlog
      });

      const folder = resolve('.raisul-backups');
      await mkdir(folder, {recursive:true});

      const backup = resolve(
        folder,
        'blog-before-publish-' +
        new Date().toISOString().replace(/[:.]/g,'-') +
        '.json'
      );

      await writeFile(backup, JSON.stringify({
        version: row.version,
        draft: jsonFromDb(row.draft),
        published: jsonFromDb(row.published)
      }, null, 2));

      if (mediaId) {
        const bytes = await sharp(
          await readFile(
            resolve('public/assets/images/meta-ads-ecommerce.png')
          )
        ).resize(1200,675,{
          fit:'contain',
          background:'#ffffff'
        }).webp({quality:82}).toBuffer();

        if (bytes.length > 2 * 1024 * 1024) {
          throw new Error('Image exceeds safe upload size.');
        }

        await execute(
          'INSERT INTO media_files (id,name,width,height,size_bytes,image,mime_type) VALUES (?,?,?,?,?,?,?)',
          [mediaId,filename,1200,675,bytes.length,bytes,'image/webp'],
          db
        );
      }

      const revision = await execute(
        'INSERT INTO site_revisions (snapshot,user_id) VALUES (?,NULL)',
        [JSON.stringify(nextLive)], db
      );

      const update = await execute(
        'UPDATE site_state SET draft=?,published=?,version=version+1,published_at=UTC_TIMESTAMP() WHERE id=1 AND version=?',
        [
          JSON.stringify(nextDraft),
          JSON.stringify(nextLive),
          row.version
        ],
        db
      );

      if (update.affectedRows !== 1) {
        throw new Error('Concurrent database change detected.');
      }

      await audit(null,'blog_article_published',slug,db);

      return {
        skipped:false,
        score:seo.score,
        backup,
        revision:revision.insertId,
        indexable:nextLive.seo.index &&
          nextLive.blog.seo.index &&
          updatedPost.seo.index
      };
    });

    if (result.skipped) {
      console.log('Article already published. No changes made.');
    } else {
      console.log('Blog article published successfully.');
      console.log('SEO checklist: '+result.score+'%');
      console.log('Backup: '+result.backup);
      console.log('Revision: '+result.revision);

      if (!result.indexable) {
        console.warn('Global SEO settings currently prevent indexing.');
      }

      console.log(
        'URL: https://raisulsmarketinglab.com/blog/'+slug
      );
    }
  } catch (error) {
    console.error('Publication failed:',error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}