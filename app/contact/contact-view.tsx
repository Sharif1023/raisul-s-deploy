import { homeHeroProfileImage } from '../../lib/site';
import { fields, type Site } from '../../lib/site';
import { serviceSlugs } from '../../lib/service-model';
import { SiteView } from '../site-view';
import { PageBackdrop } from '../detail-page';
import { WhatsAppContactLink } from '../whatsapp';
import { BookingForm } from './booking-form';
import { SocialLinks } from '../social-links';
import { contactSectionIds } from '../../lib/contact';
import { orderedPageSections } from '../../lib/page-sections';
import { PageSections } from '../page-sections';

export function ContactView({site,preview=false,editing=false}:{site:Site;preview?:boolean;editing?:boolean}) {
  const page=site.contactPage;
  const profileImage=homeHeroProfileImage(site);
  const whatsappSettings={...page.whatsapp,avatar:profileImage};
  const whatsapp=site.fields['shared.whatsapp']??fields['shared.whatsapp'].value;
  const sections=orderedPageSections(contactSectionIds,page.sectionOrder);
  const bookingEnabled=sections.some(section=>section.id==='booking'&&section.enabled);
  const channelsEnabled=sections.some(section=>section.id==='channels'&&section.enabled);

  const whatsappCard=<WhatsAppContactLink settings={whatsappSettings} href={whatsapp} editing={editing}/>;


    const publicEmail =
        (site.fields['shared.contactEmail']??'').trim();

    const phoneNumber =
        whatsapp.match(/(?:wa\.me\/|[?&]phone=)(\+?\d{7,15})/i)?.[1];

    const directInfo=<div className="rml-reference-direct-info">

            {phoneNumber&&<p>
                <span>Phone: </span>
                <a href={whatsapp}
                    target="_blank"
                    rel="noopener noreferrer">
                    {phoneNumber.startsWith('+')
                        ? phoneNumber : '+'+phoneNumber}
                </a>
            </p>}

            {publicEmail&&<p>
                <span>Email: </span>
                <a href={'mailto:'+publicEmail}>
                    {publicEmail}
                </a>
            </p>}

        </div>;
const links=<>



        {whatsappCard}

    </>;
    

  const prompt=whatsapp&&site.consultation.online?<p className="rml-contact-prompt">{page.bookingPrompt}</p>:null;
  const showLinks=channelsEnabled&&Boolean(whatsapp);

  return <SiteView site={site} preview={preview} editing={editing} contactPage>
    <main id="contact-main" className="rml-contact rml-page-surface" tabIndex={-1}
      data-editor-area={editing?'contact:page':undefined} data-page-animate={editing?undefined:''}>
      <PageBackdrop image={page.backgroundImage}/>
      <div className="rml-page-container">
        <PageSections ids={contactSectionIds} value={page.sectionOrder} title={page.eyebrow} heroId="page">

          <header data-page-section="page" className="rml-page-intro" data-editor-area={editing?'contact:page':undefined}>
            <h1 className="rml-page-kicker" data-editor-fields={editing?'eyebrow':undefined}>{page.eyebrow}</h1>
          </header>

          {!bookingEnabled&&showLinks&&<div data-page-section="channels" className="rml-contact-channels rml-page-enter" data-editor-area={editing?'contact:whatsapp':undefined}>{links}</div>}

          {!bookingEnabled&&<div data-page-section="socials">
            <SocialLinks settings={page} editing={editing}/>
          </div>}

          <div id="consultation" data-page-section="booking" data-editor-area={editing?'contact:booking':undefined}>
            <BookingForm profileInfo={directInfo}
            profileLinks={
                sections.some(section=>
                    section.id==='socials'&&section.enabled
                )
                ? <SocialLinks settings={page} editing={editing}/>
                : undefined
            } ui={site.websiteControls.bookingCopy}
              channels={page.channels}
              questions={page.questions}
              settings={page.bookingDetails}
              avatar={profileImage}
              heading={page.title}
              services={[...serviceSlugs.map(slug=>site.servicePages[slug].label),'Help me choose']}
              enabled={site.consultation.online}
              success={site.consultation.success}
              preview={preview||editing}
              contactAction={showLinks?<><div className="rml-contact-actions">{links}</div>{prompt}</>:<>{whatsappCard}{prompt}</>}
            />
          </div>

        </PageSections>
      </div>
    </main>
  </SiteView>;
}
