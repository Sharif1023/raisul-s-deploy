import type { Metadata } from 'next';
import type { BlogPost } from '../../lib/blog';
import { blogPostPath } from '../../lib/blog';
import type { Site } from '../../lib/site';

export function blogMetadata(site:Site,base:string,post?:BlogPost):Metadata {
  const settings=post?.seo??site.blog.seo;
  const title=settings.title||(post?post.title:site.blog.title);
  const description=settings.description||(post?post.excerpt:site.blog.intro);
  const canonical=settings.canonical||new URL(post?blogPostPath(post):'/blog',base).href;
  const image=settings.socialImage||settings.shareImage||post?.image||site.blog.seo.shareImage;
  const shareTitle=settings.socialTitle||title;
  const shareDescription=settings.socialDescription||description;
  const index=site.seo.index&&site.blog.seo.index&&settings.index&&!post?.sample;
  const socialImage=image?{url:image,alt:post&&image===post.image?(post.imageAlt||shareTitle):shareTitle,
    ...(post&&image===post.image&&post.imageWidth&&post.imageHeight?{width:post.imageWidth,height:post.imageHeight}:{})}:null;
  const author=post?(post.author||site.blog.articleLayout?.authorName||site.aboutPage.name):'';
  return {
    metadataBase:new URL(base),title,description,alternates:{canonical},robots:{index,follow:settings.follow??true},
    icons:{icon:site.seo.favicon||site.fields['shared.logo']||'/assets/images/logo.png'},
    openGraph:{type:post?'article':'website',url:canonical,title:shareTitle,description:shareDescription,
      images:socialImage?[socialImage]:[],
      ...(post?.publishedAt?{publishedTime:post.publishedAt}:{}),
      ...((post?.updatedAt||post?.publishedAt)?{modifiedTime:post.updatedAt||post.publishedAt}:{}),...(author?{authors:[author]}:{})},
    twitter:{card:image?'summary_large_image':'summary',title:shareTitle,description:shareDescription,images:image?[image]:[]},
  };
}
