import { aboutAiPrompt, aboutAiProviderIds, aboutAiUrl, type AboutPage } from '../../lib/about';
import { AiLinkPanel } from './ai-link-panel';

export function AboutAiLinks({page,editing,editorFields,hero=false,heroTitle="Ask AI about Raisul's Marketing Lab"}:{page:Pick<AboutPage,'name'|'role'|'ai'>;editing:boolean;editorFields?:string;hero?:boolean;heroTitle?:string}) {
  if (!page.ai.enabled) return null;
  const prompt=aboutAiPrompt(page);
  const links=aboutAiProviderIds.flatMap((id)=>{
    const provider=page.ai.providers[id];
    return provider?.enabled?[{
      id,label:provider.label,icon:provider.icon,href:aboutAiUrl(id,prompt),
    }]:[];
  });
  if (!links.length) return null;
  return <AiLinkPanel title={hero?heroTitle:page.ai.title} showPrompt={!hero} prompt={prompt} links={links} editing={editing} editorFields={editorFields}/>;
}
