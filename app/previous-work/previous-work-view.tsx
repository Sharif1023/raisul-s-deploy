import type { Site } from '../../lib/site';
import { previousWorkPath, type PreviousWorkCategory } from '../../lib/previous-work';
import { SiteView } from '../site-view';
import { ServiceWorkCarousel } from '../service-work-carousel';
import '../service.css';
import './[category]/previous-work.css';

export function PreviousWorkView({site,category,preview=false,editing=false}:{
  site:Site;category:PreviousWorkCategory;preview?:boolean;editing?:boolean;
}) {
  const page=site.previousWork.categories[category];
  const projects=page.projects.filter(project=>project.visible);
  return <SiteView site={site} previousWorkPage routeVariant={previousWorkPath(category).slice(1)} preview={preview} editing={editing}>
    <main id="previous-work-main" className="rml-previous-work-page" data-editor-area={editing?'previous-work:'+category:undefined}>
      <div className="rml-page-container">
        <h1 className="rml-previous-work-title" data-editor-fields={editing?'title':undefined}>{page.title}</h1>
        {projects.length>0?<ServiceWorkCarousel label={page.title} projects={projects} fallbackImage={page.pageFallbackImage}
          editing={editing} autoplay={!preview&&!editing&&site.websiteControls.carouselAuto} autoplaySeconds={site.websiteControls.carouselSeconds}/>
          :<p className="rml-prev-empty">{site.previousWork.emptyMessage}</p>}
      </div>
    </main>
  </SiteView>;
}
