(() => {
  const Auth = window.PluginMatchAuth;
  const state = { articles: [], category: 'TODAS', q: '' };
  const $ = (s, scope=document) => scope.querySelector(s);
  const escapeHTML = value => { const d=document.createElement('div'); d.textContent=String(value??''); return d.innerHTML; };
  const normalize = value => String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const formatDate = value => { try { return new Intl.DateTimeFormat('es-CL',{day:'2-digit',month:'short',year:'numeric'}).format(new Date(value)).replace('.',''); } catch { return ''; } };

  async function waitForAuth(){ if(Auth?.ready) return; await new Promise(resolve=>{ const done=()=>{window.removeEventListener('pluginmatch:auth-state',done);resolve();}; window.addEventListener('pluginmatch:auth-state',done,{once:true}); setTimeout(resolve,1400); }); }

  function categoryOf(article){ return String(article.content?.category || 'GENERAL').trim().toUpperCase() || 'GENERAL'; }
  function cover(article){ return String(article.content?.heroImage || '').trim(); }
  function title(article){ return String(article.content?.title || 'Artículo sin título'); }
  function excerpt(article){ return String(article.content?.excerpt || article.content?.subtitle || '').trim(); }
  function author(article){ return String(article.content?.author || 'PLUGIN MATCH'); }

  function renderCategories(){
    const categories=['TODAS',...new Set(state.articles.map(categoryOf))];
    $('#newsCategories').innerHTML=categories.map(cat=>`<button class="news-category${cat===state.category?' is-active':''}" type="button" data-category="${escapeHTML(cat)}">${escapeHTML(cat)}</button>`).join('');
    $('#newsCategories').querySelectorAll('button').forEach(btn=>btn.addEventListener('click',()=>{state.category=btn.dataset.category;render();}));
  }

  function filtered(){
    const q=normalize(state.q);
    return state.articles.filter(a=>{
      if(state.category!=='TODAS' && categoryOf(a)!==state.category) return false;
      if(!q) return true;
      const hay=[title(a),excerpt(a),author(a),categoryOf(a),...(Array.isArray(a.content?.tags)?a.content.tags:[])].join(' ');
      return normalize(hay).includes(q);
    });
  }

  function featuredMarkup(article){
    if(!article) return '';
    const img=cover(article);
    return `<article class="news-feature-card">
      <a class="news-feature-media" href="article.html?slug=${encodeURIComponent(article.slug)}">${img?`<img src="${escapeHTML(img)}" alt="${escapeHTML(title(article))}">`:''}</a>
      <div class="news-feature-copy"><span class="news-tag">${escapeHTML(categoryOf(article))}</span><h2>${escapeHTML(title(article))}</h2><p>${escapeHTML(excerpt(article))}</p><div class="news-meta"><span>${escapeHTML(author(article))}</span><span>·</span><span>${escapeHTML(formatDate(article.published_at))}</span></div><a class="news-read-link" href="article.html?slug=${encodeURIComponent(article.slug)}">LEER ARTÍCULO →</a></div>
    </article>`;
  }

  function cardMarkup(article){
    const img=cover(article);
    return `<article class="news-card"><a class="news-card-media" href="article.html?slug=${encodeURIComponent(article.slug)}">${img?`<img src="${escapeHTML(img)}" alt="${escapeHTML(title(article))}" loading="lazy">`:''}</a><div class="news-card-copy"><span class="news-tag">${escapeHTML(categoryOf(article))}</span><h2><a href="article.html?slug=${encodeURIComponent(article.slug)}">${escapeHTML(title(article))}</a></h2><p>${escapeHTML(excerpt(article))}</p><div class="news-card-footer"><span>${escapeHTML(author(article))}</span><span>${escapeHTML(formatDate(article.published_at))}</span></div></div></article>`;
  }

  function render(){
    renderCategories();
    const rows=filtered();
    $('#newsCount').textContent=String(rows.length);
    const featured=$('#newsFeatured');
    if(rows.length){ featured.hidden=false; featured.innerHTML=featuredMarkup(rows[0]); } else { featured.hidden=true; featured.innerHTML=''; }
    const remaining=rows.slice(1);
    $('#newsGrid').innerHTML=remaining.map(cardMarkup).join('');
    $('#newsEmpty').hidden=rows.length>0;
    if(rows.length===1) $('#newsGrid').innerHTML='<div class="news-loading">No hay más publicaciones con este filtro.</div>';
  }

  async function load(){
    try{
      await waitForAuth();
      if(!Auth?.client) throw new Error('Supabase no disponible');
      const {data,error}=await Auth.client.rpc('get_published_articles');
      if(error) throw error;
      state.articles=Array.isArray(data)?data:[];
      render();
    }catch(error){
      console.error('Noticias:',error);
      $('#newsGrid').innerHTML='<div class="news-loading">No pudimos cargar Noticias en este momento.</div>';
      $('#newsCount').textContent='0';
    }
  }

  const syncSearch=value=>{ state.q=value; $('#newsSearch').value=value; $('#newsHeaderSearch').value=value; render(); };
  $('#newsSearch')?.addEventListener('input',e=>syncSearch(e.target.value));
  $('#newsHeaderSearch')?.addEventListener('input',e=>syncSearch(e.target.value));
  load();
})();
