import { aboutAiPrompt, aboutAiProviderIds, aboutAiUrl, type AboutPage } from '../../lib/about';
import { AiLinkPanel } from './ai-link-panel';

export function AboutAiLinks({page,editing,editorFields}:{page:Pick<AboutPage,'name'|'role'|'ai'>;editing:boolean;editorFields?:string}) {
  if (!page.ai.enabled) return null;
  const prompt=aboutAiPrompt(page);
  const links=aboutAiProviderIds.flatMap((id)=>{
    const provider=page.ai.providers[id];
    return provider?.enabled?[{
      id,label:provider.label,icon:provider.icon,href:aboutAiUrl(id,prompt),
    }]:[];
  });
  if (!links.length) return null;
  return <AiLinkPanel title={page.ai.title} prompt={prompt} links={links} editing={editing} editorFields={editorFields}/>;
}
