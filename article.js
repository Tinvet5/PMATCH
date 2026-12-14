(() => {
  const Auth=window.PluginMatchAuth;
  const $=(s,scope=document)=>scope.querySelector(s);
  const escapeHTML=value=>{const d=document.createElement('div');d.textContent=String(value??'');return d.innerHTML;};
  const slug=new URLSearchParams(location.search).get('slug')||'';
  async function waitForAuth(){if(Auth?.ready)return;await new Promise(resolve=>{const done=()=>{window.removeEventListener('pluginmatch:auth-state',done);resolve();};window.addEventListener('pluginmatch:auth-state',done,{once:true});setTimeout(resolve,1400);});}
  const formatDate=value=>{try{return new Intl.DateTimeFormat('es-CL',{day:'2-digit',month:'long',year:'numeric'}).format(new Date(value));}catch{return '';}};
  function videoEmbed(url){
    const raw=String(url||'').trim(); if(!raw)return null;
    try{const u=new URL(raw);let id='';if(u.hostname.includes('youtu.be'))id=u.pathname.split('/').filter(Boolean)[0]||'';else if(u.hostname.includes('youtube.com')){if(u.pathname.startsWith('/shorts/'))id=u.pathname.split('/')[2]||'';else id=u.searchParams.get('v')||'';}if(id)return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}`;if(u.hostname.includes('vimeo.com')){const v=u.pathname.split('/').filter(Boolean).find(x=>/^\d+$/.test(x));if(v)return `https://player.vimeo.com/video/${v}`;}}catch{}return null;
  }
  function renderBlock(block){
    const type=block?.type||'paragraph';
    if(type==='heading')return `<h2 class="article-block article-block-heading">${escapeHTML(block.text||'')}</h2>`;
    if(type==='quote')return `<blockquote class="article-block article-block-quote">${escapeHTML(block.text||'')}</blockquote>`;
    if(type==='image'){const src=String(block.src||'').trim();if(!src)return '';return `<figure class="article-block article-block-image"><img src="${escapeHTML(src)}" alt="${escapeHTML(block.alt||block.caption||'Imagen del artículo')}" loading="lazy">${block.caption?`<figcaption class="article-media-caption">${escapeHTML(block.caption)}</figcaption>`:''}</figure>`;}
    if(type==='video'){const raw=String(block.url||'').trim();if(!raw)return '';const embed=videoEmbed(raw);return `<figure class="article-block article-block-video">${embed?`<div class="article-video-wrap"><iframe src="${escapeHTML(embed)}" title="Video del artículo" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe></div>`:`<a class="article-video-link" href="${escapeHTML(raw)}" target="_blank" rel="noopener noreferrer"><span>VER VIDEO</span><strong>↗</strong></a>`}${block.caption?`<figcaption class="article-media-caption">${escapeHTML(block.caption)}</figcaption>`:''}</figure>`;}
    const text=String(block.text||'').trim();return text?`<p class="article-block article-block-paragraph">${escapeHTML(text).replace(/\n/g,'<br>')}</p>`:'';
  }
  async function load(){
    if(!slug){showError();return;}
    try{await waitForAuth();if(!Auth?.client)throw new Error('Supabase no disponible');const {data,error}=await Auth.client.rpc('get_published_article',{target_slug:slug});if(error)throw error;const row=Array.isArray(data)?data[0]:data;if(!row?.content){showError();return;}const c=row.content;document.title=`${c.title||'Artículo'} · PLUGIN MATCH`;$('#articleCategory').textContent=String(c.category||'GENERAL').toUpperCase();$('#articleTitle').textContent=c.title||'Artículo';$('#articleSubtitle').textContent=c.subtitle||'';$('#articleExcerpt').textContent=c.excerpt||'';$('#articleAuthor').textContent=c.author||'PLUGIN MATCH';$('#articleDate').textContent=formatDate(row.published_at);if(c.heroImage){$('#articleHero').hidden=false;$('#articleHeroImage').src=c.heroImage;$('#articleHeroImage').alt=c.title||'Imagen principal';}$('#articleBody').innerHTML=(Array.isArray(c.blocks)?c.blocks:[]).map(renderBlock).join('');$('#articleLoading').hidden=true;$('#articleContent').hidden=false;window.PluginMatchArticle={id:row.article_id,slug:row.slug,content:c,publishedAt:row.published_at};window.dispatchEvent(new CustomEvent('pluginmatch:article-ready',{detail:window.PluginMatchArticle}));}catch(error){console.error('Article:',error);showError();}
  }
  function showError(){$('#articleLoading').hidden=true;$('#articleError').hidden=false;}
  load();
})();
